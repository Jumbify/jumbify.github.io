import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Run the Worker room logic in Node with only the platform boundary stubbed.
const hook = registerHooks({
  resolve(id, context, next) {
    if (id !== "cloudflare:workers") return next(id, context);
    return {
      shortCircuit: true,
      url: "data:text/javascript,export class DurableObject {constructor(ctx){this.ctx=ctx}}",
    };
  },
});
const { Room } = await import("../party.mjs");
hook.deregister();

async function setup(game, phonesOnly = true, env, online = false) {
  const sockets = [];
  const room = new Room({
    id: { name: "ABCDE" },
    blockConcurrencyWhile: (fn) => fn(),
    getWebSockets: () => sockets,
    getTags: socket => socket.tags,
    storage: { get() {}, put() {}, setAlarm() {} },
  });
  room.env = env;
  await Promise.resolve();
  const response = await room.fetch(new Request(
    "https://example.org/party/create?game=" + game + (online ? "&online=1" : phonesOnly ? "&phonesOnly=1" : ""),
    { method: "POST", headers: {cookie: "__Host-party=" + crypto.randomUUID(),
      ...(env?.ip ? { "CF-Connecting-IP": env.ip } : {})} },
  ));
  const { token } = await response.json();
  async function join(name, key = crypto.randomUUID(), tags = []) {
    const socket = {
      readyState: 1, tags,
      serializeAttachment(value) { this.key = value; },
      deserializeAttachment() { return this.key; },
      close() { this.readyState = 3; },
      send(raw) {
        assert(!raw.includes(token));
        this.view = JSON.parse(raw);
      },
      act(type, extra = {}) {
        return room.webSocketMessage(this, JSON.stringify({ type, turn: room.s.turn, ...extra }));
      },
    };
    sockets.push(socket);
    await socket.act("join", { name, token: key, seen: [game] });
    return socket;
  }
  const owner = await join("Jo", token);
  const guest = await join("Jay");
  return { room, owner, guest, join, token };
}

const games = ["create", "short-fuse", "knockout", "rush", "duck", "signal", "likely", "agent", "pinpoint", "punch", "bluff", "meld"];
for (const game of games) {
  test(game + " lets only the seated owner manage a phones-only game", async () => {
    const { owner, guest, join } = await setup(game);
    await join("Lou");
    await join("Ace");
    assert.equal(owner.view.players.length, 4);
    assert.equal(owner.view.me, 0);
    assert.equal(owner.view.host, false);
    assert.equal(owner.view.owner, true);
    assert.equal(guest.view.owner, false);
    assert.equal(guest.view.phonesOnly, true);
    if (game === "likely" || game === "pinpoint") {
      assert(owner.view.packs.length);
      assert.equal(guest.view.packs, undefined);
    }
    await guest.act("start", { owner: true });
    assert.equal(owner.view.phase, "lobby");
    await owner.act("start");
    assert.notEqual(owner.view.phase, "lobby");
    assert.equal(owner.view.me, 0);
    assert.equal(owner.view.host, false);
    assert.equal(owner.view.owner, true);
    if (game === "signal") {
      assert(!!owner.view.answer !== !!owner.view.options);
      await owner.act("clue", { text: "jumbify" });
      assert.equal(owner.view.mine, "jumbify");
      assert.equal(guest.view.mine, undefined);
    }
    await guest.act("reset");
    assert.notEqual(owner.view.phase, "lobby");
    await owner.act("reset");
    assert.equal(owner.view.phase, "lobby");
  });
}

test("owner plays both sides of Doodle Dash with private choices", async () => {
  const { room, owner, guest } = await setup("create");
  await owner.act("start");
  room.s.until = Date.now() - 1;
  await room.alarm();
  assert(owner.view.choices.length);
  assert.equal(guest.view.choices, undefined);
  await owner.act("pick", { index: 0 });
  assert(owner.view.word);
  assert.equal(guest.view.word, undefined);
  await guest.act("guess", { text: owner.view.word });
  room.s.until = Date.now() - 1;
  await room.alarm();
  await guest.act("pick", { index: 0 });
  assert.equal(owner.view.word, undefined);
  await owner.act("guess", { text: guest.view.word });
  assert.equal(owner.view.winner, "Jo");
});

