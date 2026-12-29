import { arena, step, snapshot, restore } from "./arena.js";

// Each event uses the same stick, dash and banked walls. The host alone
// scores contacts. Clients derive moving scenery from the simulation clock.
export const events = [
  ["Star Scramble", "Grab gold stars before your rivals."],
  ["Limelight", "Keep your center in the spotlight."],
  ["Ink Rink", "Own the most tiles at the buzzer."],
  ["Laser Sweep", "Avoid the beam and hot core. Keep your hearts!"],
  ["Air Mail", "GET then DROP. Faster deliveries break ties."],
  ["Crown Chase", "Grab the crown. Bump its owner to steal it."],
  ["Flash Floor", "Watch the flashes. Visit pads in order at each beep."],
  ["Loop Rally", "Race through gates 1–6 in order. Repeat!"],
  ["High Tide", "Tap Jump as each wave reaches you."],
  ["Pin Pop", "Dash into pins. A miss costs a point."],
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
const spotlight = (t) => polar(t * 0.85, 135 * Math.sin(t * 0.52));
const beam = (t) =>
  t < 2 ? t * t * 0.25 : 1 + (t - 2) * (1 + (t - 2) * 0.022);
// Eight crests advance from the rim to the center. The flag records the
// last resolved wave so crossing back over a crest cannot score twice.
const wave = (t) => 290 - (t % 2.5) * 130;
export const jumping = (p) => p.cool > 1;
export function memory(t) {
  const second = t >= 8,
    size = second ? 3 : 2;
  const elapsed = t - (second ? 8 : 0);
  const watch = elapsed < size;
  const index = watch ? Math.floor(elapsed) : Math.floor((elapsed - size) / 3);
  return {
    watch,
    size,
    index,
    slot: index + (second ? 2 : 0),
    left: watch ? 1 - (elapsed % 1) : 3 - ((elapsed - size) % 3),
  };
}
function chooseHolder(w, fx) {
  if (w.time < w.lock) return;
  const target = w.bodies[w.holder] ?? { x: 0, y: 0 };
  let best = 51,
    tied = [];
  for (const p of w.bodies) {
    if (!p.alive || p.id === w.holder) continue;
    const d = range(p, target);
    if (d < best) {
      best = d;
      tied = [p];
    } else if (d === best && d < 51) tied.push(p);
  }
  if (!tied.length) return;
  const p = tied[Math.floor(Math.random() * tied.length)];
  w.holder = p.id;
  w.lock = w.time + 1;
  fx("prize", p);
}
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
  if (round === 7) {
    w.field[0] = w.seed;
    for (let i = 1; i < 5; i++)
      w.field[i] = (w.field[i - 1] + 1 + Math.floor(Math.random() * 5)) % 6;
  }
  // Shuffle physical starting slots independently of player identities.
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [w.bodies[i], w.bodies[j]] = [w.bodies[j], w.bodies[i]];
  }
  for (const [seat, p] of w.bodies.entries()) {
    const slot = p.id;
    p.id = seat;
    if (round === 5 || round === 8) {
      // Line up on an arc around the first objective, facing it.
      const target = pads[round === 5 ? 3 : 0];
      const angle = (round === 5 ? 0 : Math.PI) + (slot / (n - 1) - 0.5) * 2.1;
      const offset = polar(angle, 195);
      p.x = target.x + offset.x;
      p.y = target.y + offset.y;
      p.face = angle + Math.PI;
    } else if (round === 4) {
      // Two arcs clear of the initial beam, with time to start steering.
      const side = slot % 2;
      const count = Math.ceil((n - side) / 2);
      const angle =
        Math.PI * (side + 0.5) +
        (Math.floor(slot / 2) - (count - 1) / 2) * 0.42;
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
  if (w.round === 7 && w.time >= 0 && memory(w.time).watch) {
    w.time += dt;
    for (const p of w.bodies) {
      inputs(p.id);
      p.vx = p.vy = 0;
      p.cool = Math.max(0, p.cool - dt);
    }
    return;
  }
  step(w, inputs, dt, fx);
  const t = w.time;
  if (t < 0) return;
  const tick = Math.floor(t * 5) !== Math.floor((t - dt) * 5);
  if (w.round === 3) paintTiles(w);
  if (w.round === 6) chooseHolder(w, fx);
  const recall = w.round === 7 && t >= dt ? memory(t - dt) : null;
  const buzzer = recall && !recall.watch && memory(t).slot !== recall.slot;
  if (buzzer) fx("beep");
  for (const p of w.bodies) {
    if (!p.alive && w.round !== 4) continue;
    const d = Math.hypot(p.x, p.y);
    switch (w.round) {
      case 1:
      case 10:
        if (w.round === 10) {
          if (p.cool === 1.6) p.flag = 1;
          if (p.cool < 1.26) {
            if (p.flag) {
              p.points = Math.max(0, p.points - 1);
              p.flag = 0;
              fx("miss", p);
            }
            break;
          }
        }
        (w.round === 10 ? pins(t) : spots).forEach((q, i) => {
          if (w.field[i] <= t && range(p, q) < 38) {
            w.field[i] = t + 2.4;
            p.flag = 0;
            p.points++;
            fx("prize", p);
          }
        });
        break;
      case 2:
        p.flag = +(range(p, spotlight(t)) < 74);
        if (tick && p.flag) {
          p.points++;
          fx("tick", p);
        }
        break;
      case 4:
        if (
          t > p.flag &&
          (d < 75 ||
            Math.abs(p.x * Math.sin(beam(t)) - p.y * Math.cos(beam(t))) < 29)
        ) {
          p.flag = t + 0.9;
          p.points = Math.max(0, p.points - 1);
          if (p.alive) fx("laser", p);
        }
        break;
      case 5:
        if (range(p, pads[p.flag ? 0 : 3]) < 50) {
          if (p.flag) {
            p.points++;
            p.delivered = Math.round(t * 1000);
          }
          p.flag = 1 - p.flag;
          fx("prize", p);
        }
        break;
      case 7:
        if (buzzer && range(p, pads[w.field[recall.slot]]) < 65) {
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
        const number = Math.floor(t / 2.5) + 1;
        if (p.flag < number && d >= wave(t)) {
          p.flag = number;
          if (jumping(p)) {
            p.points++;
            fx("prize", p);
          } else fx("miss", p);
        }
    }
  }
  // Settle all transfers before awarding the single possession point.
  if (w.round === 6 && tick && w.holder >= 0) w.bodies[w.holder].points++;
  if (t >= duration) w.winner = -1; // The room ranks the submitted event totals.
}

export function drawRush(w, c, disk, text, colors, me) {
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
        if (w.field[i] >= 0) label(w.field[i] + 1, q, 19, "white");
      });
      break;
    case 4:
      c.save();
      disk(0, 0, 75, "#ff356f85", "#fff", 3);
      c.rotate(beam(t));
      c.fillStyle = "#ff356f";
      c.fillRect(-260, -9, 520, 18);
      c.fillStyle = "white";
      c.fillRect(-260, -3, 520, 6);
      c.restore();
      break;
    case 5:
      zone(pads[3], 50, "#ffffff");
      label("GET", pads[3], 30, "white");
      zone(pads[0], 50, gold);
      label("DROP", pads[0], 30);
      break;
    case 6:
      if (w.holder < 0) label("♛", { x: 0, y: 0 }, 58);
      break;
    case 7: {
      const m = memory(Math.min(19.999, t));
      pads.forEach((q, i) => {
        const lit =
          w.time >= 0 && m.watch && m.left > 0.15 && i === w.field[m.slot];
        zone(q, 65, lit ? gold : "#b3abff");
        label(i + 1, q, 32, lit ? gold : "white");
      });
      if (w.time >= 0) {
        label(
          (m.watch ? "Watch " : "Go ") + (m.index + 1) + "/" + m.size,
          { x: 0, y: -24 },
          27,
        );
        if (!m.watch) label(Math.ceil(m.left), { x: 0, y: 22 }, 50, "white");
      }
      break;
    }
    case 8:
      pads.forEach((q, i) => {
        const next = w.bodies[me]?.points % 6 === i;
        zone(q, 46, next ? gold : "#92ffca");
        if (next) disk(q.x, q.y, 54, null, "white", 4);
        label(i + 1, q, 34, next ? gold : "white");
      });
      break;
    case 9: {
      const r = wave(t);
      if (r > 0) {
        disk(0, 0, r, null, "#16bbff99", 26);
        disk(0, 0, r, null, "white", 5);
      }
      break;
    }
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
