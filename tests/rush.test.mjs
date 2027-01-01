import { road, course, racing, raceRank } from "../assets/party/racing.js";
import { level, constrain } from "../assets/party/levels.js";
import { createView } from "../assets/party/rush-camera.js";
import {
  crests,
  dockRadius,
  swimming,
  protectedLanding,
} from "../assets/party/tide.js";
import { paintMask, coverage } from "../assets/party/paint.js";
import test from "node:test";
import assert from "node:assert/strict";
import { matchAction, route } from "../arcade.mjs";
import {
  eventAt,
  events,
  rush,
  tickRush,
  syncRushPlayers,
  rushFrame,
  readRush,
} from "../assets/party/rush.js";

function inside(w, p) {
  if (racing(w.round)) return p.x >= 0 && p.x <= 100 && Math.abs(p.y) <= 35;
  const map = level(w.round, w.bodies.length);
  if (!map) return Math.hypot(p.x, p.y) < 236;
  return (
    map.edges.every(
      ({ x, y, nx, ny }) => (p.x - x) * nx + (p.y - y) * ny >= 24.999,
    ) &&
    map.walls.every(
      ([x, y, a, b]) =>
        Math.abs(p.x - x) >= a + 23.999 || Math.abs(p.y - y) >= b + 23.999,
    )
  );
}
const idle = () => ({ x: 0, y: 0, pressed: false });
const advance = (w, input = idle) => tickRush(w, input, 1 / 120, () => {});
function place(round, x, y, time = 0) {
  const w = rush(2, round);
  w.time = time;
  Object.assign(w.bodies[0], { x, y });
  Object.assign(w.bodies[1], { x: 0, y: -230 });
  return w;
}

