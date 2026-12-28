// Draws Odd Duck's pool in 3D with WebGL: waves, caustics on the tiles,
// refraction, reflections, floating bodies and splashes. swell.js moves the
// water on the CPU, which costs little and lets the ducks and waves push each
// other. If any of this can't run, draw() returns false and the flat pool is
// drawn instead.
import { swell, body, float, tick } from "./swell.js";
import { build, names } from "./shapes.js";
import { news, toys } from "./pond.js";

const depth = 105, // Pool floor below the surface.
  rim = 13, // Top of the pool's edge above it.
  round = 40; // Corner radius.
const sun = [-0.42, -0.5, 0.757];
// Sunlight bends as it enters the water, then lands this far along the floor.
const bent = 1.33 * Math.sqrt(1 - (sun[0] ** 2 + sun[1] ** 2) / 1.33 ** 2);
const drift = [(-sun[0] / bent) * depth, (-sun[1] / bent) * depth];

const shared = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform mat4 uView;
uniform vec3 uEye;
uniform vec2 uSize, uCell, uDrift;
uniform float uTime;
uniform sampler2D uSwell;
const vec3 sun = vec3(${sun});
const float depth = ${depth}.;
vec3 sky(vec3 d) {
  // A bright bathroom: pale walls and ceiling, and one big window.
  vec3 c = mix(vec3(.78, .9, .92), vec3(.72, .9, 1.), smoothstep(.0, .75, d.z));
  vec2 w = d.xy / max(d.z, .05) - vec2(-.35, -.75);
  float pane = smoothstep(.5, .44, abs(w.x)) * smoothstep(.36, .3, abs(w.y)) * smoothstep(.02, .035, abs(w.x));
  return c + pane * vec3(1.1, 1.05, .95);
}
vec3 tone(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;
const programs = {
  // How light bunches up on the floor after passing through the waves.
  caustics: [
    `layout(location=0) in vec2 aUv;
out vec2 vFrom, vTo;
void main() {
  float l = textureLod(uSwell, aUv - vec2(uCell.x, 0), 0.).r, r = textureLod(uSwell, aUv + vec2(uCell.x, 0), 0.).r;
  float u = textureLod(uSwell, aUv - vec2(0, uCell.y), 0.).r, d = textureLod(uSwell, aUv + vec2(0, uCell.y), 0.).r;
  vec2 step2 = 2. * uCell * uSize;
  vec3 n = normalize(vec3((l - r) / step2.x * 3.4, (u - d) / step2.y * 3.4, 1.));
  vec3 ray = refract(-sun, n, 1. / 1.33);
  vFrom = aUv * uSize;
  vTo = vFrom + ray.xy / -ray.z * depth - uDrift;
  gl_Position = vec4(vTo / uSize * 2. - 1., 0, 1);
}`,
    `in vec2 vFrom, vTo;
out vec4 color;
void main() {
  vec2 a = dFdx(vFrom), b = dFdy(vFrom), c = dFdx(vTo), d = dFdy(vTo);
  float was = abs(a.x * b.y - a.y * b.x), now = abs(c.x * d.y - c.y * d.x);
  color = vec4(clamp(was / max(now, 1e-4), 0., 6.) * .2, 0, 0, 1);
}`,
  ],
  // Soft blobs of color where things float, for shadows and reflections.
  prints: [
    `layout(location=0) in vec2 aUv;
layout(location=1) in vec3 aSpot;
layout(location=2) in vec4 aTint;
out vec2 vUv;
out vec4 vTint;
void main() {
  vUv = aUv * 2. - 1.;
  vTint = aTint;
  gl_Position = vec4((aSpot.xy + vUv * aSpot.z) / uSize * 2. - 1., 0, 1);
}`,
    `in vec2 vUv;
in vec4 vTint;
out vec4 color;
void main() {
  float a = smoothstep(1., .35, length(vUv)) * vTint.a;
  color = vec4(vTint.rgb * a, a);
}`,
  ],
  water: [
    `layout(location=0) in vec2 aUv;
out vec3 vAt;
void main() {
  vAt = vec3(aUv * uSize, textureLod(uSwell, aUv, 0.).r);
  gl_Position = uView * vec4(vAt, 1);
}`,
    `in vec3 vAt;
out vec4 color;
uniform sampler2D uLight, uPrints;
vec3 tiles(vec2 p, vec3 base) {
  vec2 g = abs(fract(p / 52.) - .5) * 52.;
  float grout = smoothstep(22.6, 24.6, max(g.x, g.y));
  vec2 id = floor(p / 52.);
  float vary = fract(sin(dot(id, vec2(12.99, 78.23))) * 437.5) - .5;
  return mix(base * (1. + vary * .16), vec3(.86, .97, 1.), grout * .75);
}
void main() {
  vec2 uv = vAt.xy / uSize;
  float l = texture(uSwell, uv - vec2(uCell.x, 0)).r, r = texture(uSwell, uv + vec2(uCell.x, 0)).r;
  float u = texture(uSwell, uv - vec2(0, uCell.y)).r, d = texture(uSwell, uv + vec2(0, uCell.y)).r;
  vec2 slope = vec2(r - l, d - u) / (2. * uCell * uSize);
  // Ripples finer than the grid, always there but faint.
  vec2 p = vAt.xy;
  slope += .012 * vec2(sin(p.x * .11 + p.y * .05 + uTime * 1.7) + sin(p.x * .07 - p.y * .13 - uTime * 1.3),
    sin(p.y * .12 - p.x * .04 + uTime * 1.5) + sin(p.y * .06 + p.x * .1 + uTime * 1.1));
  vec3 n = normalize(vec3(-slope * 2.4, 1.));
  vec3 eye = normalize(vAt - uEye);
  // Follow the bent view ray to the floor or a wall of the pool.
  vec3 ray = refract(eye, n, 1. / 1.33);
  float down = (depth + vAt.z) / -ray.z;
  vec2 side = (mix(vec2(0), uSize, step(0., ray.xy)) - vAt.xy) / (ray.xy + 1e-5);
  float wall = min(side.x, side.y), t = min(down, max(wall, 0.));
  vec3 hit = vAt + ray * t;
  vec3 aqua = vec3(.1, .56, .8);
  float light = texture(uLight, clamp(hit.xy, vec2(24), uSize - 24.) / uSize).r * 5.;
  vec4 shade = texture(uPrints, (hit.xy - uDrift * (-hit.z / depth)) / uSize);
  vec3 floor_;
  if (wall < down) {
    floor_ = tiles(side.x < side.y ? vec2(hit.y, hit.z) : vec2(hit.x, hit.z), aqua) * (.6 + .24 * light);
  } else {
    floor_ = tiles(hit.xy, aqua) * (.22 + .82 * light) * (1. - .42 * shade.a);
    // The floor darkens a little where it meets the walls.
    vec2 e = min(hit.xy, uSize - hit.xy);
    floor_ *= .72 + .28 * smoothstep(0., 60., min(e.x, e.y));
  }
  vec3 c = floor_ * exp(-t * vec3(.0066, .0014, .0007));
  vec3 bounce = reflect(eye, n);
  bounce.z = max(bounce.z, .05);
  float edge = .03 + .97 * pow(1. - max(dot(-eye, n), 0.), 5.);
  vec3 above = sky(bounce);
  vec4 near = texture(uPrints, uv + bounce.xy / bounce.z * 17. / uSize);
  above = mix(above, near.rgb / max(near.a, .01), near.a * .9);
  c = mix(c, above, min(1., edge * 2.8 + near.a * .1));
  // Water beside a duck is darker under its curve.
  c *= 1. - .28 * texture(uPrints, uv).a;
  c += vec3(1., .96, .85) * (pow(max(dot(bounce, sun), 0.), 500.) * 2.4 + pow(max(dot(bounce, sun), 0.), 50.) * .12);
  float foam = texture(uSwell, uv).g;
  float fizz = .5 + .25 * (sin(p.x * .9 + sin(p.y * .7) * 2.) + sin(p.y * 1.1 + sin(p.x * .6) * 2.));
  c = mix(c, vec3(.95, 1., 1.), smoothstep(.12, .9, foam * (.55 + fizz * .8)) * .85);
  color = vec4(tone(c), 1);
}`,
  ],
  // The pool's white rim and inner walls. The page shows through around it.
  deck: [
    `layout(location=0) in vec3 aAt;
layout(location=1) in vec3 aNormal;
out vec3 vAt, vNormal;
void main() {
  vAt = aAt;
  vNormal = aNormal;
  gl_Position = uView * vec4(aAt, 1);
}`,
    `in vec3 vAt, vNormal;
out vec4 color;
float edge(vec2 p) {
  vec2 q = abs(p - uSize * .5) - uSize * .5 + ${round}.;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${round}.;
}
void main() {
  vec3 n = vNormal, c;
  vec3 eye = normalize(vAt - uEye);
  if (n.z > .5) {
    float d = edge(vAt.xy);
    if (d < 0.) discard;
    vec2 out_ = normalize(vec2(edge(vAt.xy + vec2(1, 0)) - d, edge(vAt.xy + vec2(0, 1)) - d) + 1e-5);
    if (d < 30.) {
      // Rounded porcelain.
      float bend = (d - 15.) / 15.;
      n = normalize(vec3(out_ * bend * abs(bend) * 1.5, 1.));
      c = vec3(.93, .95, .97) * (.5 + .5 * max(dot(n, sun), 0.)) + .12 * sky(reflect(eye, n));
      c += pow(max(dot(reflect(eye, n), sun), 0.), 90.) * .5;
    } else {
      // Past the rim is the page itself, under a soft shadow.
      float dark = .34 * smoothstep(42., 24., d + dot(out_, sun.xy) * 9.);
      color = vec4(vec3(.29, .17, .02) * dark, dark);
      return;
    }
  } else {
    vec2 uv = clamp(vAt.xy / uSize, .01, .99);
    float line = vAt.z - texture(uSwell, uv).r;
    float glow = sin(vAt.x * .07 + uTime * 1.3) * sin(vAt.y * .09 - uTime) * .05;
    c = vec3(.78, .9, .95) * (.62 + .3 * max(dot(n, sun), 0.) + glow);
    c = mix(c, vec3(.4, .75, .85), smoothstep(5., 0., line) * .7);
  }
  color = vec4(tone(c), 1);
}`,
  ],
  // Everything that floats, and the drops it throws.
  things: [
    `layout(location=0) in vec3 aAt;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor;
layout(location=3) in vec4 aRow0;
layout(location=4) in vec4 aRow1;
layout(location=5) in vec4 aRow2;
layout(location=6) in vec4 aTint;
out vec3 vAt, vNormal, vColor;
out float vAlpha;
void main() {
  vec4 at = vec4(aAt, 1);
  vAt = vec3(dot(aRow0, at), dot(aRow1, at), dot(aRow2, at));
  vNormal = vec3(dot(aRow0.xyz, aNormal), dot(aRow1.xyz, aNormal), dot(aRow2.xyz, aNormal));
  vColor = mix(aColor.rgb, aTint.rgb, aColor.a);
  vAlpha = aTint.a;
  gl_Position = uView * vec4(vAt, 1);
}`,
    `in vec3 vAt, vNormal, vColor;
in float vAlpha;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal), eye = normalize(vAt - uEye);
  float sunny = max(dot(n, sun) * .8 + .2, 0.);
  float up = n.z * .5 + .5;
  vec3 c = vColor * (sunny * vec3(.86, .82, .74) + mix(vec3(.3, .42, .47), vec3(.4, .4, .4), up));
  // Soft vinyl: a broad shine, a sharp glint and a pale outline.
  vec3 bounce = reflect(eye, n);
  float rimlight = pow(1. - max(dot(-eye, n), 0.), 3.);
  c += pow(max(dot(bounce, sun), 0.), 38.) * .42 + rimlight * .16 * sky(bounce);
  float a = vAlpha;
  float under = texture(uSwell, clamp(vAt.xy / uSize, 0., 1.)).r - vAt.z;
  if (under > 0.) {
    c = mix(c * vec3(.55, .88, .95), vec3(.04, .4, .6), 1. - exp(-under * .045));
    a *= .82 * exp(-under * .035);
  } else {
    c *= mix(.72, 1., smoothstep(0., 8., -under));
    c = mix(c, vec3(.85, .98, 1.), smoothstep(1.3, .3, -under) * .55);
  }
  color = vec4(tone(c), a);
}`,
  ],
};

const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const yellow = [1, 0.62, 0.02];
const toyTints = { boat: [0.85, 0.06, 0.04], ball: [1, 0.6, 0.6], octopus: [0.36, 0.12, 0.95], sponge: [1, 0.34, 0.07], whale: [0.03, 0.12, 0.6] };

let stage, broken = false;
const meshes = {};

function open() {
  const canvas = document.createElement("canvas");
  canvas.className = "od-water";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("No WebGL 2");
  // The page falls back to the flat pool, which needs nothing from here.
  canvas.addEventListener("webglcontextlost", () => {
    broken = true;
    canvas.hidden = true;
  });
  const compiled = Object.entries(programs).map(([name, sources]) => {
    const program = gl.createProgram();
    sources.forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader, shared + source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    return [name, program];
  });
  const use = {};
  for (const [name, program] of compiled) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(name + ": " + (gl.getProgramInfoLog(program) || gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join("\n")));
    const at = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const key = gl.getActiveUniform(program, i).name;
      at[key] = gl.getUniformLocation(program, key);
    }
    use[name] = { program, at };
  }
  const array = (data, index) => {
    const type = index ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
    const buffer = gl.createBuffer();
    gl.bindBuffer(type, buffer);
    if (data) gl.bufferData(type, data, gl.STATIC_DRAW);
    return buffer;
  };
  const layout = (sizes, first = 0, perThing = 0) => {
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    let offset = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(first + i, perThing);
      offset += size * 4;
    });
  };
  const vao = (make) => {
    const it = gl.createVertexArray();
    gl.bindVertexArray(it);
    const rest = make();
    gl.bindVertexArray(null);
    return { vao: it, ...rest };
  };
  const things = names.map((name) => {
    const { points, faces } = (meshes[name] ??= build(name));
    return [name, vao(() => {
      array(points);
      layout([3, 3, 4]);
      const each = array();
      layout([4, 4, 4, 4], 3, 1);
      array(faces, true);
      return { each, count: faces.length };
    })];
  });
  const prints = vao(() => {
    array(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    layout([2]);
    const each = array();
    layout([3, 4], 1, 1);
    return { each };
  });
  // Finer steps of light where the device can draw them.
  const fine = gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float") ? gl.RGBA16F : gl.RGBA8;
  const target = (width, height, format = gl.RGBA8) => {
    const texture = gl.createTexture(), frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    smooth();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { texture, frame, width, height };
  };
  function smooth() {
    for (const [key, value] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]])
      gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + key], gl[value]);
  }
  return { canvas, gl, fine, use, things: Object.fromEntries(things), prints, target, smooth, array, layout, vao, pools: {} };
}

