// The pool's water, with no drawing: a grid of heights that obeys the wave
// equation, and bodies that float on it. Moving bodies push the water aside, and
// the waves tip whatever they reach. Only looks depend on this, never the rules.
export const tick = 1 / 120;
const speed = 175, // How fast waves travel, in pool units a second.
  fade = 0.75, // How quickly they die down.
  blur = 0.012; // Smooths ripples too short for the grid.

export function swell(width, height, cell = 5) {
  const nx = Math.round(width / cell),
    ny = Math.round(height / cell),
    count = nx * ny;
  const h = new Float32Array(count),
    v = new Float32Array(count),
    foam = new Float32Array(count),
    lap = new Float32Array(count);
  // Changes the height in a soft round patch.
  function push(x, y, radius, amount, froth = 0) {
    const cx = x / cell - 0.5,
      cy = y / cell - 0.5,
      r = radius / cell;
    const x0 = Math.max(0, Math.ceil(cx - r)),
      x1 = Math.min(nx - 1, Math.floor(cx + r));
    for (let j = Math.max(0, Math.ceil(cy - r)); j <= Math.min(ny - 1, Math.floor(cy + r)); j++)
      for (let i = x0; i <= x1; i++) {
        const near = 1 - ((i - cx) ** 2 + (j - cy) ** 2) / (r * r);
        if (near <= 0) continue;
        const k = near * near;
        h[j * nx + i] += amount * k;
        if (froth) foam[j * nx + i] = Math.min(1.5, foam[j * nx + i] + froth * k);
      }
  }
  function at(x, y) {
    const cx = Math.max(0, Math.min(nx - 1.001, x / cell - 0.5)),
      cy = Math.max(0, Math.min(ny - 1.001, y / cell - 0.5));
    const i = cx | 0,
      j = cy | 0,
      fx = cx - i,
      fy = cy - j,
      k = j * nx + i;
    return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + nx] * (1 - fx) + h[k + nx + 1] * fx) * fy;
  }
  function step(dt = tick) {
    const pull = ((speed * speed) / (cell * cell)) * dt,
      keep = Math.exp(-fade * dt),
      settle = Math.exp(-0.2 * dt),
      thin = Math.exp(-1.9 * dt);
    // Waves bounce off the sides, so a missing neighbor counts as level.
    for (let j = 0, k = 0; j < ny; j++) {
      const up = j ? -nx : 0,
        down = j < ny - 1 ? nx : 0;
      for (let i = 0; i < nx; i++, k++)
        lap[k] = h[i ? k - 1 : k] + h[i < nx - 1 ? k + 1 : k] + h[k + up] + h[k + down] - 4 * h[k];
    }
    for (let k = 0; k < count; k++) {
      v[k] = (v[k] + lap[k] * pull) * keep;
      h[k] = (h[k] + v[k] * dt + lap[k] * blur) * settle;
      foam[k] *= thin;
    }
  }
  return { width, height, cell, nx, ny, h, v, foam, push, at, step };
}

export const body = (x, y, radius, weight = 1) =>
  ({ x, y, radius, weight, face: 0, z: 0, rise: 0, pitch: 0, roll: 0, dp: 0, dr: 0, deep: 0, wet: null });

// Floats one body for one tick. `lift` holds it off the water, as in a hop.
export function float(water, b, dt = tick, lift = 0) {
  const c = Math.cos(b.face) * b.radius * 0.8,
    s = Math.sin(b.face) * b.radius * 0.8;
  const front = water.at(b.x + c, b.y + s),
    back = water.at(b.x - c, b.y - s),
    right = water.at(b.x - s, b.y + c),
    left = water.at(b.x + s, b.y - c);
  const level = (front + back + left + right) / 4,
    span = b.radius * 1.6;
  // Buoyancy pulls toward the water's height and slope, and drag settles it.
  b.rise += ((level - b.z) * 120 - b.rise * 7) * dt;
  b.z += b.rise * dt;
  b.dp += ((Math.atan((front - back) / span) - b.pitch) * 90 - b.dp * 5) * dt;
  b.pitch += b.dp * dt;
  b.dr += ((Math.atan((right - left) / span) - b.roll) * 90 - b.dr * 5) * dt;
  b.roll += b.dr * dt;
  // The hull displaces water. Filling the hole it left and digging the new
  // one is what makes bow waves and wakes.
  const deep = Math.max(0, Math.min(2, 1 + (level - b.z) / 12 - lift / 9)) * b.weight;
  if (b.wet && Math.hypot(b.x - b.wet[0], b.y - b.wet[1]) < 40) {
    if (b.x !== b.wet[0] || b.y !== b.wet[1] || Math.abs(deep - b.deep) > 1e-4) {
      water.push(b.wet[0], b.wet[1], b.radius * 1.15, b.deep * 7.5);
      water.push(b.x, b.y, b.radius * 1.15, -deep * 7.5);
    }
    b.wet[0] = b.x;
    b.wet[1] = b.y;
  } else b.wet = [b.x, b.y]; // Placed or teleported: no splash.
  b.deep = deep;
}
