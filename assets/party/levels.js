// All coordinates are in simulation units. The outline winds clockwise in
// screen space, so each edge has an inward normal (-dy, dx).
const cache = new Map();
export const gates = [
  [300, 0],
  [144, 199],
  [-165, 148],
  [-316, -10],
  [-140, -195],
  [140, -153],
].map(([x, y]) => ({ x, y }));
export const inkWidth = 260,
  inkDepth = 213;
const rectangle = (x, y, c = 0) =>
  c
    ? [
        [-x + c, -y],
        [x - c, -y],
        [x, -y + c],
        [x, y - c],
        [x - c, y],
        [-x + c, y],
        [-x, y - c],
        [-x, -y + c],
      ]
    : [
        [-x, -y],
        [x, -y],
        [x, y],
        [-x, y],
      ];
const regular = (n, r, offset = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = offset + (i * 2 * Math.PI) / n;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
export function level(id, n) {
  const key = id * 10 + n;
  if (cache.has(key)) return cache.get(key);
  const extra = (n - 2) * 10;
  let outline,
    walls = [],
    ramps = [];
  // Walls use half extents. Ramps accelerate a bear along its current heading.
  const four = (x, y, w, h) =>
    [-1, 1].flatMap((s) => [-1, 1].map((t) => [s * x, t * y, w, h]));
  switch (id) {
    case 1:
      outline = rectangle(322 + extra, 276 + extra, 145);
      walls = four(137, 168, 32, 12);
      ramps = [
        [-246, 0],
        [246, 0],
        [0, -239],
        [0, 239],
      ];
      break;
    case 2:
      outline = rectangle(244, 244);
      break;
    case 3:
      outline = rectangle(inkWidth, inkDepth);
      break;
    case 4:
      outline = regular(8, 266, Math.PI / 8);
      break;
    case 5:
      outline = rectangle(332 + extra, 258 + extra, 24);
      walls = four(259, 88, 20, 54);
      ramps = [
        [0, -98],
        [0, 98],
      ];
      break;
    case 6:
      outline = rectangle(314 + extra, 260 + extra, 64);
      walls = four(144, 178, 57, 15);
      ramps = [
        [-224, 0],
        [224, 0],
      ];
      break;
    case 7:
      outline = regular(6, 274);
      break;
    case 8:
      outline = rectangle(409, 276, 137);
      walls = [
        [0, 0, 66, 74],
        [-151, -22, 85, 43],
      ];
      ramps = [
        [0, 190],
        [0, -182],
        [-302, -111],
      ];
      break;
    case 10:
      outline = rectangle(322 + extra, 204, 20);
      break;
    case 14:
      outline = [
        [-264, -50],
        [-186, -196],
        [-46, -253],
        [142, -216],
        [253, -94],
        [272, 34],
        [167, 206],
        [-33, 259],
        [-211, 166],
      ];
      break;
    case 15:
      outline = regular(9, 320 + extra, -Math.PI / 2);
      walls = [
        [191, 0, 22, 33],
        [-191, 0, 22, 33],
        [0, 194, 37, 21],
        [0, -194, 37, 21],
      ];
      break;
    default:
      return null;
  }
  const edges = outline.map(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length],
      length = Math.hypot(u - x, v - y);
    return { x, y, u, v, length, nx: (y - v) / length, ny: (u - x) / length };
  });
  const extent = (k) => Math.max(...outline.map((p) => Math.abs(p[k])));
  const map = {
    outline,
    edges,
    walls,
    ramps,
    width: extent(0),
    depth: extent(1),
  };
  cache.set(key, map);
  return map;
}
export function trace(c, map) {
  c.beginPath();
  for (const [x, y] of map.outline) c.lineTo(x, y);
  c.closePath();
}
function push(p, nx, ny, d) {
  p.x += nx * d;
  p.y += ny * d;
  const bounce = 1.5 * Math.min(0, p.vx * nx + p.vy * ny);
  p.vx -= bounce * nx;
  p.vy -= bounce * ny;
}
export function constrain(p, map) {
  for (const { x, y, nx, ny } of map.edges) {
    const d = (p.x - x) * nx + (p.y - y) * ny;
    if (d < 25) push(p, nx, ny, 25 - d);
  }
  for (const [x, y, a, b] of map.walls) {
    const dx = p.x - x,
      dy = p.y - y;
    const u = a + 24 - Math.abs(dx),
      v = b + 24 - Math.abs(dy);
    if (u <= 0 || v <= 0) continue;
    if (u < v) push(p, dx < 0 ? -1 : 1, 0, u);
    else push(p, 0, dy < 0 ? -1 : 1, v);
  }
}
export function onRamp(p, map) {
  return map.ramps.some(
    ([x, y]) => Math.abs(p.x - x) < 31 && Math.abs(p.y - y) < 25,
  );
}