test("all fifteen events finish, keep eight bots in bounds and restore guest frames", () => {
  assert.equal(Object.keys(events).length, 15);
  for (const round of Object.keys(events).map(Number)) {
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
        (p) => p.alive && inside(w, p) && p.points >= 0 && p.points <= 500,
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
  const center = 130 * 261 + 130;
  ink.bodies[0].x = 104;
  ink.bodies[1].y = 0;
  for (let i = 0; i < 105; i++) advance(ink);
  assert.equal(paintMask(ink).owner[center], 1);
  const before = ink.bodies[0].points;
  for (let i = 0; i < 20; i++) advance(ink);
  assert.equal(paintMask(ink).owner[center], 2);
  assert(ink.bodies[0].points < before);
  assert(ink.bodies[1].points > ink.bodies[0].points);
  const laser = place(4, 100, 0);
  advance(laser);
  advance(laser);
  assert.equal(laser.bodies[0].points, 5);
});

test("delivery, crown transfer and remembered pad", () => {
  const mail = place(5, 70, 0);
  advance(mail);
  assert.equal(mail.bodies[0].flag, 1);
  mail.bodies[0].x = 180;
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
  for (const scores of [[2], [0, -1], [1, 501], [2, 1.5]])
    assert(!finish(scores));
  assert(finish([2, 2]));
  assert.equal(room.phase, "podium");
  assert.deepEqual(
    room.players.map((p) => p.score),
    [6, 6],
  );
  assert(!finish([2, 2]));
});

test("every seat starts clear of lasers and parcels", () => {
  for (let n = 2; n <= 8; n++) {
    for (const round of [4, 5]) {
      const w = rush(n, round);
      while (w.time < 0.5) advance(w);
      for (const p of w.bodies) {
        assert.equal(p.points, round === 4 ? 6 : 0);
        assert.equal(p.flag, 0);
        assert(inside(w, p));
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
    for (let i = 0; i < 150; i++) advance(w);
    assert.equal(paintMask(w).owner[130 * 261 + 130], owner + 1);
    assert(w.bodies.every((p) => p.points > 0));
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
  assert.equal(ink.bodies[1].points, 0);
  assert.equal(paintMask(ink).owner[130 * 261 + 130], 1);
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
    [1, 3, 4, 5, 6, 7, 9, 10, 11, 12],
  );
});

test("placement skips tied ranks, absent seats and zeroes; final doubles all places", () => {
  function finish(round, scores) {
    const room = {
      rush: true,
      phase: "playing",
      round,
      turn: 1,
      order: Array(10).fill(5),
      players: scores.map((_, token) => ({ score: 0, token })),
    };
    assert(
      matchAction(room, { turn: 1, type: "finish", scores }, (i) => i !== 4),
    );
    return room.recap.awards;
  }
  assert.deepEqual(finish(2, [7, 7, 3, 1, 9]), [3, 3, 1, 0, 0]);
  assert.deepEqual(finish(2, [2, 0, 0]), [3, 0, 0]);
  assert.deepEqual(finish(10, [2, 1, 3, 1]), [4, 2, 6, 2]);
  assert.deepEqual(finish(3, [3, 3, 2]), [3, 3, 1]);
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
test("jump timing has a forgiving window and idle seats never score", () => {
  for (let n = 2; n <= 8; n++)
    for (const pressMs of [null, 100, 850, 1000, 1150]) {
      const w = rush(n, 9);
      w.time = 0;
      for (let frame = 0; frame < 335; frame++)
        advance(w, () => ({
          ...idle(),
          pressed: pressMs !== null && frame === Math.round(pressMs * 0.12),
        }));
      for (const p of w.bodies) assert.equal(p.points, pressMs >= 850 ? 1 : 0);
    }
  const w = rush(8, 9);
  while (w.winner === null) advance(w);
  assert(w.bodies.every((p) => !p.points && p.alive));
  assert.equal(w.radius, 170);
});

test("High Tide misses push with the water and a crest only connects once", () => {
  const w = place(9, 0, 0, 4.12);
  const p = w.bodies[0];
  p.chain = 2;
  advance(w);
  assert.equal(p.chain, 0);
  assert(p.vx < -350);
  assert.equal(p.vy, 0);
  assert.equal(p.flag, 2);
  advance(w);
  assert(p.vx > -375);
  assert.equal(p.points, 0);
});

test("a running shove can send a rival over the edge, costing exactly one point", () => {
  const w = place(9, 206, 0);
  const [a, b] = w.bodies;
  a.vx = 145;
  Object.assign(b, { x: 253, y: 0, points: 3, chain: 2 });
  advance(w);
  assert(b.vx > 180);
  for (let i = 0; i < 10; i++) advance(w);
  assert(swimming(w, b));
  assert.equal(b.points, 2);
  assert.equal(b.chain, 0);
  assert(b.alive);
  const guest = rush(2, 9);
  readRush(guest, rushFrame(w));
  assert(swimming(guest, guest.bodies[1]));
  for (let i = 0; i < 105; i++)
    advance(w, () => ({ ...idle(), pressed: true }));
  assert(swimming(w, b));
  assert.equal(b.cool, 0);
  assert.equal(b.points, 2);
  for (let i = 0; i < 12; i++) advance(w);
  assert(!swimming(w, b));
  assert(protectedLanding(w, b));
  assert(Math.hypot(b.x, b.y) < 110);
  for (let i = 0; i < 60; i++) advance(w);
  assert(!protectedLanding(w, b));
});

test("a shrinking edge can drop a stationary player without negative scores", () => {
  const w = place(9, 247, 0, 5.2);
  w.bodies[0].flag = 3;
  advance(w);
  assert(swimming(w, w.bodies[0]));
  assert.equal(w.bodies[0].points, 0);
  assert.equal(dockRadius(3), 260);
  assert.equal(dockRadius(13), 200);
  assert.equal(dockRadius(20), 170);
});

test("both storm pairs can be cleared from center with two timed jumps", () => {
  const w = place(9, 0, 0, 15);
  w.bodies[1].alive = false;
  const p = w.bodies[0];
  assert.equal(crests(14.9).length, 1);
  for (const t of [16.1, 18.6]) {
    const pair = crests(t);
    assert.deepEqual(
      pair.map((q) => q.direction),
      [1, 2],
    );
    assert(pair.every((q) => Math.abs(q.line) < 60));
  }
  for (let i = 0; i < 600; i++)
    advance(w, () => ({ ...idle(), pressed: i === 114 || i === 414 }));
  assert.equal(p.chain, 4);
  assert.equal(p.points, 5);
  assert.equal(p.flag, 960);
  assert.equal(p.hits, 0);
});

test("returning through a passing crest cannot award a free jump", () => {
  const w = place(9, 199, 0, 15);
  const p = w.bodies[0];
  advance(w);
  assert(swimming(w, p));
  while (swimming(w, p)) advance(w, () => ({ ...idle(), pressed: true }));
  assert.equal(p.points, 0);
  assert(protectedLanding(w, p));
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

test("a missed pin dash resets the combo and keeps earned points", () => {
  const w = place(10, 0, 0);
  w.bodies[0].points = 1;
  w.bodies[0].chain = 2;
  for (let i = 0; i < 2; i++) {
    Object.assign(w.bodies[0], { x: 0, y: 0, vx: 0, vy: 0, cool: 0 });
    w.field.fill(10);
    advance(w, () => ({ ...idle(), pressed: true }));
    for (let f = 0; f < 60; f++) advance(w);
    assert.equal(w.bodies[0].points, 1);
    assert.equal(w.bodies[0].chain, 0);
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

const tap = (id) => ({ ...idle(), pressed: id === 0 });
test("saved Encore orders resolve the retired slot to Pin Pop with its score limit", () => {
  const s = {
    rush: true,
    phase: "playing",
    turn: 5,
    round: 3,
    order: [1, 11, 8, 16, 12, 2, 14, 13, 15, 6],
    players: [{ score: 0 }, { score: 0 }],
    highlights: {},
  };
  assert.equal(events[eventAt(s, 3)][0], "Pin Pop");
  assert.equal(events[eventAt(s, 4)][0], "Shortcut Sprint");
  const finish = (score) =>
    matchAction(s, { type: "finish", turn: 5, scores: [score, 0] });
  assert.equal(finish(501), false);
  assert.equal(finish(125), true);
  assert.equal(s.players[0].score, 3);
});

test("both cup orders open with stars, include the selected roster and end in a championship", () => {
  for (const encore of [true, false])
    for (let i = 0; i < 100; i++) {
      const s = { rush: true, phase: "lobby", turn: 1, players: [{}, {}] };
      assert(matchAction(s, { type: "start", turn: 1, encore }, () => true));
      assert.equal(s.order[0], 1);
      assert.equal(new Set(s.order).size, 10);
      assert.equal(s.order.length, 10);
      assert.equal(s.order.filter(racing).length, encore ? 1 : 0);
      assert([3, 4, 6].includes(s.order.at(-1)));
      for (const id of encore
        ? [2, 10, 11, 12, 13, 14, 15, 16]
        : [3, 4, 5, 6, 7, 9, 10, 11, 12])
        assert(s.order.includes(id));
      assert(
        !s.order.some(
          (x, j) =>
            [11, 12, 13].includes(x) && [11, 12, 13].includes(s.order[j + 1]),
        ),
      );
    }
});

test("a balloon banks on a pause, bursts on overinflation and resets next heat", () => {
  const w = place(11, 0, 0);
  advance(w, tap);
  w.limit = 6;
  for (let i = 0; i < 4; i++) advance(w, tap);
  for (let i = 0; i < 100; i++) advance(w);
  const p = w.bodies[0];
  assert.equal(p.points, 8);
  assert.equal(p.flag, -2);
  w.time = 5;
  advance(w, tap);
  w.limit = 6;
  for (let i = 0; i < 5; i++) advance(w, tap);
  assert.equal(p.flag, -1);
  assert.equal(p.points, 8);
});

test("Quick Draw latches early taps and accepts one reaction per heat", () => {
  const w = place(12, 0, 0);
  advance(w, tap);
  w.time = w.signal + 0.25;
  advance(w, () => ({ ...idle(), pressed: true }));
  const score = w.bodies[1].points;
  assert(score > 0);
  advance(w, () => ({ ...idle(), pressed: true }));
  assert.deepEqual(
    w.bodies.map((p) => p.points),
    [0, score],
  );
});

test("package weight, drops on dash contact and oversized delivery", () => {
  const w = place(5, 0, 0);
  advance(w);
  assert.equal(w.bodies[0].flag, 9);
  Object.assign(w.bodies[1], { x: 49, y: 0, cool: 1.5 });
  advance(w);
  assert.equal(w.bodies[0].flag, 0);
  assert.equal(w.bodies[0].feat, 1);
  const v = place(5, 0, 0);
  advance(v);
  v.bodies[0].x = 180;
  advance(v);
  assert.equal(v.bodies[0].points, 3);
});

test("memory early lock survives movement off the pad", () => {
  const w = place(7, 167, 0, 2.5);
  w.field[0] = 0;
  advance(w, tap);
  w.bodies[0].x = 0;
  w.time = 4.998;
  advance(w);
  assert.equal(w.bodies[0].points, 2);
});

test("tower trims missed edges, sprint advances and a fuse blast costs its holder", () => {
  const w = place(13, 0, 0, 0.15);
  advance(w, tap);
  assert(w.bodies[0].width < 48 && w.bodies[0].points === 1);
  const race = rush(2, 16);
  race.time = 0;
  advance(race, tap);
  assert(race.bodies[0].x > race.bodies[1].x);
  const fuse = place(15, 130, 0, 3);
  fuse.holder = 0;
  fuse.blast = 3;
  advance(fuse);
  assert.equal(fuse.holder, 1);
  assert.equal(fuse.bodies[0].points, 7);
});

test("podium awards use actual leaders, including tied totals and finale position changes", () => {
  const s = {
    rush: true,
    phase: "playing",
    round: 10,
    order: Array(10).fill(6),
    turn: 2,
    players: [{ score: 4 }, { score: 3 }],
  };
  assert(
    matchAction(s, {
      type: "finish",
      turn: 2,
      scores: [2, 5],
      feats: [2, 4],
      hits: [3, 3],
    }),
  );
  assert.deepEqual(
    s.recap.medals.map((a) => a.seats),
    [[1], [0, 1], [1]],
  );
});

test("guests see one-second paint protection even after reconnecting", () => {
  const host = place(3, 0, 0),
    guest = rush(2, 3);
  advance(host);
  readRush(guest, rushFrame(host));
  assert.deepEqual(paintMask(guest).owner, paintMask(host).owner);
  assert.equal(paintMask(guest).wet[130 * 261 + 130], 24);
});

test("a wider dash paints more area and staying still cannot farm coverage", () => {
  const slow = place(3, 0, 0),
    dash = place(3, 0, 0);
  advance(slow);
  advance(dash, () => ({ ...idle(), pressed: true }));
  const score = slow.bodies[0].points;
  assert(dash.bodies[0].points > score);
  for (let i = 0; i < 240; i++) advance(slow);
  assert.equal(slow.bodies[0].points, score);
  assert.equal(coverage(123), "12.3%");
});

test("full and incremental strokes restore eight brushes within the relay budget", () => {
  const w = rush(8, 3),
    guest = rush(8, 3);
  const room = {
    rush: true,
    phonesOnly: true,
    phase: "playing",
    turn: 7,
    round: 10,
    order: Array(10).fill(3),
    host: "A",
    players: w.bodies.map((p) => ({
      token: p.id ? "B" + p.id : "A",
      score: 0,
    })),
  };
  const packet = (arena) => ({ type: "arena", turn: 7, arena });
  w.time = 0;
  let last = -1;
  for (let i = 0; i < 2400; i++) {
    advance(w, (id) => ({
      x: Math.sin(i / 50 + id),
      y: Math.cos(i / 80 - id),
      pressed: i % 240 === 0,
    }));
    if (i % 6) continue;
    const frame = rushFrame(w, last);
    last = w.time;
    assert(route(room, 0, packet(frame))?.broadcast);
    if (i % 60 === 0) continue;
    readRush(guest, frame);
    if (i % 120 === 54)
      assert.deepEqual(paintMask(guest).owner, paintMask(w).owner);
  }
  const full = rushFrame(w);
  assert(JSON.stringify(packet(full)).length < 16384);
  assert(route(room, 0, packet(full)));
  assert(!route(room, 1, packet(full)));
  for (const bad of ["!", "A", full.at(-1) + "AAA".repeat(8), 0])
    assert(!route(room, 0, packet([...full.slice(0, -1), bad])));
  const rejoin = rush(8, 3);
  readRush(rejoin, full);
  const saved = JSON.parse(JSON.stringify(w));
  for (const restored of [rejoin, saved]) {
    assert.deepEqual(paintMask(restored).owner, paintMask(w).owner);
    assert.deepEqual(paintMask(restored).wet, paintMask(w).wet);
  }
  const finish = (score) =>
    matchAction(room, {
      type: "finish",
      turn: 7,
      scores: [score, 200, 0, 0, 0, 0, 0, 0],
    });
  assert(!finish(1001));
  assert(finish(650));
  assert.deepEqual(room.recap.winners, [0]);
});

test("a ghost returns, a rainbow scores three and the giant star can only be claimed once", () => {
  const laser = place(4, 0, 0);
  laser.bodies[0].points = 1;
  advance(laser);
  assert.equal(laser.bodies[0].points, 0);
  laser.time = 2.1;
  advance(laser);
  assert.equal(laser.bodies[0].points, 1);
  const stars = place(1, 260 * Math.cos((5 * Math.PI) / 6), 130, 4.1);
  advance(stars);
  assert.equal(stars.bodies[0].points, 3);
  Object.assign(stars.bodies[0], { x: 0, y: 0 });
  stars.time = 15;
  advance(stars);
  advance(stars);
  assert.equal(stars.bodies[0].points, 8);
});

test("square corners are playable, polygon banks rebound and hedges block dashes", () => {
  const corner = { x: 210, y: 210, vx: 0, vy: 0 };
  constrain(corner, level(2, 4));
  assert.deepEqual([corner.x, corner.y], [210, 210]);
  constrain(corner, level(4, 4));
  assert(corner.x < 170 && corner.y < 170);
  const p = { x: 144, y: 142, vx: 0, vy: 540 };
  constrain(p, level(6, 4));
  assert.equal(p.y, 139);
  assert(p.vy < 0);
  const w = place(6, 198, 0);
  w.bodies[0].vx = 85;
  advance(w);
  assert(w.bodies[0].vx >= 439);
  advance(w);
  assert(w.bodies[0].vx < 439);
});

test("TV frames the whole floor, phones follow independently without changing state", () => {
  for (const id of [1, 2, 3, 4, 5, 6, 7, 9, 10, 14, 15]) {
    const w = rush(8, id);
    w.time = 4;
    Object.assign(w.bodies[0], { x: 196, y: 45 });
    Object.assign(w.bodies[1], { x: -196, y: -45 });
    const before = rushFrame(w);
    const [tv, a, b] = [-1, 0, 1].map((me) => createView(w, me));
    for (const v of [tv, a, b]) v.update();
    assert.equal(tv.x, 0);
    for (const [x, y] of tv.map?.outline ?? []) {
      const [u, v] = tv.screen(x, y * tv.tilt);
      assert(Math.abs(u) <= 292 && Math.abs(v) <= 237);
    }
    if ([1, 5, 6, 10, 15].includes(id)) {
      assert(a.x > b.x && a.zoom > tv.zoom);
      assert(Math.abs(a.screen(196, 45 * a.tilt)[0]) <= 213);
    } else assert.equal(a.x, b.x);
    assert.deepEqual(rushFrame(w), before);
  }
});
test("paint is scored in rectangular corners and clipped beyond the canvas", () => {
  const w = place(3, 230, 182);
  advance(w);
  const mask = paintMask(w);
  assert.equal(mask.owner[(130 + 91) * 261 + 245], 1);
  assert.equal(mask.owner[(130 + 107) * 261 + 245], 0);
});

test("every player count starts clear of walls", () => {
  for (let n = 2; n <= 8; n++) {
    for (const round of Object.keys(events).map(Number)) {
      const w = rush(n, round);
      const map = level(round, n);
      if (!map) continue;
      for (const p of w.bodies)
        assert(inside(w, p), "start " + round + " with " + n);
    }
  }
});

test("Shortcut Sprint banks on bends and descends through the forest", () => {
  assert(Math.abs(road(12).bank) > 0.01);
  for (let i = 0; i < 100; i++) assert(road(i).h > road(i + 1).h);
});

test("all grids start level and steering with boosts can finish Shortcut Sprint in time", () => {
  for (let n = 2; n <= 8; n++) {
    const w = rush(n, 16);
    w.time = 0;
    assert(w.bodies.every((p) => p.x === 0));
    assert.equal(new Set(w.bodies.map((p) => p.y)).size, n);
    while (w.winner === null) {
      advance(w, (i) => ({
        x: road(w.bodies[i].x).turn * 0.38,
        pressed: true,
      }));
      assert(w.bodies.every((p) => inside(w, p)));
    }
    assert(w.bodies.some((p) => p.points === 120));
    const guest = rush(n, 16);
    readRush(guest, rushFrame(w));
    assert.deepEqual(rushFrame(guest), rushFrame(w));
  }
});

test("a held turn charges a drift, releasing boosts, logs slow and pads accelerate", () => {
  const w = rush(2, 16);
  w.time = 0;
  const p = w.bodies[0];
  Object.assign(p, { x: 10, y: 8 });
  w.bodies[1].alive = false;
  for (let j = 0; j < 45; j++) advance(w, () => ({ x: -0.8, pressed: false }));
  assert.equal(p.flag, 1);
  advance(w);
  assert.equal(p.flag, 2);
  const sprint = rush(2, 16);
  sprint.time = 0;
  const q = sprint.bodies[0];
  sprint.bodies[1].alive = false;
  for (const [key, flag] of [
    ["pads", 2],
    ["logs", -1],
  ]) {
    const [x, y] = course[key][0];
    Object.assign(q, { x: x - 0.01, y });
    advance(sprint);
    advance(sprint);
    assert.equal(q.flag, flag);
    assert(flag === 2 ? q.vx > 7 : q.vx < 2);
  }
});

test("photo finishes sort by line crossing and true ties share a place", () => {
  for (const tie of [false, true]) {
    const w = rush(3, 16);
    w.time = 17;
    const [a, b, c] = w.bodies;
    Object.assign(a, { x: 99.97, y: -16 });
    Object.assign(b, { x: tie ? 99.97 : 99.99, y: 16 });
    c.alive = false;
    advance(w);
    assert.equal(b.points, 120);
    assert.equal(a.points, tie ? 120 : 119);
    assert.equal(raceRank(w, a), tie ? 1 : 2);
    assert.equal(c.x, 0);
    const time = a.finish;
    advance(w);
    assert.equal(a.finish, time);
  }
});

test("side-by-side karts bump and a disconnected kart stops moving", () => {
  const w = rush(2, 16);
  w.time = 0;
  const [a, b] = w.bodies;
  Object.assign(a, { y: -3, vy: 40 });
  Object.assign(b, { y: 3, vy: -40 });
  advance(w);
  assert(a.vy < 0 && b.vy > 0);
  assert(b.y - a.y >= 8.49);
  syncRushPlayers(w, [{ online: true }, { online: false }]);
  const before = b.x;
  advance(w);
  assert.equal(b.x, before);
});
