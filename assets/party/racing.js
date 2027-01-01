// Track coordinates in the regular arena snapshot: x is percent of course,
// y is lateral distance (positive right), vx/vy are their velocities.
// Course geometry and drive surfaces are deterministic on every client.
export const racing = (id) => id === 8 || id === 16;
const tau = Math.PI * 2;
const clamp = (x, r) => Math.max(-r, Math.min(r, x));
const rail = 35;
export const courses = {
  8: {
    pads: [
      [8, -17],
      [20, 18],
      [34, -20],
      [48, -10],
      [61, 21],
      [76, -19],
      [90, 13],
    ],
    logs: [],
  },
  16: {
    pads: [
      [6, 18],
      [18, -19],
      [30, 22],
      [44, -20],
      [58, 21],
      [72, -17],
      [87, 18],
    ],
    logs: [
      [13, 9],
      [25, -19],
      [38, 18],
      [52, -14],
      [65, 11],
      [79, -20],
      [94, 0],
    ],
  },
};
function spine(id, u) {
  const a = tau * u;
  if (id === 8)
    return [
      258 * Math.sin(a) + 36 * Math.sin(3 * a),
      32 + 25 * Math.sin(2 * a) + 9 * Math.cos(3 * a),
      224 * Math.cos(a) + 49 * Math.sin(2 * a),
    ];
  return [
    158 * Math.sin(1.55 * a) + 42 * Math.sin(3 * a),
    230 - 260 * u + 6 * Math.sin(4 * a),
    650 - 1300 * u,
  ];
}
// Resample by arc length so speed and steering feel consistent through hairpins.
const paths = new Map();
function path(id) {
  if (paths.has(id)) return paths.get(id);
  const points = [];
  let length = 0,
    prev;
  for (let i = 0; i <= 800; i++) {
    const [x, h, z] = spine(id, i / 800);
    if (prev) length += Math.hypot(x - prev.x, z - prev.z);
    points.push((prev = { x, h, z, length }));
  }
  const track = [];
  let j = 1;
  for (let i = 0; i <= 500; i++) {
    const d = (i * length) / 500;
    while (j < 800 && points[j].length < d) j++;
    const a = points[j - 1],
      b = points[j],
      f = (d - a.length) / (b.length - a.length);
    track.push({
      x: a.x + (b.x - a.x) * f,
      h: a.h + (b.h - a.h) * f,
      z: a.z + (b.z - a.z) * f,
    });
  }
  const at = (i) =>
    track[id === 8 ? (i + 500) % 500 : Math.max(0, Math.min(500, i))];
  track.forEach((q, i) => {
    const a = at(i - 2),
      b = at(i + 2),
      d = Math.hypot(b.x - a.x, b.z - a.z);
    q.dx = (b.x - a.x) / d;
    q.dz = (b.z - a.z) / d;
    q.grade = (b.h - a.h) / d;
  });
  track.forEach((q, i) => {
    const a = at(i - 7),
      b = at(i + 7);
    q.turn = clamp((a.dx * b.dz - a.dz * b.dx) * 3, 1);
  });
  paths.set(id, track);
  return track;
}
export function road(id, s, offset = 0) {
  const track = path(id),
    u = Math.max(0, Math.min(500, s * 5)),
    i = Math.min(499, Math.floor(u));
  const a = track[i],
    b = track[i + 1],
    v = (k) => a[k] + (b[k] - a[k]) * (u - i);
  const dx = v("dx"),
    dz = v("dz"),
    turn = v("turn"),
    bank = -turn * (id === 8 ? 0.18 : 0.09);
  return {
    x: v("x") - dz * offset,
    z: v("z") + dx * offset,
    h: v("h") + bank * offset,
    dx,
    dz,
    turn,
    bank,
    grade: v("grade"),
  };
}
export function raceStep(w, inputs, fx, dt) {
  const { time: t, round: id } = w;
  const { pads, logs } = courses[id];
  const racers = w.bodies.filter((p) => p.alive && p.x < 100);
  const arrivals = [];
  for (const p of racers) {
    const { x, pressed } = inputs(p.id),
      steer = clamp(x, 1);
    const turn = road(id, p.x).turn;
    if (pressed && t >= p.cool) {
      p.cool = t + 1.6;
      p.boost = t + 0.52;
      fx("dash", p);
    }
    const drifting = steer * turn > 0.32 && Math.abs(p.y) < 34;
    if (drifting) p.drift = (p.drift || 0) + dt;
    else {
      if (p.drift >= 0.32 && Math.abs(p.y) < 34)
        p.boost = Math.max(p.boost || 0, t + 0.39);
      p.drift = 0;
    }
    p.vy +=
      (steer * 62 - turn * 23 - p.vy) *
      (1 - Math.exp(-dt * (drifting ? 5 : 9)));
    p.y = clamp(p.y + p.vy * dt, rail);
    const wall = Math.abs(p.y) >= rail;
    if (wall) p.vy = 0;
    const speed =
      (id === 8 ? 5.42 : 5.2 + p.x * 0.005) + (t < p.boost ? 2.45 : 0);
    p.vx = (t < p.stun ? 0.33 : wall ? 0.71 : 1) * speed;
    const from = p.x;
    p.x += Math.min(dt, t, Math.max(0, 20 - t + dt)) * p.vx;
    for (const [s, y] of pads)
      if (from < s && p.x >= s && Math.abs(p.y - y) <= 11) {
        p.boost = Math.max(t + 0.72, p.boost || 0);
        fx("prize", p);
      }
    for (const [s, y] of logs)
      if (from < s && p.x >= s && Math.abs(p.y - y) < 14) {
        p.stun = t + 0.72;
        p.boost = 0;
        fx("miss", p);
      }
    p.flag = t < p.stun ? -1 : t < p.boost ? 2 : drifting ? 1 : 0;
    p.face = steer;
    p.points = Math.floor(p.x);
    if (p.x >= 100) {
      p.finish = Math.min(t, 20) - (p.x - 100) / p.vx;
      p.x = 100;
      p.flag = 0;
      p.vx = p.vy = 0;
      arrivals.push(p);
    }
  }
  // Karts trade lateral momentum when side by side. A faster kart can
  // pass on either side without a slower player blocking the entire road.
  for (const [i, a] of racers.entries())
    for (const b of racers.slice(i + 1)) {
      if (a.x >= 100 || b.x >= 100 || Math.abs(a.x - b.x) > 0.6) continue;
      const d = b.y - a.y,
        overlap = 8.5 - Math.abs(d);
      if (overlap <= 0) continue;
      const dir = d < 0 ? -1 : 1;
      a.y = clamp(a.y - (dir * overlap) / 2, rail);
      b.y = clamp(b.y + (dir * overlap) / 2, rail);
      const impulse = Math.max(0, (a.vy - b.vy) * dir) * 0.7;
      a.vy -= dir * impulse;
      b.vy += dir * impulse;
    }
  for (const p of arrivals) {
    p.points = 120 - w.bodies.filter((q) => q.finish < p.finish).length;
    fx("prize", p);
  }
}
export const raceScore = (points) =>
  points >= 100 ? "#" + (121 - points) : points + "%";
