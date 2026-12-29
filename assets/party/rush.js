import { arena, step, snapshot, restore } from "./arena.js";

// Each event uses the same stick, dash and banked walls. The host alone
// scores contacts. Clients derive moving scenery from the simulation clock.
import { boardStep, drawBoard, soloBoard } from "./festival.js";
export const events = [
  ["Star Scramble", "Grab gold stars. Rainbow +3, giant +5!"],
  ["Spotlight Showdown", "Stay in the light. Gold pays double!"],
  ["Ink Rink", "Paint tiles. Dash wider. Fresh paint locks for 1s."],
  ["Laser Sweep", "Dodge the beam and core. Watch for reversals!"],
  ["Package Panic", "Bring boxes to the truck. Dash to steal. Big boxes ×3!"],
  ["Crown Chase", "Bump to steal. Long reigns slow you down."],
  ["Flash Floor", "Remember symbols. Stand on each at the beep or Lock early."],
  ["Loop Rally", "Race through gates 1–6 in order. Repeat!"],
  ["High Tide", "Jump each wave. Chain three for a bonus!"],
  ["Pin Pop", "Dash through pins. Chain hits for up to ×3!"],
  ["Balloon Business", "Tap to pump. Pause to bank before it pops!"],
  ["Quick Draw", "Tap only on green GO! Early taps lose the heat."],
  ["Tower Trouble", "Tap to stack. Overhangs break off!"],
  ["Slippery Summit", "Stay on the tilting ice. Dodge rolling rocks!"],
  ["Pass the Trouble", "Bump to pass the fuse. Avoid the blast!"],
  ["Shortcut Sprint", "Steer up or down. Dodge red. Gold lane is faster!"],
];
const duration = 20;
const tau = Math.PI * 2;
const polar = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
const range = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const pads = Array.from({ length: 6 }, (_, i) => polar((i * tau) / 6, 167));
export const tiles = [];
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
function lights(t) {
  const r = 82 - t * 1.8,
    q = spotlight(t);
  return t < 6
    ? [{ ...q, r, value: 1 }]
    : [
        { ...q, r, value: 1 },
        {
          ...polar(t * 0.85 + Math.PI, 154),
          r: r * 0.8,
          value: t >= 11 ? 2 : 1,
        },
      ];
}
const beam = (t) => (t < 2 ? t * t * 0.25 : t < 7 ? t - 1 : 6 - (t - 7) * 1.22);
const truck = (t) => polar(t * 0.68, 180);
const rock = (t, i) => ({
  x: ((t * 145 + i * 190) % 600) - 300,
  y: Math.sin(i * 2 + t * 0.75) * 158,
});
const waves = [0, 2.9, 5.4, 7.5, 10.4, 12.5, 15, 17.3];
export function swell(t) {
  const i = waves.findLastIndex((start) => start <= t);
  const phase = (t - waves[i]) / ((waves[i + 1] ?? 20) - waves[i]);
  const r = 290 - phase * 330;
  return {
    i,
    r,
    distance: (p) =>
      i % 3 === 0
        ? Math.hypot(p.x, p.y) - r
        : (i % 3 === 1 ? p.x : p.y) - (r * 2 - 260),
  };
}
const symbols = ["★", "♥", "◆", "☀", "▲", "✿"];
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
  if (w.holder >= 0) p.feat++;
  w.holder = p.id;
  w.lock = w.time + 1;
  fx(w.round === 6 ? "steal" : "prize", p);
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
  if (round === 5)
    for (let i = 0; i < 9; i++) {
      const q =
        i === 8 ? { x: 0, y: 0 } : polar((i * tau) / 8, i % 2 ? 220 : 70);
      w.field.splice(i * 3, 3, q.x, q.y, 0);
    }
  if (round === 15) {
    w.holder = Math.floor(Math.random() * n);
    w.blast = 3 + Math.random() * 2;
  }
  if (round === 3) w.wet = Array(slots).fill(0);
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
    if (round === 8) {
      // Line up on an arc around the first objective, facing it.
      const target = pads[0];
      const angle = Math.PI + (slot / (n - 1) - 0.5) * 2.1;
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
    if (round === 16) p.x = p.y = 0;
    p.points = round === 4 ? 6 : round === 15 ? 10 : 0;
    p.feat = p.hits = 0;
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
      if (w.round === 5 && p.flag) drop(w, p);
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
    // Tile owner occupies the low three bits. Include the protection
    // deadline at the relay rate so rejoining players see wet paint too.
    ...(w.round === 3
      ? w.field.map((owner, i) =>
          owner < 0 ? -1 : owner + 8 * Math.round(w.wet[i] * 25),
        )
      : w.field),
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
  if (w.round === 3)
    w.field = w.field.map((value, i) => {
      w.wet[i] = value < 0 ? 0 : Math.floor(value / 8) / 25;
      return value < 0 ? -1 : value % 8;
    });
}
function paintTiles(w, fx) {
  const claims = new Map();
  for (const p of w.bodies) {
    if (!p.alive) continue;
    const width = p.cool > 1.3 ? 48 : 26;
    tiles.forEach((q, i) => {
      if (Math.abs(q.x - p.x) < width && Math.abs(q.y - p.y) < width)
        claims.set(i, claims.has(i) ? null : p);
    });
  }
  // Contested tiles keep their previous owner, including unclaimed tiles.
  for (const [i, p] of claims) {
    const old = w.field[i];
    if (!p || old === p.id || w.wet[i] > w.time) continue;
    w.wet[i] = w.time + 1;
    if (old >= 0) p.feat++;
    if (!(w.time < p.splash)) {
      p.splash = w.time + 0.15;
      fx("tick", p);
    }
    if (old >= 0) w.bodies[old].points--;
    w.field[i] = p.id;
    p.points++;
  }
}

