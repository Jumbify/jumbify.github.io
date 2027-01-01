import test from "node:test";
import assert from "node:assert/strict";
import { matchAction, route } from "../arcade.mjs";
import { pond, step, tell, ask, guess, wanted, snapshot, restore, frameLength, size, toys, chores, looks, swims, thinking, phases, news, tellMost } from "../assets/party/pond.js";

const dt = 1 / 120;
const idle = () => ({ x: 0, y: 0, pressed: false });
function seeded(seed = 7) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const mine = (w, i) => w.ducks[w.seats[i].duck];
const run = (w, seconds, inputs = idle, fx) => {
  for (let i = 0; i < seconds / dt; i++) step(w, inputs, dt, fx);
};
// Jump to the freeze, then let everyone's guesses play out.
function freeze(w) {
  w.time = w.until;
  step(w, idle, dt);
}
function settle(w) {
  const { look } = w;
  while (!w.done && w.look === look) step(w, idle, dt);
}
const crowd = (w) => w.ducks.find((d) => d.sunk === -9 && !w.seats.some((s) => s.duck === d.id)).id;
const room = (n = 3) => ({
  host: "tv", duck: true, phase: "playing", round: 1, turn: 1,
  players: Array.from({ length: n }, (_, i) => ({ token: "P" + i, score: 0 })),
});

test("every group starts on its own duck, apart from the others and off the toys", () => {
  for (const small of [false, true])
    for (let n = 2; n <= 8; n++)
      for (let seed = 1; seed < 20; seed++) {
        const w = pond(n, small, seeded(seed));
        assert.equal(w.ducks.length, size(n, small).ducks);
        assert.equal(new Set(w.seats.map((s) => s.duck)).size, n);
        for (const d of w.ducks) {
          assert(d.x > 0 && d.x < w.width && d.y > 0 && d.y < w.height);
          assert(w.toys.every((t) => Math.hypot(d.x - t.x, d.y - t.y) > 60));
          assert.equal(d.who, -1);
        }
      }
});

test("players swim at exactly the crowd's speed however hard they push", () => {
  const w = pond(2, false, seeded());
  w.time = 0;
  const speeds = new Set();
  const push = (i) => (i ? { x: 0.5, y: 0, pressed: false } : { x: -1, y: 0, pressed: false });
  for (let i = 0; i < 1200; i++) {
    const before = w.ducks.map((d) => [d.x, d.y]);
    step(w, push, dt);
    w.ducks.forEach((d, k) => {
      const inside = d.x > 40 && d.x < w.width - 40 && d.y > 40 && d.y < w.height - 40;
      if (d.moving && inside) speeds.add(Math.round(Math.hypot(d.x - before[k][0], d.y - before[k][1]) / dt));
    });
  }
  assert.deepEqual([...speeds], [74]);
});

