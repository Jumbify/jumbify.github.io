import test from "node:test";
import assert from "node:assert/strict";
import { matchAction, route } from "../arcade.mjs";
import { pond, step, tell, snapshot, restore, frameLength, size, toys, grace, seconds, dunks } from "../assets/party/pond.js";

const dt = 1 / 120;
const idle = () => ({ x: 0, y: 0, pressed: false });
function seeded(seed = 7) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const mine = (w, i) => w.ducks[w.seats[i].duck];
// Move everything else away so only the ducks being tested are in reach.
function clear(w) {
  w.ducks.forEach((d) => Object.assign(d, { x: 40, y: 400, wait: 1e6, goal: null }));
}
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
          assert(w.toys.every((t) => Math.hypot(d.x - t.x, d.y - t.y) > 46));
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

test("the crowd visits the toys, keeps moving and never triggers anything", () => {
  const w = pond(2, false, seeded(3));
  w.time = 0;
  const visited = new Set();
  let moving = 0, ticks = 0;
  for (let i = 0; i < 60 / dt; i++) {
    // Park both players in a corner.
    w.seats.forEach((s, k) => Object.assign(w.ducks[s.duck], { x: 520, y: 40 + k * 5 }));
    step(w, idle, dt);
    ticks++;
    moving += w.ducks.filter((d) => d.moving).length / w.ducks.length;
    w.ducks.forEach((d) => w.toys.forEach((t, k) => Math.hypot(d.x - t.x, d.y - t.y) < 46 && visited.add(d.id + "-" + k)));
  }
  assert(visited.size > 60, "toys need a crowd to hide in");
  assert(moving / ticks > 0.4 && moving / ticks < 0.9, String(moving / ticks));
  assert.equal(w.best, 0);
  assert.equal(w.news[0], 0);
});

test("dunks wait for the grace period, spend one try and only reach nearby ducks", () => {
  const w = pond(3, false, seeded());
  clear(w);
  w.time = 1;
  Object.assign(mine(w, 0), { x: 500, y: 200, face: 0 });
  Object.assign(mine(w, 1), { x: 540, y: 200 });
  Object.assign(mine(w, 2), { x: 700, y: 700 });
  const attack = (i) => ({ x: 0, y: 0, pressed: i === 0 });
  step(w, attack, dt);
  assert.equal(w.seats[1].by, -1);
  assert.equal(tell(w, 0)[0], 1);
  w.time = grace;
  // The player far away has nobody in reach, so nothing is spent.
  step(w, (i) => ({ x: 0, y: 0, pressed: i === 2 }), dt);
  assert.equal(w.seats[2].dunks, dunks);
  step(w, attack, dt);
  assert.equal(w.seats[1].by, 0);
  assert.equal(w.seats[0].dunks, dunks - 1);
  assert.deepEqual(tell(w, 1).slice(0, 1), [3]);
  assert.equal(mine(w, 1).who, 1);
  assert.equal(w.done, null);
});

test("innocent ducks cost a dunk but no player", () => {
  const w = pond(2, false, seeded());
  clear(w);
  w.time = grace;
  Object.assign(mine(w, 0), { x: 500, y: 200, face: 0 });
  Object.assign(mine(w, 1), { x: 900, y: 700 });
  const decoy = w.ducks.find((d) => !w.seats.some((s) => s.duck === d.id));
  Object.assign(decoy, { x: 530, y: 200 });
  step(w, (i) => ({ x: 0, y: 0, pressed: !i }), dt);
  assert(decoy.sunk >= grace);
  assert.equal(decoy.who, -1);
  assert.equal(w.seats[0].dunks, dunks - 1);
  assert.equal(w.done, null);
});

test("two players can dunk each other, and the last one left wins", () => {
  for (const both of [true, false]) {
    const w = pond(2, false, seeded());
    clear(w);
    w.time = grace;
    Object.assign(mine(w, 0), { x: 500, y: 200 });
    Object.assign(mine(w, 1), { x: 530, y: 200 });
    step(w, (i) => ({ x: 0, y: 0, pressed: both || !i }), dt);
    assert.equal(w.done.how, both ? "none" : "last");
    assert.equal(w.done.winner, both ? -1 : 0);
    assert.deepEqual(w.done.out, both ? [1, 0] : [-1, 0]);
    assert(w.seats.every((s, i) => w.ducks[s.duck].who === i));
  }
});