function drop(w, p) {
  const i = (p.flag - 1) * 3;
  w.field.splice(i, 3, p.x, p.y, w.time + 0.14);
  p.flag = 0;
  p.feat++;
  p.block = w.time + 0.75;
}
function cargo(w, p, fx) {
  if (p.flag && range(p, truck(w.time)) < 50) {
    p.points += p.flag === 9 ? 3 : 1;
    const q = polar(Math.random() * tau, 90 + Math.random() * 117);
    w.field.splice((p.flag - 1) * 3, 3, q.x, q.y, w.time + 1.2);
    p.flag = 0;
    fx("prize", p);
  } else if (!p.flag && !(w.time < p.block)) {
    for (let i = 0; i < 9; i++) {
      const [x, y, ready] = w.field.slice(3 * i, 3 * i + 3);
      if (ready <= w.time && Math.hypot(p.x - x, p.y - y) < 38) {
        p.flag = i + 1;
        w.field[i * 3 + 2] = 99;
        fx("prize", p);
        break;
      }
    }
  }
}
function laser(w, p, fx) {
  const t = w.time;
  if (p.ghost) {
    if (t < p.ghost) return;
    p.ghost = 0;
    p.points = 1;
    p.flag = t + 1;
  }
  const angle = beam(t);
  const across = (a) => Math.abs(p.x * Math.sin(a) - p.y * Math.cos(a)) < 29;
  if (
    t > p.flag &&
    (Math.hypot(p.x, p.y) < 75 ||
      across(angle) ||
      (t >= 14 && across(angle + Math.PI / 2)))
  ) {
    p.flag = t + 1.4;
    p.points--;
    if (!p.points) p.ghost = t + 2;
    if (p.alive) fx("laser", p);
  }
}
function collect(w, p, fx) {
  const t = w.time,
    pin = w.round === 10;
  if (pin) {
    if (p.cool === 1.6) {
      p.dashHits = 0;
      p.flag = 0;
    }
    if (p.cool < 1.26) {
      if (p.dashHits === 0) {
        p.chain = 0;
        p.dashHits = -1;
        fx("miss", p);
      }
      return;
    }
  }
  (pin ? pins(t) : spots).forEach((q, i) => {
    if (w.field[i] > t || range(p, q) >= 38) return;
    w.field[i] = t + 2.4;
    if (pin) {
      if (!p.dashHits++) p.chain = Math.min(3, (p.chain || 0) + 1);
      p.flag = p.chain;
      p.points += p.chain + (p.dashHits > 1 ? 1 : 0);
    } else p.points += rainbow(i, t) ? 3 : 1;
    fx("prize", p);
  });
  if (!pin && t >= 15 && w.field[12] < 0 && Math.hypot(p.x, p.y) < 55) {
    w.field[12] = 1;
    p.points += 5;
    fx("prize", p);
  }
}
const rainbow = (i, t) => t >= 4 && i === (Math.floor(t / 4) * 5) % 12;
function fuse(w, fx) {
  if (w.holder < 0) {
    w.holder = w.bodies.find((p) => p.alive)?.id ?? -1;
    w.lock = w.time + 0.75;
  }
  chooseHolder(w, fx);
  if (w.time >= w.blast && w.holder >= 0) {
    const p = w.bodies[w.holder];
    p.points = Math.max(0, p.points - 3);
    fx("laser", p);
    w.blast = w.time + 2.6 + Math.random() * 2.2;
    const others = w.bodies.filter((q) => q.alive && q !== p);
    w.holder = others[Math.floor(Math.random() * others.length)]?.id ?? p.id;
    w.lock = w.time + 0.8;
  }
}
export function tickRush(w, inputs, dt, fx) {
  if (w.winner !== null) return;
  if (soloBoard(w.round)) {
    w.time += dt;
    if (w.time >= 0) boardStep(w, inputs, fx, dt);
    if (w.time >= duration) w.winner = -1;
    return;
  }
  if (w.round === 7 && w.time >= 0 && memory(w.time).watch) {
    w.time += dt;
    for (const p of w.bodies) {
      inputs(p.id);
      p.vx = p.vy = 0;
      p.cool = 0;
    }
    return;
  }
  const locks = [];
  step(
    w,
    (i) => {
      const p = w.bodies[i],
        v = inputs(i);
      if (w.round === 7 && v.pressed) locks.push(i);
      return w.round === 7 ? { ...v, pressed: false } : v;
    },
    dt,
    fx,
  );
  const t = w.time;
  if (t < 0) return;
  const tick = Math.floor(t * 5) !== Math.floor((t - dt) * 5);
  if (w.round === 3) paintTiles(w, fx);
  if (w.round === 6) chooseHolder(w, fx);
  if (w.round === 15) fuse(w, fx);
  const recall = w.round === 7 && t >= dt ? memory(t - dt) : null;
  const buzzer = recall && !recall.watch && memory(t).slot !== recall.slot;
  if (buzzer) fx("beep");
  if (recall && recall.watch && Math.floor(t) !== Math.floor(t - dt))
    fx("note", { id: w.field[recall.slot] });
  if (w.round === 5)
    for (const p of w.bodies) {
      if (
        p.alive &&
        p.flag &&
        w.bodies.some(
          (q) => q.alive && q !== p && q.cool > 1.3 && range(p, q) < 53,
        )
      )
        drop(w, p);
    }
  for (const p of w.bodies) {
    if (!p.alive && w.round !== 4) continue;
    switch (w.round) {
      case 1:
      case 10:
        collect(w, p, fx);
        break;
      case 2: {
        p.flag = Math.max(
          0,
          ...lights(t).map((q) => (range(p, q) < q.r ? q.value : 0)),
        );
        if (tick && p.flag) {
          p.points += p.flag;
          fx("tick", p);
        }
        break;
      }
      case 4:
        laser(w, p, fx);
        break;
      case 5:
        cargo(w, p, fx);
        break;
      case 6:
        if (tick && w.holder === p.id) p.points++;
        break;
      case 7:
        if (!recall || recall.watch) break;
        if (!p.flag && locks.includes(p.id)) {
          const pad = pads.findIndex((q) => range(p, q) < 65);
          if (pad >= 0) {
            p.flag = pad + 1;
            p.early = recall.left > 1;
          }
        }
        if (buzzer) {
          const target = w.field[recall.slot];
          if (p.flag ? p.flag === target + 1 : range(p, pads[target]) < 65) {
            p.points += p.flag && p.early ? 2 : 1;
            fx("prize", p);
          }
          p.flag = 0;
          w.field[6] = target;
          w.field[7] = t + 0.65;
        }
        break;
      case 8:
        if (range(p, pads[p.points % 6]) < 46) {
          p.points++;
          fx("prize", p);
        }
        break;
      case 9: {
        const q = swell(t);
        if (p.flag <= q.i && q.distance(p) >= 0) {
          p.flag = q.i + 1;
          if (jumping(p)) {
            p.chain = (p.chain || 0) + 1;
            p.points += p.chain % 3 === 0 ? 2 : 1;
            fx("prize", p);
          } else {
            p.chain = 0;
            fx("miss", p);
          }
        }
        break;
      }
      case 14: {
        const safe = Math.hypot(p.x, p.y) < 190;
        if (tick && safe) p.points++;
        for (let i = 0; i < 3; i++) {
          const q = rock(t, i);
          if (range(p, q) < 45 && t > p.flag) {
            p.vx += 430;
            p.vy += 200 * Math.sign(p.y - q.y);
            p.flag = t + 0.6;
            fx("laser", p);
          }
        }
        break;
      }
    }
  }
  if (t >= duration) w.winner = -1;
}

