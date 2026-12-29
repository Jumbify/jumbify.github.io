// Coordinates are shared by contacts, the dock texture and the flat renderer.
export const stormStart = 15;
export const dockRadius = (t) => 260 - Math.min(90, Math.max(0, t - 3) * 6);
export const jumping = (p) => p.cool > 1;
export const swimming = (w, p) =>
  w.round === 9 && w.field[p.id] > 0 && w.field[p.id] > w.time;
export const protectedLanding = (w, p) =>
  w.round === 9 && w.field[p.id] > 0 && w.time - w.field[p.id] < 0.45;
const starts = [0, 2.9, 5.4, 7.5, 10.4, 12.5, stormStart, 15.22, 17.5, 17.72];
export function crests(t) {
  const active = [];
  for (const [i, start] of starts.entries()) {
    const storm = start >= stormStart;
    const phase = (t - start) / (storm ? 2.2 : starts[i + 1] - start);
    if (phase < 0 || phase >= 1) continue;
    // In the storm two perpendicular fronts reach the center 220 ms apart.
    const direction = storm ? 1 + (i % 2) : i % 3;
    const r = storm ? 250 - phase * 240 : 290 - phase * 330;
    const sign = i >= 8 ? -1 : 1;
    const line = sign * (r * 2 - 260);
    active.push({ i, direction, r, line, storm, sign });
  }
  return active;
}

// Field entries store return deadlines on the existing snapshot. A fall
// never sets alive=false, which is reserved for disconnected seats.
export function land(w, p, fronts) {
  const others = w.bodies.filter((q) => q !== p && q.alive && !swimming(w, q));
  let best = -1;
  for (let i = 0; i < 17; i++) {
    const angle = ((i + p.id) * Math.PI) / 8;
    const radius = i === 16 ? 0 : i % 2 ? 56 : 103;
    const x = radius * Math.cos(angle),
      y = radius * Math.sin(angle);
    const gap = Math.min(
      120,
      ...others.map((q) => Math.hypot(q.x - x, q.y - y)),
    );
    if (gap > best) {
      p.x = x;
      p.y = y;
      best = gap;
    }
  }
  p.landed = true;
  // A front that has already passed the landing site cannot score.
  for (const q of fronts) if (crossed(q, p)) p.flag |= 1 << q.i;
}

function crossed(q, p) {
  return q.direction === 0
    ? Math.hypot(p.x, p.y) >= q.r
    : ((q.direction === 1 ? p.x : p.y) - q.line) * q.sign >= 0;
}

export function tideContact(w, p, fronts, fx) {
  if (swimming(w, p)) return;
  const distance = Math.hypot(p.x, p.y);
  if (distance >= w.radius) {
    w.field[p.id] = w.time + 1;
    p.landed = false;
    p.vx = p.vy = p.cool = p.chain = 0;
    const lost = p.points > 0;
    if (lost) p.points--;
    fx("fall", p, lost);
    return;
  }
  for (const q of fronts) {
    const bit = 1 << q.i;
    if (p.flag & bit || !crossed(q, p)) continue;
    p.flag |= bit;
    if (jumping(p)) {
      p.chain = (p.chain || 0) + 1;
      p.points += p.chain % 3 === 0 ? 2 : 1;
      fx("prize", p);
    } else if (!protectedLanding(w, p)) {
      p.chain = 0;
      // Push with the advancing water, including inward on a closing ring.
      const push = 375;
      const nx =
        q.direction === 0
          ? distance
            ? p.x / distance
            : Math.cos(p.face)
          : q.sign * Number(q.direction === 1);
      const ny =
        q.direction === 0
          ? distance
            ? p.y / distance
            : Math.sin(p.face)
          : q.sign * Number(q.direction === 2);
      p.vx -= push * nx;
      p.vy -= push * ny;
      fx("miss", p);
    }
  }
}
