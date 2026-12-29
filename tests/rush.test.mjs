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
  for (const [round, x] of [
    [2, 135],
    [9, 206],
  ]) {
    const w = place(round, x, 0, 0.198);
    w.bodies[1].y = -80;
    advance(w);
    assert.equal(w.bodies[0].points, 1);
    assert.equal(w.bodies[1].points, 0);
  }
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
  const memory = place(7, 167, 0, 3.998);
  memory.seed = 0;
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
    [1, 1],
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