export function raceRank(w, p) {
  return (
    1 +
    w.bodies.filter(
      (q) =>
        q.alive &&
        (q.points > p.points || (q.points === p.points && q.x > p.x)),
    ).length
  );
}

// Low-power fallback keeps the same road, surfaces and player positions.
export function drawRaceMap(w, c, text, colors, me) {
  const loop = w.round === 8;
  c.fillStyle = loop ? "#69bdcf" : "#45845e";
  c.fillRect(-320, -320, 640, 640);
  const point = (s, y = 0) => {
    const q = road(w.round, s, y);
    return loop ? [q.x * 0.94, q.z * 0.85] : [q.x * 1.15, q.z * 0.36];
  };
  c.beginPath();
  for (let i = 0; i <= 200; i++) c.lineTo(...point(i / 2));
  c.lineJoin = "round";
  c.strokeStyle = "#fff4dc";
  c.lineWidth = loop ? 80 : 73;
  c.stroke();
  c.lineWidth -= 6;
  c.strokeStyle = "#525575";
  c.stroke();
  for (const [key, col] of [
    ["pads", "#ffcf32"],
    ["logs", "#ff5839"],
  ]) {
    for (const [s, y] of courses[w.round][key]) {
      const [x, z] = point(s, y);
      c.fillStyle = col;
      c.fillRect(x - 9, z - 7, 18, 14);
    }
  }
  text("FINISH", ...point(100), 18, "white");
  for (const p of w.bodies)
    if (p.alive)
      text(
        p.id === me ? "YOU" : p.id + 1,
        ...point(p.x, p.y),
        22,
        colors[p.id],
      );
  text(loop ? "Loop Rally" : "Shortcut Sprint", 0, -283, 32, "white");
  text(
    w.bodies[me]
      ? "#" +
          raceRank(w, w.bodies[me]) +
          " · " +
          Math.floor(w.bodies[me].x) +
          "%"
      : Math.ceil(20 - Math.max(w.time, 0)) + "s",
    0,
    286,
    27,
    "white",
  );
}
