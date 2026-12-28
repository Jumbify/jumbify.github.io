import test from "node:test";
import assert from "node:assert/strict";
import { swell, body, float, tick } from "../assets/party/swell.js";
import { build, names } from "../assets/party/shapes.js";

const highest = (w) => w.h.reduce((top, h) => Math.max(top, Math.abs(h)), 0);
const run = (seconds, each) => {
  for (let i = 0; i < seconds / tick; i++) each(i * tick);
};

test("still water stays still and a splash spreads, bounces and dies down", () => {
  const w = swell(640, 640);
  run(1, () => w.step());
  assert.equal(highest(w), 0);
  w.push(320, 320, 34, -7, 1);
  assert(w.at(320, 320) < -5);
  assert(w.foam.some((f) => f > 0.5));
  run(0.8, () => w.step());
  assert(Math.abs(w.at(320 + 140, 320)) > 0.05, "the ripple travels");
  run(20, () => w.step());
  assert(highest(w) < 0.02, "the pool settles");
});

test("a full pool of swimmers stays calm enough to play on", () => {
  const w = swell(1040, 800);
  const ducks = Array.from({ length: 44 }, (_, i) => body(100 + (i % 8) * 110, 100 + (i >> 3) * 110, 25));
  let top = 0;
  run(45, (t) => {
    ducks.forEach((d, i) => {
      d.face = t * 0.5 + i;
      d.x += Math.cos(d.face) * 74 * tick;
      d.y += Math.sin(d.face) * 74 * tick;
      float(w, d);
    });
    w.step();
    if (t > 5) top = Math.max(top, highest(w));
  });
  assert(top > 0.5 && top < 12, "waves reached " + top);
  for (const d of ducks) assert(Math.abs(d.z) < 8 && Math.abs(d.pitch) < 0.5 && Math.abs(d.roll) < 0.5);
});

test("waves rock what they reach, and it comes back level", () => {
  const w = swell(640, 640), duck = body(320, 320, 25);
  w.push(240, 320, 34, -12);
  let rocked = 0;
  run(2, () => {
    float(w, duck);
    w.step();
    rocked = Math.max(rocked, Math.abs(duck.pitch));
  });
  assert(rocked > 0.01);
  run(20, () => {
    float(w, duck);
    w.step();
  });
  assert(Math.abs(duck.pitch) < 0.005 && Math.abs(duck.z) < 0.1);
});

test("a duck that is placed somewhere new makes no splash", () => {
  const w = swell(640, 640), duck = body(100, 100, 25);
  float(w, duck);
  Object.assign(duck, { x: 500, y: 500 });
  float(w, duck);
  assert.equal(highest(w), 0);
});

test("every shape is a sound mesh of a modest size", () => {
  for (const name of names) {
    const { points, faces } = build(name);
    assert(points.length && faces.length && faces.length / 3 < 32000, name);
    assert(points.every(Number.isFinite), name);
    assert(faces.every((i) => i < points.length / 10), name);
  }
});