test("finding every toy wins, and time runs out without one", () => {
  const w = pond(3, false, seeded());
  w.time = 0;
  toys.forEach((_, t) => {
    assert.equal(w.done, null);
    Object.assign(mine(w, 1), { x: w.toys[t].x, y: w.toys[t].y });
    step(w, idle, dt);
    assert.equal(w.news[1], t);
  });
  assert.deepEqual([w.done.how, w.done.winner], ["toys", 1]);
  const slow = pond(2, true, seeded());
  slow.time = seconds;
  step(slow, idle, dt);
  assert.equal(slow.done.how, "time");
});

test("dunked players throw bread that draws the crowd, not the players", () => {
  const w = pond(3, false, seeded());
  clear(w);
  w.time = 20;
  w.seats[0].by = 1;
  Object.assign(w.hands[0], { x: 500, y: 400 });
  w.ducks.forEach((d) => Object.assign(d, { x: 560, y: 480 }));
  Object.assign(w.toys, w.toys.map(() => ({ x: 9000, y: 9000 })));
  const drop = (i) => ({ x: 0, y: 0, pressed: !i });
  step(w, drop, dt);
  const thrown = w.hands[0].crumb[2];
  for (let i = 0; i < 240; i++) step(w, drop, dt);
  assert.equal(w.hands[0].crumb[2], thrown, "bread has a cooldown");
  const near = w.ducks.filter((d) => Math.hypot(d.x - 500, d.y - 400) < 60).length;
  assert(near > w.ducks.length - 5, String(near));
  assert.deepEqual([mine(w, 1).x, mine(w, 2).x], [560, 560]);
});

test("snapshots redraw the pool and never say which duck is whose", () => {
  for (let n = 2; n <= 8; n++) {
    const w = pond(n, true, seeded(n));
    w.time = 3;
    step(w, () => ({ x: 1, y: 0, pressed: true }), dt);
    const frame = snapshot(w);
    assert.equal(frame.length, frameLength(n));
    const copy = pond(n, true);
    restore(copy, frame);
    assert.deepEqual(snapshot(copy), frame);
    assert(copy.ducks.every((d) => d.who === -1));
    // The biggest frame has to fit the room's message limit.
    assert(JSON.stringify({ type: "arena", arena: frame, turn: 99 }).length < 12000);
  }
});

test("the relay sends private progress to one phone and checks every frame", () => {
  const s = room();
  const m = { type: "tell", turn: 1, to: 2, tell: [2, 31, 3, 3] };
  assert.deepEqual(route(s, -1, m), { to: "P2", data: { tell: m.tell, turn: 1 } });
  assert(!route(s, 1, m));
  assert(!route(s, -1, { ...m, tell: [2, 32, 3, 3] }));
  assert(!route(s, -1, { ...m, tell: [2, 31, 3] }));
  assert(!route({ ...s, duck: false }, -1, m));
  const phones = { ...s, host: "P0", phonesOnly: true };
  const arena = snapshot(pond(3, true));
  assert(route(phones, 0, { type: "arena", turn: 1, arena }).broadcast);
  assert(!route(phones, 1, { type: "arena", turn: 1, arena }));
  assert(!route(phones, 0, { type: "arena", turn: 1, arena: arena.slice(1) }));
});

test("scores come from what happened, for five rounds", () => {
  const s = room();
  const finish = (extra) => matchAction(s, { type: "finish", turn: s.turn, ...extra });
  for (const bad of [
    { how: "toys", winner: -1, out: [-1, -1, -1] },
    { how: "time", winner: 0, out: [-1, -1, -1] },
    { how: "last", winner: 1, out: [-1, 0, 0] },
    { how: "toys", winner: 0, out: [-1, -1] },
    { how: "toys", winner: 0, out: [-1, 1, -1] },
    { how: "toys", winner: 5, out: [-1, -1, -1] },
    { how: "win", winner: 0, out: [-1, -1, -1] },
    { winner: 0 },
  ]) assert.equal(finish(bad), false, JSON.stringify(bad));
  assert(finish({ how: "last", winner: 0, out: [-1, 0, 0] }));
  assert.deepEqual(s.players.map((p) => p.score), [3, 0, 0]);
  assert.equal(s.phase, "break");
  Object.assign(s, { phase: "playing", round: 5 });
  assert(finish({ how: "toys", winner: 1, out: [2, -1, -1] }));
  assert.deepEqual(s.players.map((p) => p.score), [3, 2, 1]);
  assert.equal(s.phase, "podium");
  assert.deepEqual(s.recap, { how: "toys", out: [2, -1, -1] });
});
