// Each 1/24 second all brushes stamp simultaneously. Store only the strokes
// in checkpoints. Rebuild the exact same ownership mask for scoring and art.
import { inkWidth, inkDepth } from "./levels.js";
const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const rate = 24,
  samples = 20 * rate,
  side = 261,
  center = 130;
const masks = new WeakMap();
const paper = new Uint8Array(side * side);
let area = 0;
for (let y = -center; y <= center; y++)
  for (let x = -center; x <= center; x++)
    if (Math.abs(x * 2) <= inkWidth && Math.abs(y * 2) <= inkDepth) {
      paper[(y + center) * side + x + center] = 1;
      area++;
    }

export function validPaint(frame, n) {
  const start = frame.at(-2),
    data = frame.at(-1);
  return (
    Number.isInteger(start) &&
    start >= 0 &&
    typeof data === "string" &&
    data.length % (3 * n) === 0 &&
    start + data.length / (3 * n) <= samples &&
    /^[A-Za-z0-9_-]*$/.test(data)
  );
}

function encode(p) {
  if (!p.alive) return "AAA";
  const value =
    Math.round(p.x / 2) +
    128 +
    (Math.round(p.y / 2) + 128) * 256 +
    (p.cool > 1.3 ? 65536 : 0);
  return (
    alphabet[value >> 12] + alphabet[(value >> 6) & 63] + alphabet[value & 63]
  );
}

function stamp(m, data, start, step) {
  const { owner, wet, claims, touched, counts, stolen } = m;
  let size = 0;
  for (let id = 0; id < counts.length; id++) {
    const i = start + id * 3;
    const v =
      (alphabet.indexOf(data[i]) << 12) |
      (alphabet.indexOf(data[i + 1]) << 6) |
      alphabet.indexOf(data[i + 2]);
    if (!v) continue;
    const x = (v & 255) + 2,
      y = ((v >> 8) & 255) + 2;
    const radius = v & 65536 ? 22 : 14;
    // Uneven bristles and stray droplets belong to the scoring mask too.
    function dab(cx, cy, r) {
      for (
        let row = Math.max(0, cy - r);
        row <= Math.min(side - 1, cy + r);
        row++
      ) {
        const span = Math.floor(Math.sqrt(r * r - (row - cy) ** 2));
        const end = row * side + Math.min(side - 1, cx + span);
        for (let k = row * side + Math.max(0, cx - span); k <= end; k++) {
          if (!paper[k] || wet[k] > step) continue;
          if (!claims[k]) {
            touched[size++] = k;
            claims[k] = id + 1;
          } else if (claims[k] !== id + 1) claims[k] = 255;
        }
      }
    }
    dab(x, y, radius);
    for (let j = 0; j < 6; j++) {
      const a = (x * 13 + y * 7 + j * 37) * 0.17;
      const d = radius + (j === 0 ? 5 : 0);
      dab(
        x + Math.round(Math.cos(a) * d),
        y + Math.round(Math.sin(a) * d),
        j === 0 ? 1 : 2,
      );
    }
  }
  // Overlap keeps its previous color. Iteration order never breaks ties.
  for (let j = 0; j < size; j++) {
    const k = touched[j],
      next = claims[k] - 1,
      old = owner[k] - 1;
    claims[k] = 0;
    if (next === 254 || old === next) continue;
    if (old >= 0) {
      counts[old]--;
      stolen[next]++;
    }
    counts[next]++;
    owner[k] = next + 1;
    wet[k] = step + rate;
  }
}

export function paintMask(w) {
  let m = masks.get(w);
  const n = w.bodies.length,
    stride = n * 3;
  if (!m) {
    m = {
      owner: new Uint8Array(paper.length),
      wet: new Uint16Array(paper.length),
      claims: new Uint8Array(paper.length),
      touched: new Uint32Array(paper.length),
      counts: Array(n).fill(0),
      stolen: Array(n).fill(0),
      step: 0,
    };
    masks.set(w, m);
  }
  while (m.step * stride < w.paint.length) {
    stamp(m, w.paint, m.step * stride, m.step);
    m.step++;
  }
  return m;
}

export function paintStep(w, fx) {
  const next = Math.min(samples, Math.floor(w.time * rate) + 1);
  if (w.paint.length >= next * w.bodies.length * 3) return;
  const row = w.bodies.map(encode).join("");
  w.paint += row.repeat(next - w.paint.length / row.length);
  const m = paintMask(w);
  for (const p of w.bodies) {
    const score = Math.round((m.counts[p.id] * 1000) / area);
    if (score > p.points && !(w.time < p.splash)) {
      p.splash = w.time + 0.15;
      fx("tick", p);
    }
    p.points = score;
    p.feat = Math.floor((m.stolen[p.id] * 100) / area);
  }
}

export function paintFrame(w, previousTime) {
  const stride = w.bodies.length * 3;
  // Full keyframes twice per second. Overlapping tails tolerate skipped draws.
  const start =
    Math.floor(previousTime * 2) === Math.floor(w.time * 2)
      ? Math.max(0, w.paint.length / stride - 6)
      : 0;
  return [start, w.paint.slice(start * stride)];
}
export function readPaint(w, frame) {
  const offset = frame.at(-2) * w.bodies.length * 3;
  if (offset > w.paint.length) return;
  const data = frame.at(-1);
  if (
    offset + data.length < w.paint.length ||
    !w.paint.startsWith(data.slice(0, w.paint.length - offset), offset)
  )
    masks.delete(w);
  w.paint = w.paint.slice(0, offset) + data;
}

export const coverage = (points) => (points / 10).toFixed(1) + "%";
export function drawPaint(w, c, colors) {
  const m = paintMask(w);
  if (!m.ctx) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    m.ctx = canvas.getContext("2d");
    m.image = m.ctx.createImageData(side, side);
    m.rgb = colors.map((color) =>
      color
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16)),
    );
  }
  if (m.drawn !== m.step) {
    const pixels = m.image.data;
    for (let k = 0; k < m.owner.length; k++) {
      const id = m.owner[k] - 1;
      if (id < 0) continue;
      const rgb = m.rgb[id];
      const fresh = m.wet[k] >= m.step;
      const edge = m.owner[k - side] !== id + 1 || m.owner[k - 1] !== id + 1;
      const shine = fresh ? (edge ? 0.85 : 0.22) : 0;
      for (let j = 0; j < 3; j++)
        pixels[k * 4 + j] = rgb[j] + (255 - rgb[j]) * shine;
      pixels[k * 4 + 3] = 255;
    }
    m.ctx.putImageData(m.image, 0, 0);
    m.drawn = m.step;
  }
  c.drawImage(m.ctx.canvas, -261, -261, 522, 522);
}