test("players and the crowd can do every kind of task, judged the same way", () => {
  const w = pond(2, false, seeded(3));
  const done = new Set();
  let last = w.ducks.map(() => null);
  let moving = 0, ticks = 0;
  w.until = 200;
  while (w.time < 180) {
    step(w, idle, dt);
    if (w.time < 0) continue;
    ticks++;
    moving += w.ducks.filter((d) => d.moving).length / w.ducks.length;
    w.ducks.forEach((d, i) => {
      if (last[i] && d.job !== last[i] && last[i].amount >= 1) done.add(last[i].kind);
      last[i] = d.job;
    });
  }
  assert.equal(done.size, chores.length, "the crowd does " + [...done]);
  assert(moving / ticks > 0.4 && moving / ticks < 0.95, String(moving / ticks));
  assert.equal(w.finished, 0, "only players' tasks are announced");

  // A player, steered through each kind.
  for (let kind = 0; kind < chores.length; kind++) {
    const w = pond(2, false, seeded(5));
    const [seat] = w.seats, me = mine(w, 0);
    Object.assign(seat.list[0], { kind, what: 0 });
    w.time = 0;
    Object.assign(me, { x: w.toys[0].x + (kind === 1 ? 70 : 40), y: w.toys[0].y });
    if (kind === 2) Object.assign(me, { x: 60, y: 60 });
    const friend = w.ducks[crowd(w)];
    let turn = 0;
    run(w, 9, (i) => {
      if (i) return idle();
      if (kind === 0) return idle();
      if (kind === 1) {
        const a = Math.atan2(me.y - w.toys[0].y, me.x - w.toys[0].x) + 1.65;
        return { x: Math.cos(a), y: Math.sin(a) };
      }
      if (kind === 2) return { x: -1, y: -1 };
      if (kind === 5) return { x: seat.list[0].amount >= 0.7 ? -1 : 1, y: 0 };
      if (kind === 3 || kind === 6) return { x: Math.cos((turn += 0.04)), y: Math.sin(turn) };
      Object.assign(friend, { x: me.x + 30, y: me.y, face: me.face, goal: { x: 9e3, y: me.y }, left: 99, wait: 0, job: null });
      return { x: 1, y: 0 };
    });
    assert(seat.ready && seat.finished === 1, chores[kind] + " " + seat.list[0].amount);
    assert.equal(tell(w, 0)[4], 10);
  }
});

test("a finished task is announced a little later, without saying whose", () => {
  const w = pond(2, false, seeded());
  w.time = 5;
  Object.assign(w.seats[0].list[0], { kind: 0, what: 0, amount: 0.999 });
  Object.assign(mine(w, 0), { x: w.toys[0].x + 40, y: w.toys[0].y });
  run(w, 0.5);
  assert(w.seats[0].ready);
  assert.equal(w.news[0], 0);
  run(w, 4);
  assert.deepEqual(w.news.slice(0, 2), [news.task, 0]);
  assert.equal(w.finished, 1);
});

test("the pool freezes for guesses, and ends early once everyone has guessed", () => {
  const w = pond(3, false, seeded());
  assert.equal(guess(w, 0, crowd(w)), false, "not while swimming");
  freeze(w);
  assert.equal(w.phase, phases.guess);
  const before = w.ducks.map((d) => [d.x, d.y]);
  run(w, 2, () => ({ x: 1, y: 0 }));
  assert.deepEqual(w.ducks.map((d) => [d.x, d.y]), before);
  assert.equal(guess(w, 0, w.seats[0].duck), false, "your own duck");
  assert.equal(guess(w, 0, 99), false);
  assert(guess(w, 0, crowd(w)));
  assert.equal(guess(w, 0, -1), false, "a guess is final");
  assert(guess(w, 1, -1) && guess(w, 2, -1));
  step(w, idle, dt);
  assert.equal(w.phase, phases.reveal);
  const slow = pond(2, true, seeded());
  freeze(slow);
  run(slow, thinking + 0.1);
  assert.equal(slow.phase, phases.reveal);
});

test("right guesses reveal a player who can keep guessing, wrong ones cost the guesser", () => {
  const w = pond(3, false, seeded());
  freeze(w);
  const innocent = crowd(w);
  guess(w, 0, w.seats[1].duck);
  guess(w, 2, w.seats[1].duck);
  guess(w, 1, innocent);
  const heard = [];
  step(w, idle, dt);
  assert.deepEqual(new Map(w.trials), new Map([[innocent, 2], [w.seats[1].duck, 5]]));
  const order = w.trials.flatMap(([id]) => ["accuse", id === innocent ? "duck" : "player"]);
  run(w, 14, idle, (kind) => heard.push(kind));
  assert.deepEqual(heard.filter((k) => ["accuse", "duck", "player"].includes(k)), order);
  assert.deepEqual(w.seats.map((s) => s.hits), [[1], [], [1]]);
  assert.deepEqual(w.seats.map((s) => s.wrong), [0, 1, 0]);
  assert.equal(mine(w, 1).who, 1);
  assert.equal(w.ducks[innocent].who, -1);
  // The next look starts, and the found player still swims and guesses.
  assert.deepEqual([w.phase, w.look], [phases.swim, 1]);
  assert.equal(tell(w, 1)[5], 1);
  const x = mine(w, 1).x;
  run(w, 1, (i) => ({ x: i === 1 ? (x > 500 ? -1 : 1) : 0, y: 0 }));
  assert.notEqual(mine(w, 1).x, x);
  freeze(w);
  assert.equal(guess(w, 0, w.seats[1].duck), false, "already found");
  assert.equal(guess(w, 0, innocent), false, "already gone");
  assert(guess(w, 1, w.seats[0].duck));
});

