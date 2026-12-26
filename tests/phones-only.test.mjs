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

async function setup(game, phonesOnly = true) {
  const sockets = [];
  const room = new Room({
    id: { name: "ABCDE" },
    blockConcurrencyWhile: (fn) => fn(),
    getWebSockets: () => sockets,
    storage: { get() {}, put() {}, setAlarm() {} },
  });
  await Promise.resolve();
  const response = await room.fetch(new Request(
    "https://example.org/party/create?game=" + game + (phonesOnly ? "&phonesOnly=1" : ""),
    { method: "POST" },
  ));
  const { token } = await response.json();
  async function join(name, key = crypto.randomUUID()) {
    const socket = {
      readyState: 1,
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

for (const game of ["create", "short-fuse", "knockout", "signal", "likely", "agent", "pinpoint", "punch", "bluff", "meld"]) {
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
