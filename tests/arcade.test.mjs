import test from "node:test";
import assert from "node:assert/strict";
import { matchAction, route } from "../arcade.mjs";
import { receiver, realtime } from "../assets/party/realtime.js";
import { arena, step, snapshot, restore } from "../assets/party/arena.js";
const idle = () => ({ x: 0, y: 0, pressed: false });
const room = () => ({
  host: "tv",
  phase: "playing",
  round: 1,
  turn: 1,
  players: ["A", "B"].map((token) => ({ token, score: 0 })),
});
test("relay assigns seat, separates recipients, rejects stale and invalid frames", () => {
  const s = room(),
    m = { type: "pad", turn: 1, from: 1, to: 1, frame: [1, 0, 1, 0] };
  assert.deepEqual(route(s, 0, m), {
    to: "tv",
    data: { from: 0, pad: true, turn: 1, frame: m.frame },
  });
  assert(!route(s, -1, m));
  assert(!route(s, 0, { ...m, turn: 0 }));
  assert(!route(s, 0, { ...m, frame: [1, NaN, 2, 0] }));
  assert.equal(
    route(s, -1, { type: "rtc", to: 1, sdp: "test", turn: 1 }).to,
    "B",
  );
  assert(!route(s, -1, { type: "rtc", to: 5, sdp: "test", turn: 1 }));
});
test("controller de-duplicates repeated dash packets and expires held inputs", () => {
  const pad = receiver();
  pad.push([3, 1, 1, 1], 10);
  pad.push([2, 0, 0, 0], 15);
  const a = pad.read(20);
  assert(a.pressed);
  assert(Math.hypot(a.x, a.y) <= 1);
  pad.push([4, 1, 1, 1], 30);
  assert(!pad.read(40).pressed);
  assert.deepEqual(pad.read(400), idle());
});
test("dash impulse transfers through contact and the cooldown prevents another dash", () => {
  const w = arena(2, 1);
  w.time = 0;
  const [a, b] = w.bodies;
  Object.assign(a, { x: 0, y: 0 });
  Object.assign(b, { x: 49, y: 0 });
  const input = (i) => (i === 0 ? { x: 1, y: 0, pressed: true } : idle());
  step(w, input, 1 / 120);
  assert(b.vx > 500);
  assert(a.vx < 50);
  step(w, input, 1 / 120);
  assert(a.vx < 60);
});
test("all supported player counts spawn safely, shrinking rim ends idle rounds", () => {
  for (let n = 2; n <= 8; n++) {
    const w = arena(n, 1);
    for (let i = 0; i < 400; i++) step(w, idle, 1 / 120);
    assert(w.bodies.every((p) => p.alive));
    for (let i = 0; i < 5000 && w.winner === null; i++) step(w, idle, 1 / 120);
    assert.notEqual(w.winner, null);
  }
});
test("score only once per round, stop at three or after overtime and reset", () => {
  const s = room();
  s.players[0].score = 2;
  const m = { type: "finish", winner: 0, turn: s.turn };
  assert(!matchAction(s, { ...m, winner: 2 }));
  assert(matchAction(s, m));
  assert(!matchAction(s, m));
  assert.equal(s.phase, "podium");
  assert.equal(s.players[0].score, 3);
  assert(matchAction(s, { type: "reset", turn: s.turn }, () => true));
  assert(!matchAction(s, { type: "start", turn: s.turn }, (t) => t === "A"));
  assert(matchAction(s, { type: "start", turn: s.turn }, () => true));
  s.round = 7;
  assert(matchAction(s, { type: "finish", winner: -1, turn: s.turn }));
  assert.equal(s.phase, "break");
  assert.deepEqual(s.tiebreak, [0, 1]);
  Object.assign(s, { round: 8, phase: "playing" });
  assert(matchAction(s, { type: "finish", winner: -1, turn: s.turn }));
  assert.equal(s.phase, "podium");
  assert(s.players.every((p) => !p.score));
});
test("only the host can signal controller state to a specific phone", () => {
  const s = room();
  const cue = { type: "cue", turn: 1, to: 0, cue: "go" };
  assert.equal(route(s, -1, cue).to, "A");
  assert(!route(s, 1, cue));
  assert(!route(s, -1, { ...cue, to: 3 }));
  s.phase = "break";
  assert(!route(s, -1, cue));
});
test("simultaneous exits draw and a lone survivor ends the round once", () => {
  for (const both of [true, false]) {
    const w = arena(2, 1);
    w.time = 0;
    w.bodies[0].x = 300;
    if (both) w.bodies[1].x = -300;
    step(w, idle, 1 / 120);
    assert.equal(w.winner, both ? -1 : 1);
    const t = w.time;
    step(w, idle, 1 / 120);
    assert.equal(w.time, t);
  }
});

test("only the playing host broadcasts complete, current arena snapshots", () => {
  const s = { ...room(), host: "B", phonesOnly: true };
  const world = arena(2, 1);
  Object.assign(world.bodies[1], { x: 234.1, alive: false });
  const m = { type: "arena", turn: 1, arena: snapshot(world) };
  const packet = route(s, 1, m);
  assert(packet.broadcast);
  const copy = arena(2, 1);
  restore(copy, packet.data.arena);
  assert.deepEqual(snapshot(copy), m.arena);
  assert.equal(copy.bodies[1].alive, false);
  assert.equal(copy.bodies[1].x, 234.1);
  assert(!route(s, 0, m));
  assert(!route(s, 1, { ...m, turn: 2 }));
  assert(!route(s, 1, { ...m, arena: m.arena.slice(1) }));
  assert(!route(s, 1, { ...m, arena: m.arena.with(0, Infinity) }));
  assert(!route(room(), -1, { ...m, to: 0 }));
  assert.equal(route(s, 1, { type: "rtc", turn: 1, sdp: "ok", to: 0 }).to, "A");
  assert.equal(route(s, 0, { type: "pad", turn: 1, frame: [1, 1, 0, 0] }).to, "B");
});

test("a playing host reads local and remote controls independently", () => {
  const net = realtime({ ...room(), owner: true, me: 1 }, () => assert.fail());
  net.move(0, 1);
  net.press();
  net.receive({ pad: true, turn: 1, from: 0, frame: [1, -1, 0, 0] });
  assert.deepEqual(net.read(0), { x: -1, y: 0, pressed: false });
  assert.deepEqual(net.read(1), { x: 0, y: 1, pressed: true });
  assert.deepEqual(net.read(1), { x: 0, y: 1, pressed: false });
  net.close();
});

test("only the leaders can win sudden death", () => {
  const s = room();
  s.players.push({token: "C", score: 0});
  s.players[0].score = s.players[1].score = 2;
  s.round = 7;
  assert(matchAction(s, {type: "finish", turn: s.turn, winner: 2}));
  assert.deepEqual(s.tiebreak, [0, 1]);
  Object.assign(s, {round: 8, phase: "playing"});
  assert(!matchAction(s, {type: "finish", turn: s.turn, winner: 2}));
  assert(matchAction(s, {type: "finish", turn: s.turn, winner: 1}));
  assert.equal(s.phase, "podium");
  assert.equal(s.players[1].score, 3);
});
