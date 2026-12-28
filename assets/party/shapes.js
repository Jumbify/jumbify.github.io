// Bath toys as 3D meshes. Each part is a distance function in a color, turned
// into smooth triangles when the game loads, so there are no model files.
// Everything faces +x with z up, and floats with the water at z = 0.
const { hypot, max, min, abs, cos, sin, PI } = Math;
const ball = (x, y, z, r) => (a, b, c) => hypot(a - x, b - y, c - z) - r;
const egg = (x, y, z, rx, ry, rz) => (a, b, c) => {
  const p = (a - x) / rx, q = (b - y) / ry, r = (c - z) / rz;
  const k = hypot(p, q, r);
  return (k * (k - 1)) / (hypot(p / rx, q / ry, r / rz) || 1e-6);
};
// A rounded stick from one point to another, with a radius at each end.
const stick = ([x, y, z], [u, v, w], r, s = r) => {
  const dx = u - x, dy = v - y, dz = w - z, l = dx * dx + dy * dy + dz * dz;
  return (a, b, c) => {
    const t = max(0, min(1, ((a - x) * dx + (b - y) * dy + (c - z) * dz) / l));
    return hypot(a - x - dx * t, b - y - dy * t, c - z - dz * t) - r - (s - r) * t;
  };
};
const box = (x, y, z, w, d, h, r) => (a, b, c) => {
  const p = abs(a - x) - w + r, q = abs(b - y) - d + r, s = abs(c - z) - h + r;
  return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(0, max(p, q, s)) - r;
};
const melt = (k, ...all) => (a, b, c) => {
  let d = all[0](a, b, c);
  for (let i = 1; i < all.length; i++) {
    const e = all[i](a, b, c), m = max(0, k - abs(d - e)) / k;
    d = min(d, e) - m * m * k * 0.25;
  }
  return d;
};
const cut = (f, ...holes) => (a, b, c) => max(f(a, b, c), ...holes.map((g) => -g(a, b, c)));
const both = (...all) => (a, b, c) => max(...all.map((f) => f(a, b, c)));
const flat = (x, y, z, d) => (a, b, c) => a * x + b * y + c * z - d;
const sides = (f) => (a, b, c) => f(a, abs(b), c);

const ink = [0.07, 0.03, 0.01], white = [1, 1, 1];
// Each part is [distance, lowest corner, highest corner, steps, color]. A
// color of null takes the player's color.
const shapes = {
  duck: [
    [melt(7, egg(-3, 0, 2, 25, 18.5, 14), stick([-17, 0, 7], [-29, 0, 17], 8, 2.5), stick([7, 0, 9], [11, 0, 23], 10), ball(12, 0, 26, 13),
      sides(egg(-6, 17, 6, 14, 4.5, 8))), [-34, -24, -15], [28, 24, 42], 32, null],
    [melt(1.5, egg(25, 0, 24.6, 9, 7, 2.6), egg(24, 0, 21.4, 7, 5.5, 2)), [14, -9, 17], [36, 9, 29], 16, [1, 0.27, 0.02]],
    [sides(ball(21.2, 7, 30, 2.7)), [17, -11, 26], [25, 11, 34], 14, ink],
    [sides(ball(23.2, 7.6, 31.2, 0.95)), [21.5, -9.5, 29.5], [25, 9.5, 33], 12, white],
  ],
  boat: [
    [melt(2, both(egg(0, 0, 9, 38, 18, 24), flat(0, 0, 1, 8)), cut(both(egg(0, 0, 9, 39, 19.5, 26), flat(0, 0, 1, 12)), both(egg(0, 0, 9, 35, 15.5, 24), flat(0, 0, -1, -4)))),
      [-42, -23, -18], [42, 23, 15], 52, [0.85, 0.06, 0.04]],
    [stick([0, 0, 5], [0, 0, 64], 1.7), [-3, -3, 3], [3, 3, 67], 40, [0.45, 0.2, 0.07]],
    [both(box(-15, 0, 38, 13, 1.6, 23, 1.4), flat(-0.87, 0, 0.5, 34)), [-31, -4, 13], [0, 4, 64], 44, [1.6, 1.6, 1.6]],
    [both(box(14, 0, 34, 12, 1.6, 18, 1.4), flat(0.83, 0, 0.56, 35)), [0, -4, 14], [29, 4, 56], 40, [1.7, 0.6, 0.1]],
  ],
  ball: [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i * PI) / 3, b = a + PI / 3;
    return [both(ball(0, 0, 14, 28), flat(sin(a), -cos(a), 0, -0.25), flat(-sin(b), cos(b), 0, -0.25)),
      [-30, -30, -16], [30, 30, 44], 40, [[1, 0.1, 0.24], white, [0.05, 0.42, 0.2], white, [1, 0.6, 0.02], white][i]];
  }),
  octopus: [
    [melt(8, egg(0, 0, 21, 20, 20, 21), ...[...Array(8)].flatMap((_, i) => {
      const a = ((i + 0.5) * PI) / 4, x = cos(a), y = sin(a);
      return [stick([x * 11, y * 11, 6], [x * 28, y * 28, 0], 7, 5.5), stick([x * 28, y * 28, 0], [x * 35, y * 35, 9], 5.5, 3)];
    })), [-42, -42, -9], [42, 42, 45], 56, [0.36, 0.12, 0.95]],
    // Its face looks at the camera.
    [melt(0.5, ball(-7.5, 17.5, 25, 5), ball(7.5, 17.5, 25, 5)), [-14, 11, 19], [14, 24, 31], 28, white],
    [melt(0.5, ball(-7, 21, 24.5, 2.8), ball(7, 21, 24.5, 2.8)), [-11, 17, 20], [11, 25, 29], 24, ink],
  ],
  sponge: [
    [cut(box(0, 0, 8, 35, 24, 13, 6), ...[[-24, -12, 7], [-6, -14, 5], [14, -10, 7], [27, 2, 5], [-14, 6, 6], [5, 5, 5], [18, 13, 5.5], [-27, 14, 5]].map(([x, y, r]) => ball(x, y, 22, r)),
      ...[[-22, 9, 5.5], [-4, 4, 5], [12, 11, 6], [26, 5, 4]].map(([x, z, r]) => ball(x, 25, z, r))), [-37, -27, -8], [37, 27, 24], 54, [1, 0.34, 0.07]],
  ],
  whale: [
    [melt(9, egg(-7, 0, 7, 29, 20, 18), stick([12, 0, 6], [32, 0, 18], 11, 4), sides(egg(37, 9, 23, 7, 11, 3)), sides(egg(-7, 21, 1, 7, 8, 2.5))),
      [-40, -31, -14], [48, 31, 30], 56, [0.03, 0.12, 0.6]],
    [sides(ball(-26, 13.5, 12, 3.4)), [-31, -18, 7], [-21, 18, 17], 34, white],
    [sides(ball(-28, 14.6, 12.4, 2)), [-31, -18, 9], [-25, 18, 16], 34, ink],
    [melt(3, stick([-9, 0, 24], [-9, 0, 36], 2.4), stick([-9, 0, 36], [-18, 0, 42], 2.4, 3), stick([-9, 0, 36], [0, 0, 42], 2.4, 3)), [-23, -4, 20], [5, 4, 47], 28, [0.75, 0.95, 1]],
  ],
  bread: [[box(0, 0, 1, 7, 6, 4, 3), [-8, -7, -4], [8, 7, 6], 10, [1, 0.7, 0.34]]],
  drop: [[ball(0, 0, 0, 1), [-1.4, -1.4, -1.4], [1.4, 1.4, 1.4], 7, [0.8, 0.96, 1]]],
};

