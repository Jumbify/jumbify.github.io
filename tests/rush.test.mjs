import test from "node:test";
import assert from "node:assert/strict";
import { matchAction, route } from "../arcade.mjs";
import {
  events,
  rush,
  tickRush,
  syncRushPlayers,
  rushFrame,
  readRush,
} from "../assets/party/rush.js";

const idle = () => ({ x: 0, y: 0, pressed: false });
const advance = (w, input = idle) => tickRush(w, input, 1 / 120, () => {});
function place(round, x, y, time = 0) {
  const w = rush(2, round);
  w.time = time;
  Object.assign(w.bodies[0], { x, y });
  Object.assign(w.bodies[1], { x: 0, y: -230 });
  return w;
}

test("all ten events finish, keep eight bots in bounds and restore guest frames", () => {
  assert.equal(events.length, 10);
  for (let round = 1; round <= events.length; round++) {
    const w = rush(8, round);
    for (let i = 0; i < 3010 && w.winner === null; i++)
      advance(w, (id) => ({
        x: Math.cos(id),
        y: Math.sin(id),
        pressed: i % 240 === 0,
      }));
    assert.equal(w.winner, -1);
    assert(
      w.bodies.every(
        (p) =>
          p.alive &&
          Math.hypot(p.x, p.y) < 236 &&
          p.points >= 0 &&
          p.points <= 120,
      ),
    );
    const guest = rush(8, round);
    readRush(guest, rushFrame(w));
    assert.deepEqual(rushFrame(guest), rushFrame(w));
  }
});

test("stars respawn on cooldown, moving pins require a dash", () => {
  const stars = place(1, 103, 0);
  advance(stars);
  advance(stars);
  assert.equal(stars.bodies[0].points, 1);
  const pins = place(10, 103, 0);
  advance(pins);
  assert.equal(pins.bodies[0].points, 0);
  advance(pins, () => ({ ...idle(), pressed: true }));
  assert.equal(pins.bodies[0].points, 1);
});

test("moving zones, paint theft and laser immunity", () => {
  const light = place(2, 14, 0, 0.198);
  advance(light);
  assert.deepEqual(
    light.bodies.map((p) => p.points),
    [1, 0],
  );
  const ink = place(3, 0, 0);
  advance(ink);
  ink.bodies[0].x = 104;
  ink.bodies[1].y = 0;
  advance(ink);
  assert.deepEqual(
    ink.bodies.map((p) => p.points),
    [1, 2],
  );
  const laser = place(4, 100, 0);
  advance(laser);
  advance(laser);
  assert.equal(laser.bodies[0].points, 11);
});

test("delivery, crown transfer, remembered pad and ordered gates", () => {
  const mail = place(5, -167, 0);
  advance(mail);
  assert.equal(mail.bodies[0].flag, 1);
  mail.bodies[0].x = 167;
  advance(mail);
  assert.equal(mail.bodies[0].points, 1);
  const crown = place(6, 0, 0);
  advance(crown);
  crown.bodies[1].y = -49;
  advance(crown);
  assert.equal(crown.holder, 0);
  crown.time = 1.1;
  advance(crown);
  assert.equal(crown.holder, 1);
  const memory = place(7, 167, 0, 4.998);
  memory.field[0] = 0;
  advance(memory);
  assert.equal(memory.bodies[0].points, 1);
  const gates = place(8, -167, 0);
  advance(gates);
  assert.equal(gates.bodies[0].points, 0);
  gates.bodies[0].x = 167;
  advance(gates);
  assert.equal(gates.bodies[0].points, 1);
});

test("host relay, score validation, shared wins and final podium", () => {
  const room = {
    rush: true,
    phonesOnly: true,
    phase: "playing",
    turn: 3,
    round: 10,
    host: "A",
    players: ["A", "B"].map((token) => ({ token, score: 0 })),
  };
  const frame = { type: "arena", turn: 3, arena: rushFrame(rush(2, 10)) };
  assert(route(room, 0, frame).broadcast);
  assert(!route(room, 1, frame));
  assert(!route(room, 0, { ...frame, arena: [1] }));
  const finish = (scores) =>
    matchAction(room, { type: "finish", scores, turn: 3 });
  for (const scores of [[2], [0, -1], [1, 121], [2, 1.5]])
    assert(!finish(scores));
  assert(finish([2, 2]));
  assert.equal(room.phase, "podium");
  assert.deepEqual(
    room.players.map((p) => p.score),
    [6, 6],
  );
  assert(!finish([2, 2]));
});

test("every seat starts clear of hazards and equally far from the first race target", () => {
  for (let n = 2; n <= 8; n++) {
    for (const round of [4, 5, 8]) {
      const w = rush(n, round);
      while (w.time < 0.5) advance(w);
      for (const p of w.bodies) {
        assert.equal(p.points, round === 4 ? 12 : 0);
        assert.equal(p.flag, 0);
        assert(Math.hypot(p.x, p.y) <= 235);
        if (round !== 4) {
          const target = round === 5 ? -167 : 167;
          assert(Math.abs(Math.hypot(p.x - target, p.y) - 195) < 1e-6);
        }
      }
    }
  }
});