// What depends on the pool's size: its grid, its deck and its textures.
function dig(stage, width, height) {
  const { gl, array, layout, vao, target, smooth } = stage;
  const water = swell(width, height);
  const { nx, ny } = water;
  const grid = vao(() => {
    const points = new Float32Array((nx + 1) * (ny + 1) * 2), faces = new Uint32Array(nx * ny * 6);
    for (let j = 0, k = 0, f = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++, k++) {
        points.set([i / nx, j / ny], k * 2);
        if (i < nx && j < ny) {
          faces.set([k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1], f);
          f += 6;
        }
      }
    array(points);
    layout([2]);
    array(faces, true);
    return { count: faces.length };
  });
  const deck = vao(() => {
    const out = [];
    const far = 2500;
    const face = (n, a, b, c, d) => [a, b, c, a, c, d].forEach((p) => out.push(...p, ...n));
    face([0, 0, 1], [-far, -far, rim], [width + far, -far, rim], [width + far, height + far, rim], [-far, height + far, rim]);
    // The walls follow the rounded corners, tucked just under the rim.
    const loop = [];
    for (let i = 0; i < 40; i++) {
      const corner = Math.floor(i / 10), a = ((corner + (i % 10) / 9) * Math.PI) / 2;
      const cx = corner === 0 || corner === 3 ? width - round : round, cy = corner < 2 ? height - round : round;
      loop.push([cx + Math.cos(a) * (round + 2), cy + Math.sin(a) * (round + 2), -Math.cos(a), -Math.sin(a)]);
    }
    loop.forEach(([x, y, u, v], i) => {
      const [x2, y2] = loop[(i + 1) % 40];
      face([u, v, 0], [x, y, rim], [x2, y2, rim], [x2, y2, -40], [x, y, -40]);
    });
    array(new Float32Array(out));
    layout([3, 3]);
    return { count: out.length / 6 };
  });
  const heights = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, heights);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, nx, ny);
  smooth();
  return {
    width, height, water, grid, deck, heights,
    packed: new Float32Array(nx * ny * 2),
    light: target(Math.round(width * 0.8), Math.round(height * 0.8), stage.fine),
    prints: target(Math.round(width / 5), Math.round(height / 5)),
    ...aim(width, height),
  };
}