test("a round ends after the last look, or once everyone is found", () => {
  const w = pond(2, false, seeded());
  for (let look = 0; look < looks; look++) {
    assert.equal(w.look, look);
    freeze(w);
    for (const i of [0, 1]) guess(w, i, -1);
    settle(w);
  }
  assert.deepEqual([w.done.hits, w.done.wrong], [[[], []], [0, 0]]);
  assert(w.seats.every((s, i) => w.ducks[s.duck].who === i));
  const quick = pond(2, false, seeded());
  freeze(quick);
  guess(quick, 0, quick.seats[1].duck);
  guess(quick, 1, quick.seats[0].duck);
  settle(quick);
  assert.deepEqual(quick.done.hits, [[1], [0]]);
});

test("snapshots redraw the pool and never say which duck is whose", () => {
  for (let n = 2; n <= 8; n++) {
    const w = pond(n, true, seeded(n));
    run(w, 6, () => ({ x: 1, y: 0 }));
    freeze(w);
    const frame = snapshot(w);
    assert.equal(frame.length, frameLength(n));
    const copy = pond(n, true);
    restore(copy, frame);
    assert.deepEqual(snapshot(copy), frame);
    assert(copy.ducks.every((d) => d.who === -1));
    // The biggest frame has to fit the room's message limit.
    assert(JSON.stringify({ type: "arena", arena: frame, turn: 99 }).length < 12000);
    // Two phones are told the same thing, apart from their own duck.
    const [a, b] = [ask(w, 0), ask(w, 1)];
    assert.notEqual(a[0], b[0]);
    assert.deepEqual(a.slice(1), b.slice(1));
    assert(wanted(w).length <= n);
  }
});

test("the relay sends private messages to one phone and checks them", () => {
  const s = room();
  const m = { type: "tell", turn: 1, to: 2, tell: tellMost };
  assert.deepEqual(route(s, -1, m), { to: "P2", data: { tell: m.tell, turn: 1 } });
  assert(!route(s, 1, m));
  assert(!route(s, -1, { ...m, tell: tellMost.map((n) => n + 1) }));
  assert(!route(s, -1, { ...m, tell: tellMost.slice(1) }));
  assert(!route({ ...s, duck: false }, -1, m));
  for (const small of [false, true]) {
    const w = pond(8, small);
    freeze(w);
    const q = { type: "ask", turn: 1, to: 1, ask: ask(w, 1) };
    assert.equal(route(s, -1, q).to, "P1");
    assert(!route(s, 0, q));
    assert(!route(s, -1, { ...q, ask: ["x"] }));
  }
  assert.deepEqual(route(s, 1, { type: "guess", turn: 1, pick: 4, from: 2 }), {
    to: "tv", data: { guess: true, from: 1, pick: 4, turn: 1 },
  });
  assert(!route(s, 1, { type: "guess", turn: 1, pick: 1.5 }));
  const phones = { ...s, host: "P0", phonesOnly: true };
  const arena = snapshot(pond(3, true));
  assert(route(phones, 0, { type: "arena", turn: 1, arena }).broadcast);
  assert(!route(phones, 1, { type: "arena", turn: 1, arena }));
  assert(!route(phones, 0, { type: "arena", turn: 1, arena: arena.slice(1) }));
});