test("only the original token can reclaim an owner's seat", async () => {
  const { room, owner, join, token } = await setup("likely");
  await room.webSocketClose(owner);
  const impostor = await join("jo");
  assert.equal(impostor.readyState, 3);
  const back = await join("", token);
  assert.equal(back.view.me, 0);
  assert.equal(back.view.owner, true);
  assert.equal(back.view.players.length, 2);
});

test("shared-screen hosts still have no seat", async () => {
  const { owner, guest, join } = await setup("create", false);
  assert.equal(owner.view.host, true);
  assert.equal(owner.view.me, -1);
  assert.equal(guest.view.me, 0);
  await join("Mo");
  await owner.act("start");
  assert.equal(guest.view.phase, "intro");
});

test("Knockout relays the owner's arena only to other seated phones", async () => {
  const { owner, guest, join } = await setup("knockout");
  const other = await join("Lou");
  await owner.act("start");
  const arena = Array(2 + 7 * 3).fill(1);
  await guest.act("arena", { arena });
  assert.equal(other.view.arena, undefined);
  await owner.act("arena", { arena });
  assert.deepEqual(guest.view.arena, arena);
  assert.deepEqual(other.view.arena, arena);
  assert.equal(owner.view.arena, undefined);
});

// Let each timed phase expire without submissions. Check both host roles,
// including untimed solo turns where the other players must start the clock.
for (const mode of ["tv", "phones", "online"]) {
  const phonesOnly = mode !== "tv";
  for (const game of games) {
    const timed = !["knockout", "rush", "duck", "short-fuse"].includes(game);
    for (const pace of timed ? ["slow", "medium", "fast"] : ["fixed"]) {
      test(`${game} ${mode} host · ${pace} · timeouts to replay`, async () => {
        const { room, owner, guest, join } = await setup(game, phonesOnly, undefined, mode === "online");
        const players = phonesOnly ? [owner, guest] : [guest, await join("Sam")];
        players.push(await join("Lou"), await join("Ace"));
        if (timed) await owner.act("pace", { pace });
        if (game === "create") await owner.act("settings", { rounds: 2 });
        if (game === "signal") await owner.act("rotation");
        await owner.act("start");
        const s = room.s;
        for (let step = 0; ; step++) {
          assert(step < 100, s.phase);
          assert.equal(owner.view.host, !phonesOnly);
          assert.equal(!!guest.view.online, mode === "online");
          assert.equal(owner.view.me, phonesOnly ? 0 : -1);
          for (const [me, p] of players.entries()) {
            assert.equal(p.view.me, me);
            assert.equal(p.view.phase, s.phase);
            assert.equal(p.view.host, false);
            if (timed) assert.equal(p.view.pace, pace);
          }
          if (s.rush) {
            for (const p of players) assert.deepEqual(p.view.order, s.order);
            if (s.phase === "podium")
              assert.deepEqual(s.players.map(p => p.score), [33, 22, 11, 0]);
          }
          if (["survivor", "final", "podium"].includes(s.phase)) break;
          if (s.phase === "report" && !s.until) {
            if (owner.view.round === owner.view.rounds) break;
            await owner.act("next");
          } else if (s.phase === "playing") {
            await owner.act("finish", s.rush ? { scores: [5, 3, 1, 0] } : { winner: 0, tasks: s.players.map(() => 1), hits: s.players.map((_, i) => (i ? [] : [1])), wrong: s.players.map(() => 0) });
          } else {
            if (s.wait && !s.until) {
              assert.notEqual(pace, "fast");
              s.wait.opens = Date.now() - 1;
              for (const p of players) {
                if (p.view.wait.canVote) await p.act("hurry", { opens: s.wait.opens, vote: true });
                if (s.until) break;
              }
            }
            assert(s.until, s.phase);
            s.until = Date.now() - 1;
            await room.alarm();
          }
        }
        await owner.act("reset");
        assert.equal(owner.view.phase, "lobby");
        assert.equal(owner.view.players.length, 4);
        assert(owner.view.players.every(p => p.score === 0));
        await owner.act("start");
        assert.notEqual(owner.view.phase, "lobby");
      });
    }
  }
}