// Surface nets: one point in each cell the surface crosses, joined into quads.
function trace([f, lo, hi, steps, color], points, faces) {
  const size = max(...hi.map((n, i) => n - lo[i])) / steps;
  const [nx, ny, nz] = hi.map((n, i) => Math.ceil((n - lo[i]) / size) + 1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const d = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) d[at(i, j, k)] = f(lo[0] + i * size, lo[1] + j * size, lo[2] + k * size);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const sum = [0, 0, 0];
        let hits = 0;
        for (let e = 0; e < 12; e++) {
          // Edge e runs along one axis from one of four corners.
          const axis = e >> 2, p = [0, 0, 0];
          p[(axis + 1) % 3] = e & 1;
          p[(axis + 2) % 3] = (e >> 1) & 1;
          const a = d[at(i + p[0], j + p[1], k + p[2])];
          p[axis] = 1;
          const b = d[at(i + p[0], j + p[1], k + p[2])];
          if (a < 0 === b < 0) continue;
          p[axis] = a / (a - b);
          for (let n = 0; n < 3; n++) sum[n] += p[n];
          hits++;
        }
        if (!hits) continue;
        const [x, y, z] = [i, j, k].map((n, m) => lo[m] + (n + sum[m] / hits) * size), g = size * 0.35;
        const n = [f(x + g, y, z) - f(x - g, y, z), f(x, y + g, z) - f(x, y - g, z), f(x, y, z + g) - f(x, y, z - g)];
        const l = hypot(...n) || 1;
        id[at(i, j, k)] = points.length / 10;
        points.push(x, y, z, n[0] / l, n[1] / l, n[2] / l, ...(color ?? white), color ? 0 : 1);
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const inside = d[at(i, j, k)] < 0;
        const quad = (a, b, c, e) => faces.push(a, b, c, a, c, e);
        if (inside !== d[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
        if (inside !== d[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)]);
        if (inside !== d[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
      }
}

// Points are x y z, normal, red green blue, and how much player color to use.
export function build(name) {
  const points = [], faces = [];
  for (const part of shapes[name]) trace(part, points, faces);
  return { points: new Float32Array(points), faces: new Uint32Array(faces) };
}
export const names = Object.keys(shapes);