test("scores come from what happened, for three rounds", () => {
  const s = room();
  const finish = (extra) => matchAction(s, { type: "finish", turn: s.turn, ...extra });
  const fine = { tasks: [1, 2, 3], hits: [[], [], []], wrong: [0, 0, 0] };
  for (const bad of [
    { tasks: [1, 2] }, { tasks: [1, 2, 4] }, { wrong: [0, 0, -1] }, { hits: [[0], [], []] },
    { hits: [[1, 1], [], []] }, { hits: [[3], [], []] }, { hits: [[1], []] }, { hits: null },
    { hits: [[1, 2], [], []], wrong: [2, 0, 0] },
  ]) assert.equal(finish({ ...fine, ...bad }), false, JSON.stringify(bad));
  // Tasks, two per find, one off per wrong guess, two for staying hidden.
  assert(finish({ tasks: [3, 1, 0], hits: [[1], [], []], wrong: [1, 0, 3] }));
  assert.deepEqual(s.players.map((p) => p.score), [6, 1, 0]);
  assert.equal(s.winner, 0);
  assert.equal(s.phase, "break");
  Object.assign(s, { phase: "playing", round: 3 });
  assert(finish(fine));
  assert.deepEqual(s.players.map((p) => p.score), [9, 5, 5]);
  assert.equal(s.phase, "podium");
  assert.deepEqual(s.recap, fine);
});

test("an absent duck keeps completed tasks but gets no hiding bonus", () => {
  const s = room();
  s.players[0].away = true;
  assert(matchAction(s, { type: "finish", turn: s.turn, tasks: [1, 0, 0], hits: [[], [], []], wrong: [0, 0, 0] }));
  assert.deepEqual(s.players.map(p => p.score), [1, 2, 2]);
});

test("missions progress without repeats and both finales work on each pool size", () => {
  for (const small of [false, true]) {
    const finales = new Set();
    for (let seed = 1; seed <= 10; seed++) {
      const w = pond(8, small, seeded(seed));
      for (const { list } of w.seats) {
        assert.equal(new Set(list.map((job) => job.kind)).size, looks);
        assert(list[0].kind <= 2 && list[1].kind <= 4);
        assert(toys[list[2].what]);
        finales.add(chores[list[2].kind]);
      }
    }
    assert.deepEqual(finales, new Set(["return", "twirl"]));
  }
});

test("a second visit requires leaving the toy and spinning requires staying close", () => {
  const w = pond(2, true, seeded());
  w.time = 0;
  w.look = 2;
  const d = mine(w, 0);
  const job = w.seats[0].list[2];
  const toy = w.toys[0];
  Object.assign(job, { kind: 5, what: 0 });
  function place(distance) {
    Object.assign(d, { x: toy.x + distance, y: toy.y });
    step(w, idle, dt);
    return tell(w, 0)[4];
  }
  assert.equal(place(45), 3);
  assert.equal(place(70), 3);
  assert.equal(place(45), 3);
  assert.equal(place(135), 7);
  assert.equal(place(45), 10);

  const spin = w.seats[1].list[2];
  Object.assign(spin, { kind: 6, what: 0 });
  const other = mine(w, 1);
  Object.assign(other, toy);
  run(w, 0.5, () => ({ x: Math.cos(w.time * 6), y: Math.sin(w.time * 6) }));
  assert(spin.amount > 0 && spin.amount < 1);
  Object.assign(other, { x: toy.x + 120, y: toy.y });
  step(w, idle, dt);
  assert.equal(spin.amount, 0);
  assert.equal(spin.angle, null);
});

test("a player or a decoy can be revealed first for identical guesses", () => {
  const first = new Set();
  for (const roll of [0, 0.99]) {
    const w = pond(2, false, seeded());
    freeze(w);
    guess(w, 0, w.seats[1].duck);
    guess(w, 1, crowd(w));
    w.random = () => roll;
    step(w, idle, dt);
    first.add(w.trials[0][0] === w.seats[1].duck);
  }
  assert.equal(first.size, 2);
});