for (const phonesOnly of [false, true]) {
  test("one party can play every game, phonesOnly=" + phonesOnly, async () => {
    const { room, owner, guest, join } = await setup("party", phonesOnly);
    await join("Lou");
    await join("Ace");
    if (!phonesOnly) await join("Kim");
    const seats = room.s.players.map(p => p.token);
    const expires = room.s.expires;
    assert.equal(guest.view.limits, undefined);
    await guest.act("selectGame", { game: "signal" });
    await owner.act("selectGame", { game: "__proto__" });
    await owner.act("start");
    assert(owner.view.party);
    for (const game of games) {
      await owner.act("selectGame", { game });
      assert.equal(owner.view.phase, "lobby");
      assert(!guest.view.party);
      await guest.act("selectGame", { game: "party" });
      assert(!owner.view.party);
      await owner.act("start");
      assert.equal(guest.view.phase, "tutorial", game);
      await guest.act("skipTutorial");
      await owner.act("selectGame", { game: "party" });
      assert.notEqual(owner.view.phase, "lobby");
      await owner.act("reset");
      await owner.act("selectGame", { game: "party" });
      assert(guest.view.party);
      assert.deepEqual(room.s.players.map(p => p.token), seats);
      assert(room.s.players.every(p => p.score === 0));
      assert.equal(room.s.expires, expires);
    }
    await owner.act("selectGame", { game: "create" });
    await owner.act("start");
    assert.equal(owner.view.phase, "intro");
  });
}

test("guests vote while the host opens the games and decides", async () => {
  const { room, owner, guest, join } = await setup("party", false);
  await guest.act("browse", { open: true });
  await guest.act("pick", { game: "meld" });
  assert(!owner.view.browsing);
  assert.equal(room.s.players[0].pick, undefined);
  await owner.act("browse", { open: true });
  assert(guest.view.browsing);
  assert(guest.view.limits.meld);
  await guest.act("pick", { game: "__proto__" });
  await guest.act("pick", { game: 3 });
  assert.equal(owner.view.players[0].pick, undefined);
  await guest.act("pick", { game: "meld" });
  assert.equal(owner.view.players[0].pick, "meld");
  assert(guest.view.party);
  await guest.act("pick", { game: "meld" });
  assert.equal(owner.view.players[0].pick, undefined);
  for (let i = 0; i < 8; i++) await join("Guest " + i);
  await guest.act("pick", { game: "knockout" });
  assert.equal(owner.view.players[0].pick, undefined);
  await guest.act("pick", { game: "likely" });
  await owner.act("selectGame", { game: "likely" });
  await owner.act("selectGame", { game: "party" });
  assert(guest.view.browsing);
  assert.equal(owner.view.players[0].pick, undefined);
});

test("a game page suggests its own game first", async () => {
  const { owner } = await setup("party&first=meld");
  assert(owner.view.party);
  assert.equal(owner.view.first, "meld");
  assert.equal((await setup("party&first=nope")).owner.view.first, undefined);
});

test("selection respects game capacity without evicting players", async () => {
  const { owner, join } = await setup("party");
  for (let i = 0; i < 7; i++) await join("Guest " + i);
  await owner.act("selectGame", { game: "knockout" });
  assert(owner.view.party);
  await owner.act("selectGame", { game: "likely" });
  assert.equal(owner.view.mode, "likely");
  assert.equal(owner.view.players.length, 9);
});
for (const game of games) {
  test(game + " blocks exhausted hosts until a verified premium guest joins", async () => {
    let debits = 0;
    const env = {
      STRIPE_SECRET_KEY: "rk_test_fixture", STRIPE_WEBHOOK_SECRET: "whsec_fixture",
      PARTY_PRICE_ID: "price_fixture",
      ACCESS: { getByName: () => ({
        status: () => ({ remaining: 0, premium: false }),
        use: () => { debits++; return null; },
      }) },
    };
    const { owner, guest, room, join } = await setup(game, true, env);
    guest.readyState = 3;
    await owner.act("start");
    assert.equal(debits, 0);
    guest.readyState = 1;
    await join("Lou");
    await join("Ace");
    await owner.act("start", { premium: true });
    assert.equal(debits, 1);
    assert.equal(owner.view.phase, "lobby");
    assert.equal(guest.view.access.remaining, 0);
    assert(!JSON.stringify(guest.view).includes(room.s.buyer));
    await owner.act("selectGame", { game: "party" });
    assert.equal(owner.view.access.remaining, 0);
    const buyer = await join("Sam", crypto.randomUUID(), ["paid"]);
    assert.equal(owner.view.access.premium, true);
    buyer.close();
    await owner.act("selectGame", { game });
    assert.equal(owner.view.access.premium, true);
    await owner.act("start");
    assert.notEqual(owner.view.phase, "lobby");
    assert.equal(debits, 1);
  });
}