// A tilted camera that fits the whole pool in a picture of the same shape. The
// square pool on phones is seen from higher up, so its ducks stay big.
function aim(width, height) {
  const angle = width === height ? 1.24 : 1.13, away = 4 * width, near = away * 0.6, far = away * 1.7;
  const c = Math.cos(angle), s = Math.sin(angle);
  const eye = [width / 2, height / 2 + away * c, away * s];
  const see = (x, y, z) => {
    const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2];
    const deep = -dy * c - dz * s;
    return [dx / deep / (width / height), (-dy * s + dz * c) / deep, deep];
  };
  const seen = [];
  for (const x of [-46, width + 46]) for (const [y, z] of [[-34, rim], [34, 44], [height + 40, rim]]) seen.push(see(x, y, z));
  const [x0, x1, y0, y1] = [0, 1].flatMap((i) => [Math.min(...seen.map((p) => p[i])), Math.max(...seen.map((p) => p[i]))]);
  const zoom = Math.min(2 / (x1 - x0), 2 / (y1 - y0)), lift = (-(y0 + y1) / 2) * zoom;
  const row = (kx, ky, kz) => [kx, ky, kz, -kx * eye[0] - ky * eye[1] - kz * eye[2]];
  const deep = row(0, -c, -s);
  const rows = [
    row(zoom / (width / height), 0, 0),
    row(0, -s * zoom, c * zoom).map((n, i) => n + deep[i] * lift),
    deep.map((n, i) => (n * (far + near)) / (far - near) - (i === 3 ? (2 * far * near) / (far - near) : 0)),
    deep,
  ];
  return {
    eye,
    view: new Float32Array([0, 1, 2, 3].flatMap((i) => rows.map((r) => r[i]))),
    place(x, y, z = 0) {
      const [a, b] = see(x, y, z);
      return [((a * zoom + 1) / 2) * width, ((1 - b * zoom - lift) / 2) * height];
    },
  };
}

