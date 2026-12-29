import { arena, step, snapshot, restore } from "./arena.js";

// Each event uses the same stick, dash and banked walls. The host alone
// scores contacts. Clients derive moving scenery from the simulation clock.
export const events = [
  ["Star Scramble", "Grab gold stars before your rivals."],
  ["Limelight", "Stay in the moving spotlight."],
  ["Ink Rink", "Own the most tiles at the buzzer."],
  ["Laser Sweep", "Dodge the spinning beam. Each hit costs a heart."],
  ["Air Mail", "Pick up at the blue pad. Deliver to gold."],
  ["Crown Chase", "Grab the crown. Bump its owner to steal it."],
  ["Flash Floor", "Remember the lit pad. Be there at zero."],
  ["Loop Rally", "Hit the numbered gates in order."],
  ["High Tide", "Stay inside the moving gold band."],
  ["Pin Pop", "Dash through moving pins to pop them."],
];
const duration = 20;
const tau = Math.PI * 2;
const polar = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
const range = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const pads = Array.from({ length: 6 }, (_, i) => polar((i * tau) / 6, 167));
const tiles = [];
for (let x = -4; x <= 4; x++)
  for (let y = -4; y <= 4; y++)
    if (Math.hypot(x, y) <= 4.5) tiles.push({ x: x * 52, y: y * 52 });
const spots = Array.from({ length: 12 }, (_, i) =>
  polar((i * tau) / 12, i % 2 ? 204 : 103),
);
const pins = (t) =>
  spots.map((_, i) =>
    polar((i * tau) / 12 + (i % 2 ? 0.45 : -0.65) * t, i % 2 ? 204 : 103),
  );
const spotlight = (t) => polar(t * 0.85, 135 * Math.cos(t * 0.52));
const beam = (t) => t * (0.9 + t * 0.023);
const tide = (t) => 130 + 76 * Math.cos(t * 1.45);
const activePad = (w, t) =>
  (w.seed + Math.floor(t / 4) * 5 + Math.floor(t / 8) * 3) % 6;
const slots = tiles.length;
export const rushLength = (n) => 2 + 9 * n + 3 + slots;
export function rush(n, round) {
  const w = arena(n, round);
  Object.assign(w, {
    round,
    time: -5,
    seed: Math.floor(Math.random() * 6),
    holder: -1,
    lock: 0,
    field: Array(slots).fill(-1),
  });
  for (const p of w.bodies) {
    if (round === 5 || round === 8) {
      // Line up on an arc around the first objective, facing it.
      const target = pads[round === 5 ? 3 : 0];
      const angle = (round === 5 ? 0 : Math.PI) + (p.id / (n - 1) - 0.5) * 2.1;
      const offset = polar(angle, 195);
      p.x = target.x + offset.x;
      p.y = target.y + offset.y;
      p.face = angle + Math.PI;
    } else if (round === 4) {
      // Two arcs clear of the initial beam, with time to start steering.
      const side = p.id % 2;
      const count = Math.ceil((n - side) / 2);
      const angle =
        Math.PI * (side + 0.5) +
        (Math.floor(p.id / 2) - (count - 1) / 2) * 0.42;
      Object.assign(p, polar(angle, 145), { face: angle + Math.PI });
    }
    p.points = round === 4 ? 12 : 0;
    p.flag = 0;
  }
  return w;
}
// The host applies room presence changes even between round transitions.
// The existing alive bit carries visibility to every guest.
export function syncRushPlayers(w, players) {
  for (const p of w.bodies) {
    p.alive = players[p.id].online;
    if (!p.alive) {
      p.vx = p.vy = 0;
      if (w.holder === p.id) {
        w.holder = -1;
        w.lock = 0;
      }
    }
  }
}

export function rushFrame(w) {
  return [
    ...snapshot(w),
    w.seed,
    w.holder,
    w.lock,
    ...w.bodies.flatMap((p) => [p.points, p.flag]),
    ...w.field,
  ];
}
export function readRush(w, frame) {
  restore(w, frame);
  let i = 2 + w.bodies.length * 7;
  w.seed = frame[i++];
  w.holder = frame[i++];
  w.lock = frame[i++];
  for (const p of w.bodies) {
    p.points = frame[i++];
    p.flag = frame[i++];
  }
  w.field = frame.slice(i);
}
function paintTiles(w) {
  const claims = new Map();
  for (const p of w.bodies) {
    if (!p.alive) continue;
    const i = tiles.findIndex(
      (q) => Math.abs(q.x - p.x) < 26 && Math.abs(q.y - p.y) < 26,
    );
    if (i >= 0) claims.set(i, claims.has(i) ? null : p);
  }
  // Contested tiles keep their previous owner, including unclaimed tiles.
  for (const [i, p] of claims) {
    const old = w.field[i];
    if (!p || old === p.id) continue;
    if (old >= 0) w.bodies[old].points--;
    w.field[i] = p.id;
    p.points++;
  }
}