test("network denial keeps the lobby open and a paying guest bypasses it", async () => {
  const network = { left: 0, retryAt: Date.now() + 60000, blocked: true };
  let debits = 0;
  const env = {
    ip: "192.0.2.7",
    STRIPE_SECRET_KEY: "rk_test_fixture", STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    PARTY_PRICE_ID: "price_fixture",
    ACCESS: {
      idFromName: name => "opaque-" + name,
      getByName: () => ({
        status: () => ({ remaining: 3, premium: false }),
        windowStatus: () => ({ ...network, blocked: false }),
        use(match, key) {
          assert.equal(key, "opaque-network:" + env.ip);
          debits++;
          return { remaining: 3, network };
        },
      }),
    },
  };
  const { owner, guest, join, room } = await setup("party", false, env);
  await join("Lou");
  await owner.act("selectGame", { game: "knockout" });
  await owner.act("start", { quota: "different-network" });
  assert.equal(room.s.phase, "lobby");
  assert(owner.view.networkLimit);
  assert.equal(guest.view.access.remaining, 3);
  assert.equal(guest.view.access.network.retryAt, network.retryAt);
  assert(!JSON.stringify(guest.view).includes(env.ip));
  await join("Sam", crypto.randomUUID(), ["paid"]);
  assert.equal(guest.view.access.network, null);
  await owner.act("start");
  assert.notEqual(room.s.phase, "lobby");
  assert.equal(debits, 1);
});

for (const game of ["knockout", "rush", "duck"]) {
  test(game + " pauses the guest display only for host visibility changes", async () => {
    const { owner, guest } = await setup(game);
    await owner.act("start");
    assert.equal(guest.view.hostPaused, false);
    await guest.act("visibility", { hidden: true });
    assert.equal(guest.view.hostPaused, false);
    await owner.act("visibility", { hidden: true });
    assert.equal(guest.view.hostPaused, true);
    await owner.act("visibility", { hidden: false });
    assert.equal(guest.view.hostPaused, false);
  });
}

test("Party Rush doesn't award placements during the disconnect grace period", async () => {
  const { room, owner, guest } = await setup("rush");
  await owner.act("start");
  await room.webSocketClose(guest);
  assert(room.s.players[1].checkAt);
  assert(!room.s.players[1].away);
  await owner.act("finish", { scores: [2, 8] });
  assert.deepEqual(owner.view.recap.awards, [3, 0]);
});

test("Ink Rink relays a full eight-player canvas through the Worker and ranks coverage", async () => {
  const { rush, rushFrame, readRush, tickRush } = await import("../assets/party/rush.js");
  const { room, owner, guest, join } = await setup("rush");
  for (let i = 2; i < 8; i++) await join("Player" + i);
  await owner.act("start");
  room.s.round = room.s.order.indexOf(3) + 1;
  const world = rush(8, 3);
  world.time = 0;
  for (let i = 0; i < 2400; i++)
    tickRush(world, id => ({ x: Math.sin(i / 80 + id), y: Math.cos(i / 80 + id) }), 1 / 120, () => {});
  await owner.act("arena", { arena: rushFrame(world) });
  const mirror = rush(8, 3);
  readRush(mirror, guest.view.arena);
  assert.equal(mirror.paint, world.paint);
  const scores = [312, 203, 105, 60, 55, 44, 41, 13];
  await owner.act("finish", { scores });
  assert.deepEqual(guest.view.recap.scores, scores);
  assert.deepEqual(guest.view.recap.winners, [0]);
});