test("only the new crown holder scores on a transfer tick in either direction", () => {
  for (const holder of [0, 1]) {
    const w = place(6, 0, 0, 0.199);
    w.bodies[1].y = 49;
    w.holder = holder;
    advance(w);
    assert.equal(w.holder, 1 - holder);
    assert.equal(w.bodies[holder].points, 0);
    assert.equal(w.bodies[w.holder].points, 1);
  }
});

test("contested paint remains neutral or with its previous owner", () => {
  for (const owner of [-1, 0, 1]) {
    const w = place(3, -24.5, 0);
    Object.assign(w.bodies[1], { x: 24.5, y: 0 });
    if (owner >= 0) {
      w.bodies[1 - owner].alive = false;
      advance(w);
      w.bodies[1 - owner].alive = true;
    }
    for (let i = 0; i < 60; i++) advance(w);
    assert.deepEqual(
      w.bodies.map((p) => p.points),
      [+(owner === 0), +(owner === 1)],
    );
  }
});

test("offline players cannot contest paint or steal the crown and drop it on disconnect", () => {
  const offline = [{ online: true }, { online: false }];
  const online = [{ online: true }, { online: true }];
  const w = place(6, 100, 0, 0.199);
  w.holder = 0;
  Object.assign(w.bodies[1], { x: 149, y: 0 });
  syncRushPlayers(w, offline);
  advance(w);
  assert.equal(w.holder, 0);
  const guest = rush(2, 6);
  readRush(guest, rushFrame(w));
  assert.equal(guest.bodies[1].alive, false);
  syncRushPlayers(w, online);
  advance(w);
  assert.equal(w.holder, 1);
  syncRushPlayers(w, offline);
  assert.equal(w.holder, -1);
  const ink = place(3, -24.5, 0);
  Object.assign(ink.bodies[1], { x: 24.5, y: 0 });
  syncRushPlayers(ink, offline);
  advance(ink);
  assert.deepEqual(
    ink.bodies.map((p) => p.points),
    [1, 0],
  );
});

test("laser damage is distinct from a two-player collision", () => {
  const w = place(4, 100, 0);
  const effects = [];
  tickRush(w, idle, 1 / 120, (type, p) => effects.push([type, p.id]));
  assert.deepEqual(effects, [["laser", 0]]);
});

test("away players cannot win and all-zero rounds award nothing", () => {
  for (const [scores, winners] of [
    [[3, 5], [0]],
    [[0, 0], []],
  ]) {
    const room = {
      rush: true,
      phase: "playing",
      turn: 1,
      round: 1,
      players: [{ score: 0 }, { score: 0, away: true }],
    };
    assert(matchAction(room, { type: "finish", turn: 1, scores }));
    assert.deepEqual(room.recap.winners, winners);
  }
});

test("a cup starts with stars and visits each event once", () => {
  const s = { rush: true, turn: 0, phase: "lobby", players: [{}, {}] };
  assert(matchAction(s, { type: "start", turn: 0 }, () => true));
  assert.equal(s.order[0], 1);
  assert.deepEqual(
    s.order.toSorted((a, b) => a - b),
    events.map((_, i) => i + 1),
  );
});

test("placement skips tied ranks, absent seats and zeroes; final doubles all places", () => {
  function finish(round, scores, delivered) {
    const room = {
      rush: true,
      phase: "playing",
      round,
      turn: 1,
      order: Array(10).fill(delivered ? 5 : 1),
      players: scores.map((_, token) => ({ score: 0, token })),
    };
    assert(
      matchAction(
        room,
        { turn: 1, type: "finish", scores, delivered },
        (i) => i !== 4,
      ),
    );
    return room.recap.awards;
  }
  assert.deepEqual(finish(2, [7, 7, 3, 1, 9]), [3, 3, 1, 0, 0]);
  assert.deepEqual(finish(2, [2, 0, 0]), [3, 0, 0]);
  assert.deepEqual(finish(10, [2, 1, 3, 1]), [4, 2, 6, 2]);
  assert.deepEqual(finish(3, [3, 3, 2], [18000, 17000, 13000]), [2, 3, 1]);
});

test("offline laser seats take the same hits as stationary connected seats", () => {
  for (let n = 2; n <= 8; n++) {
    const live = rush(n, 4),
      away = structuredClone(live);
    syncRushPlayers(
      away,
      away.bodies.map((p) => ({ online: p.id !== 0 })),
    );
    while (live.time < 17) {
      advance(live);
      advance(away);
    }
    assert(live.bodies[0].points < 12);
    assert.equal(away.bodies[0].points, live.bodies[0].points);
    syncRushPlayers(
      away,
      away.bodies.map(() => ({ online: true })),
    );
    while (live.winner === null) {
      advance(live);
      advance(away);
    }
    assert.deepEqual(
      away.bodies.map((p) => p.points),
      live.bodies.map((p) => p.points),
    );
  }
});