export function tickRush(w, inputs, dt, fx) {
  step(w, inputs, dt, fx);
  const t = w.time;
  if (t < 0) return;
  const tick = Math.floor(t * 5) !== Math.floor((t - dt) * 5);
  if (w.round === 3) paintTiles(w);
  for (const p of w.bodies) {
    if (!p.alive) continue;
    const d = Math.hypot(p.x, p.y);
    switch (w.round) {
      case 1:
      case 10:
        if (w.round === 10 && p.cool < 1.26) break;
        (w.round === 10 ? pins(t) : spots).forEach((q, i) => {
          if (w.field[i] <= t && range(p, q) < 38) {
            w.field[i] = t + 2.4;
            p.points++;
            fx("prize", p);
          }
        });
        break;
      case 2:
        if (tick && range(p, spotlight(t)) < 74) p.points++;
        break;
      case 4:
        if (
          t > p.flag &&
          Math.abs(p.x * Math.sin(beam(t)) - p.y * Math.cos(beam(t))) < 29
        ) {
          p.flag = t + 0.9;
          p.points = Math.max(0, p.points - 1);
          fx("laser", p);
        }
        break;
      case 5:
        if (range(p, pads[p.flag ? 0 : 3]) < 50) {
          if (p.flag) p.points++;
          p.flag = 1 - p.flag;
          fx("prize", p);
        }
        break;
      case 6:
        if (
          t >= w.lock &&
          w.holder !== p.id &&
          range(p, w.bodies[w.holder] ?? { x: 0, y: 0 }) < 51
        ) {
          w.holder = p.id;
          w.lock = t + 1;
          fx("prize", p);
        }
        break;
      case 7:
        if (
          t >= 4 &&
          Math.floor(t / 4) > Math.floor((t - dt) / 4) &&
          range(p, pads[activePad(w, t - dt)]) < 65
        ) {
          p.points++;
          fx("prize", p);
        }
        break;
      case 8:
        if (range(p, pads[p.points % 6]) < 46) {
          p.points++;
          fx("prize", p);
        }
        break;
      case 9:
        if (tick && Math.abs(d - tide(t)) < 40) p.points++;
    }
  }
  // Settle all transfers before awarding the single possession point.
  if (w.round === 6 && tick && w.holder >= 0) w.bodies[w.holder].points++;
  if (t >= duration) w.winner = -1; // The room ranks the submitted event totals.
}

export function drawRush(w, c, disk, text, colors) {
  const t = Math.max(0, w.time),
    gold = "#ffdf42",
    ink = "#100e33";
  const label = (str, q, size = 34, color = gold) =>
    text(str, q.x, q.y, size, color, 120, "Bangers, Impact, sans-serif");
  const zone = (q, r, color) => disk(q.x, q.y, r, color + "50", color, 5);
  switch (w.round) {
    case 1:
    case 10:
      (w.round === 10 ? pins(t) : spots).forEach((q, i) => {
        if (w.field[i] > t) return;
        if (w.round === 1) label("★", q, 42);
        else {
          disk(q.x, q.y, 17, "#ff496a", ink, 4);
          c.fillStyle = "white";
          c.fillRect(q.x - 15, q.y - 4, 30, 8);
        }
      });
      break;
    case 2:
      zone(spotlight(t), 74, gold);
      break;
    case 3:
      tiles.forEach((q, i) => {
        c.fillStyle = colors[w.field[i]] ?? "#ffffff24";
        c.fillRect(q.x - 24, q.y - 24, 48, 48);
      });
      break;
    case 4:
      c.save();
      c.rotate(beam(t));
      c.fillStyle = "#ff356f";
      c.fillRect(-260, -9, 520, 18);
      c.fillStyle = "white";
      c.fillRect(-260, -3, 520, 6);
      c.restore();
      break;
    case 5:
      zone(pads[3], 50, "#4bdcff");
      label("GET", pads[3], 30, "white");
      zone(pads[0], 50, gold);
      label("DROP", pads[0], 30);
      break;
    case 6:
      if (w.holder < 0) label("♛", { x: 0, y: 0 }, 58);
      break;
    case 7:
      pads.forEach((q, i) =>
        zone(q, 65, t % 4 < 1.25 && i === activePad(w, t) ? gold : "#b3abff"),
      );
      label(Math.ceil(4 - (t % 4)), { x: 0, y: 0 }, 60);
      break;
    case 8:
      pads.forEach((q, i) => {
        zone(q, 46, "#92ffca");
        label(i + 1, q);
      });
      break;
    case 9:
      disk(0, 0, tide(t), null, "#ffdf4280", 80);
      for (const r of [-40, 40]) disk(0, 0, tide(t) + r, null, gold, 4);
  }
  text(events[w.round - 1][0], 0, -290, 35, "white");
  text(
    t ? Math.max(0, Math.ceil(duration - t)) + "s" : "Ready?",
    0,
    292,
    32,
    gold,
  );
}