test("TV Rush sends public snapshots only from the host to seated phones", async () => {
  const { rush, rushFrame } = await import("../assets/party/rush.js");
  const { owner, guest, join } = await setup("rush", false);
  const second = await join("Sam");
  await owner.act("start");
  const arena = rushFrame(rush(2, 1));
  await guest.act("arena", { arena });
  assert.equal(second.view.arena, undefined);
  await owner.act("arena", { arena: arena.slice(1) });
  assert.equal(second.view.arena, undefined);
  await owner.act("arena", { arena });
  assert.deepEqual(guest.view.arena, arena);
  assert.deepEqual(second.view.arena, arena);
  assert.equal(owner.view.arena, undefined);
});

test("Corporate Coup requires five seats and gives the owner only their own role", async () => {
  const { room, owner, guest, join } = await setup("coup");
  await join("Lou");
  await join("Ace");
  await owner.act("start");
  assert.equal(owner.view.phase, "lobby");
  await join("Max");
  await owner.act("start");
  assert.equal(owner.view.phase, "nominate");
  assert.equal(owner.view.role, room.s.coup.roles[0]);
  assert.equal(guest.view.role, room.s.coup.roles[1]);
  assert.equal(owner.view.roles, undefined);
  await guest.act("reset");
  assert.equal(owner.view.phase, "nominate");
  await owner.act("reset");
  assert.equal(owner.view.role, undefined);
});

async function onlineBoard() {
  const game = await setup("coup", true, undefined, true);
  const { owner, guest, join, room } = game;
  const seats = [owner, guest, await join("Lou"), await join("Kai"), await join("Mia")];
  room.s.expires = Date.now() + 1000;
  await owner.act("start");
  assert(owner.view.expires > Date.now() + 7100000);
  const chair = seats[owner.view.chair];
  await chair.act("submit", { value: chair.view.targets[0] });
  return { ...game, seats };
}

test("a substitute can finish the host ballot without receiving host controls", async () => {
  const { room, owner, join, token, seats } = await onlineBoard();
  const role = owner.view.role;
  await room.webSocketClose(owner);
  for (const seat of seats.slice(1)) await seat.act("submit", { value: true });
  const sub = await join("Jo");
  assert.equal(sub.view.role, role);
  assert.equal(sub.view.owner, false);
  assert.equal(sub.view.me, 0);
  assert.equal((await join("Jo")).readyState, 3);
  await sub.act("reset");
  assert.equal(room.s.phase, "ballot");
  room.s.expires = Date.now() + 1000;
  await sub.act("submit", { value: true });
  assert.equal(room.s.phase, "shortlist");
  assert(room.s.expires > Date.now() + 7100000);
  const back = await join("Jo", token);
  assert.equal(sub.readyState, 3);
  assert(back.view.owner);
  assert.equal(back.view.role, role);
  assert.equal(back.view.me, 0);
  await back.act("reset");
  assert.equal(room.s.phase, "lobby");
});

test("opening an idle guest seat preserves the editable ballot and role", async () => {
  const { owner, room, guest, join } = await onlineBoard();
  const role = guest.view.role;
  await guest.act("submit", { value: false });
  await guest.act("releaseSeat", { seat: 2 });
  await owner.act("releaseSeat", { seat: 0 });
  await owner.act("releaseSeat", { seat: 1, turn: -1 });
  assert(owner.view.players.every(p => p.online));
  await owner.act("releaseSeat", { seat: 1 });
  assert.equal(guest.readyState, 3);
  assert(!owner.view.players[1].online);
  const sub = await join("Jay");
  assert.equal(sub.view.role, role);
  assert.equal(sub.view.me, 1);
  assert(sub.view.canAct);
  assert.equal(sub.view.myVote, false);
  assert.equal(owner.view.myVote, undefined);
  await sub.act("submit", { value: true });
  assert.equal(room.s.coup.votes[1], true);
  assert.equal(sub.view.myVote, true);
  assert(!owner.view.pending.includes(1));
});

test("a delayed reset is valid only for its own match", async () => {
  const { owner, room } = await onlineBoard();
  const delayed = { started: owner.view.started, turn: owner.view.turn - 1 };
  await owner.act("reset", delayed);
  assert.equal(room.s.phase, "lobby");
  await owner.act("start");
  await owner.act("reset", delayed);
  await owner.act("reset", { started: delayed.started, turn: room.s.turn });
  assert.equal(room.s.phase, "nominate");
});