export function drawRush(w, c, disk, text, colors, me) {
  const t = Math.max(0, w.time),
    gold = "#ffdf42",
    ink = "#100e33";
  const label = (str, q, size = 34, color = gold) =>
    text(str, q.x, q.y, size, color, 120, "Bangers, Impact, sans-serif");
  const zone = (q, r, color) => disk(q.x, q.y, r, color + "50", color, 5);
  if (soloBoard(w.round)) drawBoard(w, c, disk, text, colors, me);
  switch (w.round) {
    case 1:
    case 10:
      (w.round === 10 ? pins(t) : spots).forEach((q, i) => {
        if (w.field[i] > t) return;
        if (w.round === 1) {
          if (rainbow(i, t)) {
            disk(q.x, q.y, 25, "#d835ff", "#58ffff", 4);
            label("★", q, 36, "white");
          } else label("★", q, 42);
        } else {
          disk(q.x, q.y, 17, "#ff496a", ink, 4);
          c.fillStyle = "white";
          c.fillRect(q.x - 15, q.y - 4, 30, 8);
        }
      });
      if (w.round === 1 && t >= 13 && w.field[12] < 0) {
        if (t < 15) label("★ +5 ↓", { x: 0, y: -130 * (15 - t) });
        else {
          label("★", { x: 0, y: 0 }, 104);
          label("+5", { x: 0, y: 0 }, 32, "white");
        }
      }
      break;
    case 2:
      for (const q of lights(t)) {
        zone(q, q.r, q.value === 2 ? gold : "white");
        label(q.value === 2 ? "×2" : "×1", q, 28);
      }
      if ((t >= 5 && t < 6) || (t >= 10 && t < 11))
        label(t < 6 ? "SPLIT!" : "GOLD!", { x: 0, y: -200 });
      break;
    case 3: {
      tiles.forEach((q, i) => {
        c.fillStyle = colors[w.field[i]] ?? "#ffffff24";
        c.fillRect(q.x - 24, q.y - 24, 48, 48);
        if (w.field[i] >= 0) label(w.field[i] + 1, q, 19, "white");
        if (w.wet?.[i] > t) {
          c.strokeStyle = "white";
          c.strokeRect(q.x - 23, q.y - 23, 46, 46);
        }
      });
      let x = -175;
      for (const p of w.bodies) {
        c.fillStyle = colors[p.id];
        c.fillRect(x, 264, p.points * 5, 9);
        x += p.points * 5;
      }
      break;
    }
    case 4:
      disk(0, 0, 75, "#ff356f85", "#fff", 3);
      for (let arm = 0; arm < (t >= 13 ? 2 : 1); arm++) {
        c.save();
        c.rotate(beam(t) + (arm * Math.PI) / 2);
        if (arm && t < 14) c.globalAlpha = 0.32;
        c.fillStyle = "#ff356f";
        c.fillRect(-260, -9, 520, 18);
        c.fillStyle = "white";
        c.fillRect(-260, -3, 520, 6);
        c.restore();
      }
      if ((t >= 5.5 && t < 7) || (t >= 12.5 && t < 14))
        label(t < 7 ? "Reverse!" : "Double!", { x: 0, y: 0 });
      break;
    case 5: {
      for (let i = 0; i < 9; i++) {
        const [x, y, ready] = w.field.slice(i * 3, i * 3 + 3);
        if (ready > t) continue;
        const a = i === 8 ? 26 : 16;
        c.fillStyle = i === 8 ? gold : "#ff9c52";
        c.fillRect(x - a, y - a, 2 * a, 2 * a);
        c.fillStyle = "white";
        c.fillRect(x - 3, y - a, 6, 2 * a);
        if (i === 8) label("×3", { x, y }, 25);
      }
      const q = truck(t);
      zone(q, 50, "#84ff94");
      c.fillStyle = "#1a3552";
      c.fillRect(q.x - 39, q.y - 20, 60, 36);
      c.fillStyle = "#6fffc1";
      c.fillRect(q.x + 21, q.y - 10, 17, 26);
      for (const dx of [-23, 24]) disk(q.x + dx, q.y + 18, 10, ink, "white", 3);
      label("DROP", q, 24, "white");
      break;
    }
    case 6:
    case 15:
      if (w.holder < 0) label(w.round === 6 ? "♛" : "!", { x: 0, y: 0 }, 58);
      else if (w.round === 6 && t - w.lock >= 3)
        label(
          "Reign " + Math.floor(t - w.lock + 1) + "s",
          { x: 0, y: -245 },
          26,
        );
      break;
    case 7: {
      const m = memory(Math.min(19.999, t));
      pads.forEach((q, i) => {
        const lit =
          w.time >= 0 && m.watch && m.left > 0.15 && i === w.field[m.slot];
        zone(q, 65, lit ? gold : "#b3abff");
        label(symbols[i], q, 39, lit ? gold : "white");
        if (w.field[7] > t && w.field[6] === i)
          disk(q.x, q.y, 61, null, "#83ff91", 9);
      });
      if (w.bodies[me]?.flag)
        disk(
          pads[w.bodies[me].flag - 1].x,
          pads[w.bodies[me].flag - 1].y,
          55,
          null,
          "#fff",
          5,
        );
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
      const { r, i } = swell(t);
      c.save();
      disk(0, 0, 260, null, null);
      c.clip();
      for (const [width, color] of [
        [i === 7 ? 62 : 32, i === 7 ? "#bd7fffcc" : "#16bbff99"],
        [5, "white"],
      ]) {
        if (i % 3 === 0) {
          if (r > 0) disk(0, 0, r, null, color, width);
        } else {
          c.fillStyle = color;
          const x = r * 2 - 260 - width / 2;
          if (i % 3 === 1) c.fillRect(x, -260, width, 520);
          else c.fillRect(-260, x, 520, width);
        }
      }
      c.restore();
      break;
    }
    case 14:
      zone({ x: 0, y: 0 }, 190, "#abf4ff");
      for (let i = 0; i < 3; i++) {
        const q = rock(t, i);
        disk(q.x, q.y, 24, "#515679", "white", 4);
      }
      c.save();
      c.rotate(t);
      label("➜", { x: 140, y: 0 }, 36);
      c.restore();
      break;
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