test("closest challenger wins the crown independent of seat order", () => {
  for (const near of [0, 1]) {
    const w = rush(3, 6);
    w.time = 1;
    w.holder = 2;
    w.bodies.forEach((p, i) =>
      Object.assign(p, { x: i === 2 ? 0 : i === near ? 48 : -50, y: 0 }),
    );
    advance(w);
    assert.equal(w.holder, near);
  }
});

test("spotlight begins centered and no seat starts scoring", () => {
  for (let n = 2; n <= 8; n++) {
    const w = rush(n, 2);
    while (w.time < 0.4) advance(w);
    for (const p of w.bodies) assert.equal(p.points, 0);
  }
});

// Fixed button traces, independent of frame state. Exercise timing margins
// and seat symmetry, not player ability or expected human win rates.
test("eight wave jumps tolerate early/late presses; idle and mistimed traces miss", () => {
  for (let n = 2; n <= 8; n++)
    for (const pressMs of [null, 100, 700, 850, 1000]) {
      const w = rush(n, 9);
      w.time = 0;
      for (let frame = 0; frame < 2401 && w.winner === null; frame++) {
        advance(w, () => ({
          ...idle(),
          pressed:
            pressMs !== null && frame % 300 === Math.round(pressMs * 0.12),
        }));
      }
      for (const p of w.bodies) assert.equal(p.points, pressMs >= 700 ? 8 : 0);
    }
});

test("Flash Floor locks movement during previews and checks five positions in order", () => {
  const w = rush(2, 7);
  w.time = 0;
  w.field.splice(0, 5, 0, 3, 0, 3, 0);
  const start = w.bodies.map((p) => p.x);
  while (w.time < 1.9) advance(w, () => ({ x: 1, y: 0, pressed: true }));
  assert.deepEqual(
    w.bodies.map((p) => p.x),
    start,
  );
  // Isolate the five scoring boundaries from steering.
  const beeps = [];
  for (const [i, t] of [5, 8, 14, 17, 20].entries()) {
    w.time = t - 0.004;
    Object.assign(w.bodies[0], { x: i % 2 ? -167 : 167, y: 0 });
    Object.assign(w.bodies[1], { x: 0, y: 167 });
    tickRush(w, idle, 1 / 120, (type) => {
      if (type === "beep") beeps.push(i);
    });
  }
  assert.deepEqual(beeps, [0, 1, 2, 3, 4]);
  assert.deepEqual(
    w.bodies.map((p) => p.points),
    [5, 0],
  );
});

test("a missed pin dash costs exactly one point and cannot make a score negative", () => {
  const w = place(10, 0, 0);
  w.bodies[0].points = 1;
  for (let i = 0; i < 2; i++) {
    Object.assign(w.bodies[0], { x: 0, y: 0, vx: 0, vy: 0, cool: 0 });
    w.field.fill(10);
    advance(w, () => ({ ...idle(), pressed: true }));
    for (let f = 0; f < 60; f++) advance(w);
    assert.equal(w.bodies[0].points, 0);
  }
});

// Replay the same stick holds with different reaction delays and swapped seats.
// No position sampling, instant steering corrections or future frame inputs.
test("remembered pads are reachable with ordinary held directions", () => {
  for (const delay of [0.2, 0.35, 0.5])
    for (const seat of [0, 1]) {
      const w = rush(2, 7);
      w.time = 0;
      w.field.splice(0, 5, 0, 3, 0, 3, 0);
      Object.assign(w.bodies[seat], { x: -167, y: 0 });
      Object.assign(w.bodies[1 - seat], { x: 0, y: -167 });
      const starts = [2, 5, 11, 14, 17];
      for (let frame = 0; frame < 2401 && w.winner === null; frame++) {
        const t = frame / 120 - delay;
        const leg = starts.findIndex((start) => t >= start && t < start + 2.2);
        advance(w, (i) => ({
          x: i === seat && leg >= 0 ? (leg % 2 ? -1 : 1) : 0,
          y: 0,
          pressed: false,
        }));
      }
      assert.equal(w.bodies[seat].points, 5);
      assert.equal(w.bodies[1 - seat].points, 0);
    }
});

test("an exact crown tie can go to either challenger", (t) => {
  for (const [draw, seat] of [
    [0, 0],
    [0.99, 1],
  ]) {
    const w = rush(3, 6);
    w.time = 1;
    w.holder = 2;
    w.bodies.forEach((p, i) => Object.assign(p, { x: [49, -49, 0][i], y: 0 }));
    const random = t.mock.method(Math, "random", () => draw);
    advance(w);
    random.mock.restore();
    assert.equal(w.holder, seat);
  }
});
