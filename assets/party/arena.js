import { level, constrain, onRamp } from "./levels.js";
import { dockRadius, swimming, protectedLanding } from "./tide.js";
export function arena(count, round) {
  const bodies = Array.from({ length: count }, (_, id) => {
    const angle = (id / count) * Math.PI * 2 + round * 0.61;
    const x = Math.cos(angle) * 145,
      y = Math.sin(angle) * 145;
    return {
      id,
      x,
      y,
      vx: 0,
      vy: 0,
      face: angle + Math.PI,
      cool: 0,
      alive: true,
    };
  });
  return { bodies, time: -3, radius: 260, winner: null };
}
export function step(world, inputs, dt, fx = () => {}) {
  if (world.winner !== null) return;
  world.time += dt;
  if (world.time < 0) return;
  if (world.round === 9) world.radius = dockRadius(world.time);
  else world.radius = world.round ? 260 : Math.max(0, 260 - Math.max(0, world.time - 4) * 8);
  const live = world.bodies.filter((p) => {
    if (!p.alive) return false;
    if (!swimming(world, p)) return true;
    inputs(p.id); // Drain presses while off the dock.
    return false;
  });
  for (const p of live) {
    const { x, y, pressed } = inputs(p.id);
    if (Math.hypot(x, y) > 0.1) p.face = Math.atan2(y, x);
    p.cool = Math.max(0, p.cool - dt);
    if (pressed && (!p.cool || (world.round === 9 && p.cool <= 0.7))) {
      p.cool = 1.6;
      if (world.round !== 9) {
        p.vx += Math.cos(p.face) * 570;
        p.vy += Math.sin(p.face) * 570;
      }
      fx("dash", p);
    }
    if (world.round === 14) {
      p.vx += Math.cos(world.time) * 390 * dt;
      p.vy += Math.sin(world.time) * 390 * dt;
    }
    const slow =
      (world.round === 5 && p.flag === 9) ||
      (world.round === 6 && world.holder === p.id && world.time - world.lock > 3);
    const drag = Math.exp(-(world.round === 14 ? 1.6 : slow ? 4.8 : 3.3) * dt);
    p.vx = (p.vx + x * 510 * dt) * drag;
    p.vy = (p.vy + y * 510 * dt) * drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  const solid = live.filter((p) => !p.ghost && world.round !== 7 && !protectedLanding(world, p));
  for (let i = 0; i < solid.length; i++)
    for (const b of solid.slice(i + 1)) {
      const a = solid[i],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy);
      if (d >= 48) continue;
      const nx = d ? dx / d : 1,
        ny = d ? dy / d : 0,
        over = (48 - d) / 2;
      a.x -= nx * over;
      a.y -= ny * over;
      b.x += nx * over;
      b.y += ny * over;
      const impact = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (impact <= 0) continue;
      // A running shoulder check gives an extra shove without amplifying
      // high-speed chain collisions after a wave hit.
      const impulse = impact * 0.97 + (world.round === 9 && impact > 85 && impact < 300 ? 70 : 0);
      a.vx -= nx * impulse;
      a.vy -= ny * impulse;
      b.vx += nx * impulse;
      b.vy += ny * impulse;
      if (world.round && impact > 300) {
        a.hits++;
        b.hits++;
      }
      if (impact > 80) fx("hit", a);
    }
  if (world.round === 9) return;
  if (world.round) {
    const map = level(world.round, world.bodies.length);
    for (const p of live) {
      constrain(p, map);
      const boost = onRamp(p, map);
      const speed = Math.hypot(p.vx, p.vy);
      if (boost && !p.onRamp && speed > 10) {
        const k = Math.max(1, 440 / speed);
        p.vx *= k;
        p.vy *= k;
        fx("dash", p);
      }
      p.onRamp = boost;
    }
    return;
  }
  for (const p of live)
    if (Math.hypot(p.x, p.y) >= world.radius) {
      p.alive = false;
      fx("out", p);
    }
  const left = live.filter((p) => p.alive);
  if (left.length <= 1) world.winner = left[0]?.id ?? -1;
}

// Compact, self-contained snapshots let a rejoining phone draw immediately.
export function snapshot({ time, radius, bodies }) {
  return [time, radius, ...bodies.flatMap((p) => [p.x, p.y, p.vx, p.vy, p.face, p.cool, +p.alive])].map(
    (n) => Math.round(n * 1000) / 1000,
  );
}

export function restore(world, frame) {
  [world.time, world.radius] = frame;
  for (const p of world.bodies) {
    const start = 2 + p.id * 7;
    [p.x, p.y, p.vx, p.vy, p.face, p.cool, p.alive] = frame.slice(start, start + 7);
    p.alive = !!p.alive;
  }
}