// Sharpness adjusts to the device, and a device that still can't keep up gets
// the flat pool from then on.
const sharpness = [1, 0.75, 0.55];
let level = 0;

export function water(world, colors) {
  if (broken) return null;
  let pool;
  try {
    stage ??= open();
    pool = stage.pools[world.width] ??= dig(stage, world.width, world.height);
  } catch (error) {
    console.warn("Odd Duck is using its flat pool.", error);
    broken = true;
    stage?.canvas.remove();
    return null;
  }
  const { canvas, gl, use, things } = stage;
  const { water, width, height } = pool;
  for (const field of [water.h, water.v, water.foam]) field.fill(0);
  const tints = colors.map(linear);
  const floats = world.ducks.map((d) => Object.assign(body(d.x, d.y, 25), { lunge: d.lunge, sunk: d.sunk }));
  const baubles = world.toys.map((t, i) => Object.assign(body(t.x, t.y, 31, 1.1), { face: [-0.35, 0, 0, 0.3, 0.25][i] }));
  let drops = [],
    crumbs = world.hands.map((h) => h.crumb[2]),
    heard = world.news[2],
    last = 0,
    debt = 0,
    slow = 0,
    frames = 0,
    clock = 0;
  const lists = Object.fromEntries(names.map((name) => [name, []]));

  function splash(x, y, big) {
    water.push(x, y, 34, -7 * big, 1.1 * big);
    for (let i = 0; i < 16 * big; i++) {
      const a = Math.random() * Math.PI * 2, out = (30 + Math.random() * 75) * big;
      drops.push([x + Math.cos(a) * 15, y + Math.sin(a) * 15, 4, Math.cos(a) * out, Math.sin(a) * out, (90 + Math.random() * 110) * Math.sqrt(big), 1.4 + Math.random() * 2.4]);
    }
  }
  // Notices what just happened from what anyone can see, so it works the same
  // on the hosting screen and on phones that only watch.
  function notice() {
    const t = world.time;
    world.ducks.forEach((d, i) => {
      const b = floats[i];
      if (d.lunge > b.lunge) b.landing = d.lunge + 0.36;
      if (d.sunk > b.sunk && t - d.sunk < 1) splash(d.x, d.y, 1.5);
      b.lunge = d.lunge;
      b.sunk = d.sunk;
      if (b.landing && t > b.landing) {
        b.landing = 0;
        splash(d.x, d.y, 0.8);
      }
    });
    if (world.news[2] > heard && world.news[0] === news.toy) {
      const b = baubles[world.news[1]];
      b.rise += 150;
      b.dr += 7;
      splash(b.x, b.y, 1);
    }
    heard = world.news[2];
    world.hands.forEach(({ crumb: [x, y, at] }, i) => {
      if (at > crumbs[i]) water.push(x, y, 26, -3, 0.4);
      crumbs[i] = at;
    });
  }
  // The rules let ducks overlap. Here they nudge apart a little, and off the
  // toys, so no two solid things share a spot.
  function part(dt) {
    const push = floats.map(() => [0, 0]);
    const shove = (i, x, y, room, share) => {
      const dx = floats[i].to[0] - x, dy = floats[i].to[1] - y, away = Math.hypot(dx, dy);
      if (away >= room) return;
      const k = ((room - away) * share) / (away || 1);
      push[i][0] += away ? dx * k : Math.cos(i) * room * share;
      push[i][1] += away ? dy * k : Math.sin(i) * room * share;
    };
    const up = world.ducks.flatMap((d, i) => (d.sunk > -9 || (world.done && d.who < 0) ? [] : [i]));
    for (const i of up) {
      for (const j of up) if (i !== j) shove(i, ...floats[j].to, 42, 0.5);
      for (const toy of world.toys) shove(i, toy.x, toy.y, 54, 1);
    }
    const ease = 1 - Math.exp(-dt * 7);
    floats.forEach((b, i) => {
      const [x, y] = push[i], most = Math.min(1, 20 / (Math.hypot(x, y) || 1));
      b.aside ??= [0, 0];
      b.aside[0] += (x * most - b.aside[0]) * ease;
      b.aside[1] += (y * most - b.aside[1]) * ease;
    });
  }
  function move(dt, direct) {
    const follow = direct ? 1 : 1 - Math.exp(-dt * 16);
    world.toys.forEach((toy, i) => Object.assign(baubles[i], { x: toy.x, y: toy.y }));
    const ticks = Math.floor((debt += dt) / tick);
    debt -= ticks * tick;
    world.ducks.forEach((d, i) => {
      const b = floats[i];
      const [x, y] = b.to ?? [d.x, d.y];
      const jump = Math.hypot(d.x - x, d.y - y) > 90;
      b.to = jump ? [d.x, d.y] : [x + (d.x - x) * follow, y + (d.y - y) * follow];
      if (jump) [b.x, b.y] = b.to;
      const turn = Math.atan2(Math.sin(d.face - b.face), Math.cos(d.face - b.face));
      b.face += jump || !clock ? turn : turn * follow;
    });
    if (ticks) part(dt);
    for (let k = 1; k <= ticks; k++) {
      for (let i = 0; i < floats.length; i++) {
        const b = floats[i], d = world.ducks[i];
        const x = Math.max(24, Math.min(width - 24, b.to[0] + b.aside[0])), y = Math.max(24, Math.min(height - 24, b.to[1] + b.aside[1]));
        b.x += (x - b.x) / (ticks - k + 1);
        b.y += (y - b.y) / (ticks - k + 1);
        const age = world.time - d.lunge;
        b.hop = age >= 0 && age < 0.36 ? Math.sin((age / 0.36) * Math.PI) * 26 : 0;
        b.weight = d.sunk > -9 || (world.done && d.who < 0) ? Math.max(0, b.weight - tick * 2) : 1;
        // Every swimmer kicks, so moving ducks leave the same small wake.
        if (d.moving) b.dr += Math.sin(clock * 13 + i * 1.7) * 9 * tick;
        float(water, b, tick, b.hop);
      }
      for (const b of baubles) float(water, b);
      // A tap somewhere keeps the pool from ever going glassy.
      if (Math.random() < tick * 3) water.push(Math.random() * width, Math.random() * height, 30 + Math.random() * 30, -0.7);
      water.step();
      clock += tick;
    }
    drops = drops.filter((d) => {
      d[5] -= 420 * dt;
      for (let i = 0; i < 3; i++) d[i] += d[i + 3] * dt;
      if (d[2] > 0) return true;
      if (d[0] > 0 && d[1] > 0 && d[0] < width && d[1] < height) water.push(d[0], d[1], 11, -d[6] * 0.7, 0.18);
      return false;
    });
  }

  // Adds one thing to draw: where it is, how it's turned, its size and color.
  function put(name, x, y, z, face, pitch, roll, size, tint, alpha = 1) {
    const cf = Math.cos(face), sf = Math.sin(face), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    // Forward, sideways and up, after turning, then pitching, then rolling.
    lists[name].push(
      cf * cp * size, (-sf * cr - cf * sp * sr) * size, (sf * sr - cf * sp * cr) * size, x,
      sf * cp * size, (cf * cr - sf * sp * sr) * size, (-cf * sr - sf * sp * cr) * size, y,
      sp * size, cp * sr * size, cp * cr * size, z,
      ...tint, alpha,
    );
  }
  function arrange() {
    const { time: t, done } = world;
    const spots = [];
    for (const list of Object.values(lists)) list.length = 0;
    baubles.forEach((b, i) => {
      // The boat leans, which turns its sails to the camera.
      put(toys[i], b.x, b.y, b.z, b.face + Math.sin(clock * 0.5 + i) * 0.09, b.pitch, b.roll + (i ? 0 : 0.5), 1.1, yellow);
      spots.push(b.x, b.y, 44, ...toyTints[toys[i]], 0.95);
    });
    const pop = done ? Math.min(1, (t - done.at) / 0.3) : 0;
    world.ducks.forEach((d, i) => {
      const b = floats[i], known = d.who >= 0, out = d.sunk > -9;
      const age = out ? t - d.sunk : -1, stay = known ? 2.2 : 1.1;
      // A dunked duck rolls over, then goes under. At the end the crowd
      // dives and everyone's own duck stays up.
      let under = 0;
      if (done ? !known : out && age > stay - 0.6) under = done ? pop : Math.min(1, (age - stay + 0.6) / 0.6);
      if (under >= 1) return;
      const over = out ? Math.min(1, age / 0.35) * Math.PI : 0;
      const size = done && known ? 1 + 0.35 * pop : 1;
      const z = b.z + b.hop + (out ? 9 : 0) * Math.min(1, age / 0.35) - under * 75;
      put("duck", b.x, b.y, z, b.face, b.pitch, b.roll + over, size, known ? tints[d.who] : yellow, 1);
      spots.push(b.x, b.y, 33 * size, ...(known ? tints[d.who] : yellow), (1 - under) * (1 - b.hop / 60));
    });
    world.hands.forEach(({ crumb: [x, y, at] }) => {
      const age = t - at;
      if (age < 0 || age > 3) return;
      for (let i = 0; i < 7; i++) {
        const u = x + Math.cos(i * 2.4) * 11 * Math.sqrt(i), v = y + Math.sin(i * 2.4) * 11 * Math.sqrt(i);
        put("bread", u, v, water.at(u, v) + Math.max(0, 1 - age * 4) * 40, i * 2, Math.sin(clock * 3 + i) * 0.12, 0, 1 - age / 4, yellow);
      }
    });
    for (const [x, y, z, , , , size] of drops) put("drop", x, y, z, 0, 0, 0, size, yellow, 0.85);
    return spots;
  }

  function render(spots) {
    const box = canvas.parentNode;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / Math.max(1, box.clientWidth * box.clientHeight))) * sharpness[level];
    const w = Math.max(1, Math.round(box.clientWidth * scale)), h = Math.max(1, Math.round(box.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const start = (name) => {
      const { program, at } = use[name];
      gl.useProgram(program);
      gl.uniformMatrix4fv(at.uView ?? null, false, pool.view);
      gl.uniform3fv(at.uEye ?? null, pool.eye);
      gl.uniform2f(at.uSize ?? null, width, height);
      gl.uniform2f(at.uCell ?? null, 1 / water.nx, 1 / water.ny);
      gl.uniform2fv(at.uDrift ?? null, drift);
      gl.uniform1f(at.uTime ?? null, clock);
      gl.uniform1i(at.uSwell ?? null, 0);
      gl.uniform1i(at.uLight ?? null, 1);
      gl.uniform1i(at.uPrints ?? null, 2);
    };
    const fill = (buffer, data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
    };
    const { h: high, foam } = water, { packed } = pool;
    for (let i = 0; i < high.length; i++) {
      packed[i * 2] = high[i];
      packed[i * 2 + 1] = foam[i];
    }
    // Nothing may be bound for reading while it is drawn to.
    for (const unit of [1, 2]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pool.heights);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, water.nx, water.ny, gl.RG, gl.FLOAT, packed);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pool.light.frame);
    gl.viewport(0, 0, pool.light.width, pool.light.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE);
    start("caustics");
    gl.bindVertexArray(pool.grid.vao);
    gl.drawElements(gl.TRIANGLES, pool.grid.count, gl.UNSIGNED_INT, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, pool.prints.frame);
    gl.viewport(0, 0, pool.prints.width, pool.prints.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    start("prints");
    gl.bindVertexArray(stage.prints.vao);
    fill(stage.prints.each, spots);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spots.length / 7);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pool.light.texture);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, pool.prints.texture);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    start("deck");
    gl.bindVertexArray(pool.deck.vao);
    gl.drawArrays(gl.TRIANGLES, 0, pool.deck.count);
    // The water leaves no depth behind, so what's just under it shows through.
    gl.depthMask(false);
    start("water");
    gl.bindVertexArray(pool.grid.vao);
    gl.drawElements(gl.TRIANGLES, pool.grid.count, gl.UNSIGNED_INT, 0);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    start("things");
    for (const name of names) {
      if (!lists[name].length) continue;
      gl.bindVertexArray(things[name].vao);
      fill(things[name].each, lists[name]);
      gl.drawElementsInstanced(gl.TRIANGLES, things[name].count, gl.UNSIGNED_INT, 0, lists[name].length / 16);
    }
    gl.bindVertexArray(null);
  }

  return {
    canvas,
    place: pool.place,
    // `direct` is false on phones that follow another device's picture.
    draw(direct) {
      if (broken || !canvas.parentNode) return false;
      const now = performance.now(), gap = last ? now - last : 16;
      last = now;
      // Judge speed on steady play, not on the first frames or a hidden tab.
      if (++frames > 40 && gap < 400) slow += (gap - slow) * 0.03;
      else slow = 16;
      if (slow > 27) {
        if (level < sharpness.length - 1) level++;
        else if (slow > 40) {
          broken = true;
          canvas.remove();
          return false;
        }
        frames = 0;
      }
      notice();
      move(Math.min(0.05, gap / 1000), direct);
      render(arrange());
      return true;
    },
  };
}
