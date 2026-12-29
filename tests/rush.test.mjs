import test from "node:test";
import assert from "node:assert/strict";
import { matchAction, route } from "../arcade.mjs";
import {
  events,
  rush,
  tickRush,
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
