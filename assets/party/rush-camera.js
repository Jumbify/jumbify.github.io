import { level, gates, trace } from "./levels.js";
import { spots, pins, truck } from "./rush.js";

// Framing is device-local. Never put the camera into the host checkpoint.
// [vertical foreshortening, close zoom, velocity look-ahead in seconds]
const shots = {
  1: [0.83, 1.36, 0.18],
  2: [0.9],
  3: [0.93],
  4: [0.86],
  5: [0.8, 1.28, 0.21],
  6: [0.77, 1.44, 0.13],
  7: [0.91],
  8: [0.84, 1.52, 0.33],
  9: [0.84],
  10: [0.87, 1.17, 0.18],
  11: [0.76],
  12: [0.81],
  13: [0.86],
  14: [0.82],
  15: [0.79, 1.29, 0.12],
  16: [0.94],
};
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
export function createView(w, me, reduced = false, flat = false) {
  const [pitch, close, lead] = shots[w.round] ?? [1];
  const tilt = flat ? 1 : pitch,
    map = level(w.round, w.bodies.length);
  const fit = map
    ? Math.min(291 / map.width, 236 / (map.depth * tilt), 1.1)
    : 1;
  let last;
  const view = {
    tilt,
    map,
    x: 0,
    y: 0,
    zoom: fit,
    tracking: false,
    screen(x, y) {
      return [(x - view.x) * view.zoom, (y - view.y) * view.zoom];
    },
    update() {
      const p = w.bodies[me],
        t = w.time;
      view.tracking = !!(p?.alive && close && t >= -1);
      let x = 0,
        y = 0,
        zoom = fit;
      if (view.tracking) {
        const near = w.bodies.filter(
          (q) => q !== p && q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 148,
        ).length;
        zoom = close - (reduced ? 0 : Math.min(3, near) * 0.065);
        const ahead = reduced ? 0 : lead;
        x = clamp(
          p.x + clamp(p.vx * ahead, 86),
          Math.max(0, map.width - 252 / zoom),
        );
        y = clamp(
          (p.y + clamp(p.vy * ahead, 68)) * tilt,
          Math.max(0, map.depth * tilt - 197 / zoom),
        );
      }
      const dt = t - last;
      const blend =
        reduced || !(dt >= 0 && dt < 0.4) ? 1 : 1 - Math.exp(-dt * 9);
      view.zoom += (zoom - view.zoom) * blend;
      view.x += (x - view.x) * blend;
      view.y += (y - view.y) * blend;
      last = t;
      if (view.tracking) {
        view.x = p.x - clamp(p.x - view.x, 212 / view.zoom);
        view.y = p.y * tilt - clamp(p.y * tilt - view.y, 162 / view.zoom);
      }
    },
  };
  return view;
}
function objective(w, p) {
  const nearest = (items) =>
    items.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
    )[0];
  const t = Math.max(0, w.time);
  switch (w.round) {
    case 1:
      if (t >= 13 && w.field[12] < 0) return { x: 0, y: 0 };
    // Fall through to the closest live collectible.
    case 10:
      return nearest(
        (w.round === 1 ? spots : pins(t)).filter((_, i) => w.field[i] <= t),
      );
    case 5:
      if (p.flag) return truck(t);
      return nearest(
        Array.from({ length: 9 }, (_, i) => ({
          x: w.field[i * 3],
          y: w.field[i * 3 + 1],
          ready: w.field[i * 3 + 2],
        })).filter((q) => q.ready <= t),
      );
    case 8:
      return gates[p.points % 6];
    case 6:
    case 15:
      return w.bodies[w.holder] ?? { x: 0, y: 0 };
  }
}
export function guide(c, view, w, me, colors) {
  if (!view.tracking) return;
  const { map, tilt } = view,
    p = w.bodies[me],
    goal = objective(w, p);
  c.save();
  function arrow(q, color, size) {
    const [x, y] = view.screen(q.x, q.y * tilt);
    const k = Math.max(Math.abs(x) / 279, Math.abs(y) / 216);
    if (k <= 1) return;
    c.save();
    c.translate(x / k, y / k);
    c.rotate(Math.atan2(y, x));
    c.fillStyle = color;
    c.strokeStyle = "#19223f";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(size, 0);
    c.lineTo(-size, size * 0.8);
    c.lineTo(-size * 0.55, 0);
    c.lineTo(-size, -size * 0.8);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  }
  for (const q of w.bodies)
    if (q.alive && q !== p && q !== goal) arrow(q, colors[q.id], 9);
  if (goal && goal !== p) arrow(goal, "#ffdf35", 16);
  c.translate(46, -280);
  c.scale(0.108, 0.091);
  trace(c, map);
  c.fillStyle = "#18223edb";
  c.fill();
  c.strokeStyle = "white";
  c.lineWidth = 9;
  c.stroke();
  c.fillStyle = "#8789ac";
  for (const [x, y, a, b] of map.walls) c.fillRect(x - a, y - b, 2 * a, 2 * b);
  function dot(q, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(q.x, q.y, r, 0, 2 * Math.PI);
    c.fill();
  }
  for (const q of w.bodies) if (q.alive) dot(q, 22, colors[q.id]);
  if (goal) dot(goal, 34, "#ffdf35");
  dot(p, 44, "white");
  dot(p, 28, colors[me]);
  c.restore();
}
