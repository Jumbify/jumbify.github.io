import { racing, raceScore } from "./racing.js";
import { kartScene } from "./karts.js";
import { createView, guide } from "./rush-camera.js";
import { trace, onRamp } from "./levels.js";
import * as T from "../vendor/three.min.js";
import { coverage, drawPaint } from "./paint.js";
import { soloBoard } from "./festival.js";
import { stations } from "./stations.js";
import { scenery } from "./scenery.js";
import { events } from "./rush.js";
import {
  crests,
  jumping,
  swimming,
  protectedLanding,
  stormStart,
} from "./tide.js";

// Orthographic cameras stay north-up so stick directions never rotate.
// The world stays in simulation units. Only bear models use toy-scale units.
export function splash(canvas, world, palette, me) {
  const surface = document.createElement("canvas");
  const context = surface.getContext("webgl2", {
    antialias: true,
    alpha: false,
  });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({
    canvas: surface,
    context,
    antialias: true,
  });
  const size = canvas.clientWidth > 520 ? 1024 : 640;
  renderer.setSize(size, size, false);
  const tau = Math.PI * 2,
    camera = new T.OrthographicCamera(-320, 320, 320, -320, 1, 2000);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const view = createView(world, me, reduced);
  const { tilt, map: level } = view;
  camera.position.set(0, 1000 * tilt, 1000 * Math.sqrt(1 - tilt * tilt));
  camera.lookAt(0, 0, 0);
  const scene = new T.Scene(),
    root = scene,
    actors = [];

  let seed = 243;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sphere = new T.SphereGeometry(1, 16, 12);
  const materials = new Map();
  function mat(color, lit = false) {
    let k = color + lit;
    if (!materials.has(k))
      materials.set(
        k,
        lit
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshStandardMaterial({ color, roughness: 0.65 }),
      );
    return materials.get(k);
  }
  function add(o, x, y, z, parent = root) {
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function mesh(g, col, x, y, z, p, lit = false) {
    let o = add(new T.Mesh(g, mat(col, lit)), x, y, z, p);
    return o;
  }
  function ball(x, y, z, a, b, c, col, p, lit = false) {
    let o = mesh(sphere, col, x, y, z, p, lit);
    o.scale.set(a, b, c);
    return o;
  }
  function box(x, y, z, w, h, d, col, rad = 0.1, p, lit = false) {
    return mesh(
      new T.RoundedBoxGeometry(w, h, d, 2, rad),
      col,
      x,
      y,
      z,
      p,
      lit,
    );
  }
  function drum(x, y, z, r, h, col, n = 80, p, lit = false) {
    return mesh(new T.CylinderGeometry(r, r, h, n), col, x, y, z, p, lit);
  }
  function ring(x, y, z, r, d, col, p, lit = false) {
    let o = mesh(new T.TorusGeometry(r, d, 6, 32), col, x, y, z, p, lit);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  function around(n, r, fn, start = 0) {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n + start;
      fn(Math.sin(a) * r, Math.cos(a) * r, a, i);
    }
  }
  function blobShadow(x, z, r, parent = root) {
    const m = new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    });
    const o = add(
      new T.Mesh(new T.PlaneGeometry(2 * r, 2 * r), m),
      x,
      0.033,
      z,
      parent,
    );
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  const shadowMap = (() => {
    let c = document.createElement("canvas");
    c.width = c.height = 64;
    let k = c.getContext("2d"),
      g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#0f1b38");
    g.addColorStop(1, "#0f1b3800");
    k.fillStyle = g;
    k.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  function player(x, z, i) {
    const base = add(new T.Group(), x, 0, z),
      body = add(new T.Group(), 0, 0, 0, base),
      color = palette[i];
    base.scale.setScalar(34);
    blobShadow(0, 0, 1.12, base);
    let feet = [];
    for (let s of [-1, 1]) {
      feet.push(ball(s * 0.27, 0.19, 0.07, 0.22, 0.175, 0.29, "#273052", body));
      ball(s * 0.62, 0.65, 0, 0.17, 0.235, 0.18, color, body).rotation.z =
        s * 0.32;
    }
    ball(0, 0.88, 0, 0.68, 0.74, 0.63, color, body);
    ball(0, 0.87, 0.37, 0.536, 0.486, 0.31, "#fff5dc", body);
    for (let s of [-1, 1]) {
      ball(s * 0.189, 0.965, 0.659, 0.058, 0.096, 0.046, "#18213b", body);
      ball(s * 0.327, 0.829, 0.611, 0.073, 0.04, 0.031, "#ff9c87", body);
      ball(s * 0.4, 1.418, -0.01, 0.203, 0.224, 0.186, color, body);
    }
    const smile = mesh(
      new T.TorusGeometry(0.076, 0.018, 6, 16, Math.PI),
      "#32273b",
      0,
      0.837,
      0.683,
      body,
    );
    smile.rotation.z = Math.PI;
    actors[i] = { body, base, feet };
  }
  const board = soloBoard(world.round);
  const kit = {
    scene,
    level,
    palette,
    me,
    tilt,
    reduced,
    add,
    mesh,
    ball,
    box,
    drum,
    ring,
    around,
    rand,
    player,
    actors,
  };
  const race = racing(world.round) ? kartScene(world, kit) : null;
  const crown = add(new T.Group(), 0, 0, 0);
  crown.scale.setScalar(38);
  drum(0, 0.08, 0, 0.46, 0.23, "#ffac10", 32, crown);
  ring(0, 0.004, 0, 0.44, 0.055, "#ffe249", crown);
  around(6, 0.34, (x, z, a) => {
    const o = mesh(
      new T.ConeGeometry(0.216, 0.56, 4),
      "#ffca18",
      x,
      0.31,
      z,
      crown,
    );
    o.rotation.y = a;
    o.rotateX(0.26);
    ball(x * 1.24, 0.59, z * 1.24, 0.073, 0.073, 0.073, "#ffdf49", crown);
  });
  ball(0, 0.12, 0.473, 0.09, 0.1, 0.045, "#ff5257", crown);
  if (!race) add(new T.DirectionalLight("#fff0d8", 2.4), -6, 12, 6);
  if (!race) scene.add(new T.HemisphereLight("#fffaff", "#ffc0ab", 1.85));
  if (!race) scene.background = new T.Color("#35cfdf");
  const station = board && stations(world, kit);
  const ink = world.round === 3,
    tide = world.round === 9;
  crown.visible = world.round === 6;
  if (!board && !race) for (const p of world.bodies) player(p.x, p.y, p.id);

  const raft = add(new T.Group(), 0, 0, 0);
  const water = add(new T.Group(), 0, -40, 0);
  let stage;
  if (ink) studio();
  else if (tide) dock();
  else if (world.round === 6) garden();
  else if (!board && !race) stage = scenery(world, kit);

  if (level) {
    const trim = {
      1: "#fffcea",
      2: "#ff83df",
      3: "#fff7e6",
      4: "#45faff",
      5: "#ffc659",
      6: "#46ab56",
      7: "#ffaccb",
      8: "#ff4c51",
      10: "#cf5d43",
      14: "#ebffff",
      15: "#ffaa43",
    }[world.round];
    for (const { x, y, u, v, length } of level.edges) {
      const count = Math.ceil(length / 43);
      for (let i = 0; i < count; i++) {
        const f = (i + 0.5) / count;
        const col = world.round === 8 && i % 2 ? "#fffdf0" : trim;
        const bx = x + (u - x) * f,
          bz = y + (v - y) * f;
        box(bx, -12, bz, length / count + 1, 30, 13, col, 3).rotation.y =
          Math.atan2(y - v, u - x);
        if (world.round === 2 || world.round === 7)
          ball(bx, 4, bz, 9, 7, 9, i % 2 ? "#ffea64" : "#fff9e4");
      }
    }
    for (const [x, z, a, b] of level.walls) {
      const color = {
        1: "#a6daff",
        5: "#ce7540",
        6: "#319057",
        8: "#64b25b",
        15: "#593751",
      }[world.round];
      box(x, 12, z, 2 * a, 24, 2 * b, color, 8);
      const count = Math.max(1, Math.round(a / 18));
      for (let i = 0; i < count; i++) {
        const bx = x - a + ((2 * i + 1) * a) / count;
        if (world.round === 5) box(bx, 25, z, 7, 3, 2 * b, "#fff0bc", 1);
        else
          ball(
            bx,
            23,
            z,
            a / count,
            10,
            b,
            world.round === 1
              ? "white"
              : world.round === 15
                ? "#8d5060"
                : "#7aca63",
          );
      }
    }
    for (const [x, z] of level.ramps) {
      for (const s of [-1, 1]) {
        box(x + s * 28, 3, z, 5, 7, 48, "#fff8df", 2);
        box(x, 3, z + s * 22, 52, 6, 4, "#ffc333", 2);
      }
    }
  }
  function garden() {
    scene.background = new T.Color("#99ddbc");
    for (const s of [-1, 1]) {
      for (const z of [-184, 188]) {
        const x = (level.width + 37) * s;
        drum(x, -9, z, 34, 94, "#fff1cd", 12);
        drum(x, 31, z, 38, 11, "#ffc65c", 12);
        mesh(new T.ConeGeometry(42, 72, 12), "#9351c9", x, 71, z);
        ball(x, 110, z, 7, 7, 7, "#ffcf34");
        box(x, 6, z + 33, 12, 24, 4, "#593567", 2);
      }
    }
    around(24, level.width + 100, (x, z, a, i) => {
      if (Math.abs(x) > 215 && Math.abs(z) > 120) return;
      ball(x, -33, z, 59, 52, 58, i % 2 ? "#48ba85" : "#61c589");
      ball(x - 14, -6, z, 32, 30, 32, "#9bde79");
    });
  }

  function studio() {
    scene.background = new T.Color("#ecaa74");
    for (let j = -7; j <= 7; j++)
      box(0, -52, j * 60, 700, 12, 59, j % 2 ? "#ea9d6f" : "#ffc48c", 3);

    const paints = [
      "#ff646c",
      "#3988ff",
      "#ffd342",
      "#22bf98",
      "#be66fc",
      "#ff7946",
    ];
    paints.forEach((color, i) => {
      const x = (i % 2 ? 1 : -1) * (i < 2 ? 207 : 297),
        z = [-253, -253, -86, 95, 139, -161][i];
      drum(x, -22, z, 29, 44, "#fff3db", 24);
      drum(x, -19, z, 30, 23, color, 24);
      drum(x, 0, z, 27, 4, color, 24);
      ring(x, 2, z, 28, 3, "#ffffff");
      for (let j = 0; j < 5; j++) {
        const a = i + j * 0.7;
        ball(
          x + Math.cos(a) * 40,
          -44,
          z + Math.sin(a) * 44,
          3 + j,
          2,
          4 + j,
          color,
        );
      }
    });
    for (const s of [-1, 1]) {
      const brush = add(new T.Group(), s * 188, -23, 277);
      brush.rotation.y = s > 0 ? 0.89 : Math.PI - 0.89;
      drum(0, 0, 0, 8, 125, "#38416c", 12, brush).rotation.z = Math.PI / 2;
      box(68, 0, 0, 35, 16, 37, "#dbdbe8", 3, brush);
      box(103, 0, 0, 39, 13, 36, s < 0 ? "#fc527c" : "#26aed4", 5, brush);
    }
  }
  function dock() {
    // Striped floats, mooring posts and pennants frame the playable disk.
    drum(0, -20, 0, 271, 27, "#ff543e", 80, raft);
    drum(0, -6, 0, 269, 10, "#fff5da", 80, raft);
    around(42, 267, (x, z, a, i) => {
      box(
        x,
        1,
        z,
        39.6,
        12,
        14,
        i % 2 ? "#ff5546" : "#fff7de",
        4,
        raft,
      ).rotation.y = a;
    });
    for (const s of [-1, 1]) {
      for (const z of [-160, 160]) {
        const x = s * 279;
        drum(x, -20, z, 10, 60, "#93542d");
        ring(x, 6, z, 14, 5, "#ff5336");
        ring(x, -4, z, 14, 4, "white");
      }
      drum(196 * s, -5, -274, 3, 110, "#985f40");
    }
    for (let i = -5; i <= 5; i++) {
      const flag = mesh(
        new T.ConeGeometry(18, 31, 3),
        i % 2 ? "#fff5da" : "#ff5336",
        i * 35,
        14 + i * i,
        -274,
      );
      flag.rotation.z = Math.PI;
    }

    for (let i = 0; i < 85; i++) {
      const x = rand() * 680 - 340,
        z = rand() * 810 - 405;
      if (Math.hypot(x, z) > 180)
        ball(x, 0, z, 6 + rand() * 20, 1, 2, "#a3f8f6", water, true);
    }
  }

  // Keep the foam behind the scoring line so the leading edge stays precise.
  const foam = Array.from({ length: tide ? 88 : 0 }, () => ({
    radius: 2 + rand() * 4,
    offset: 6 + rand() * 15,
  }));
  const transform = new T.Matrix4();
  let bubbles;
  if (tide) {
    bubbles = new T.InstancedMesh(sphere, mat("#faffff"), 2 * foam.length);
    bubbles.frustumCulled = false;
    scene.add(bubbles);
  }
  function wave(t, { r, direction, line: v, storm, sign }) {
    d.save();
    d.beginPath();
    d.rect(-260, -260, 520, 520);
    if (!direction) {
      d.moveTo(Math.max(0, r), 0);
      d.arc(0, 0, Math.max(0, r), 0, tau);
    } else if (direction === 1) d.rect(-260 * sign, -260, v + 260 * sign, 520);
    else d.rect(-260, -260 * sign, 520, v + 260 * sign);
    d.fillStyle = storm && direction === 2 ? "#9448ff91" : "#00bff296";
    d.fill("evenodd");
    d.restore();

    foam.forEach(({ radius, offset }, index) => {
      const f = index / foam.length,
        a = tau * f,
        along = (f - 0.5) * 520;
      const x = !direction
        ? Math.cos(a) * (r + offset)
        : direction === 1
          ? v + sign * offset
          : along;
      const z = !direction
        ? Math.sin(a) * (r + offset)
        : direction === 2
          ? v + sign * offset
          : along;
      if (r <= 0 || Math.hypot(x, z) >= world.radius - 3) return;
      transform.makeScale(radius, radius, radius);
      transform.setPosition(
        x,
        3 + (reduced ? 0 : 2 * Math.sin(t * 12 + index)),
        z,
      );
      bubbles.setMatrixAt(bubbles.count++, transform);
    });
    bubbles.instanceMatrix.needsUpdate = true;
  }

  // Paint the deck in game coordinates. Its texture uses the very same tile
  // centers and wave fronts as the contact tests, even on a guest snapshot.
  const deck = document.createElement("canvas");
  deck.width = deck.height = 768;
  const d = deck.getContext("2d");
  const map = new T.CanvasTexture(deck);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const span = level ? 2 * Math.max(level.width, level.depth) : 520;
  const floor = add(
    new T.Mesh(
      new T.PlaneGeometry(span, span),
      new T.MeshBasicMaterial({ map, alphaTest: 0.5 }),
    ),
    0,
    0,
    0,
  );
  floor.visible = !board && !race;
  floor.rotation.x = -Math.PI / 2;
  d.translate(384, 384);
  d.scale(768 / span, 768 / span);
  d.beginPath();
  if (level) trace(d, level);
  else d.arc(0, 0, 260, 0, tau);
  d.clip();
  function deckArt(t) {
    if (tide) {
      const scale = world.radius / 260;
      raft.scale.set(scale, 1, scale);
      scene.background.set(t >= stormStart ? "#2577b4" : "#35cfdf");
      d.clearRect(-261, -261, 522, 522);
      d.save();
      d.beginPath();
      d.arc(0, 0, world.radius, 0, tau);
      d.clip();
    }
    if (stage) stage.paint(d, t);
    else if (ink) {
      d.fillStyle = "#fff8dc";
      d.fillRect(-260, -260, 520, 520);
      drawPaint(world, d, palette);
    } else if (tide) {
      d.fillStyle = "#cb8547";
      d.fillRect(-260, -260, 520, 520);
      for (let j = 0; j < 17; j++) {
        d.fillStyle = j % 2 ? "#ffda99" : "#ffcc87";
        d.fillRect(-260, j * 31 - 260, 520, 30);
      }
      bubbles.count = 0;
      const fronts = crests(t);
      for (const q of fronts) wave(t, q);
      for (const { r, direction, line: v, storm } of fronts) {
        d.beginPath();
        if (!direction) {
          if (r > 0) d.arc(0, 0, r, 0, tau);
        } else {
          if (direction === 1) {
            d.moveTo(v, -260);
            d.lineTo(v, 260);
          } else {
            d.moveTo(-260, v);
            d.lineTo(260, v);
          }
        }
        d.strokeStyle = storm && direction === 2 ? "#9340e9cc" : "#009beedb";
        d.lineWidth = 32;
        d.stroke();
        d.strokeStyle = "white";
        d.lineWidth = 6;
        d.stroke();
      }
    } else {
      d.save();
      d.rotate(0.32);
      for (let i = -7; i < 7; i++)
        for (let j = -7; j < 7; j++) {
          d.fillStyle = (i + j) % 2 ? "#97d663" : "#a8e36f";
          d.fillRect(i * 58, j * 58, 59, 59);
        }
      d.restore();
      d.strokeStyle = "#fff4d9";
      d.lineWidth = 3;
      d.beginPath();
      trace(d, level);
      d.stroke();
      d.lineWidth = 4;
      d.beginPath();
      d.arc(0, 0, 51, 0, tau);
      d.stroke();
    }
    if (level) {
      for (const [x, y, a, b] of level.walls) {
        d.fillStyle = "#19244652";
        d.fillRect(x - a + 4, y - b + 6, 2 * a, 2 * b);
      }
      for (const [x, y] of level.ramps) {
        d.fillStyle = "#ff952d";
        d.fillRect(x - 29, y - 22, 58, 44);
        d.fillStyle = "#fff6b3";
        d.font = "bold 32px system-ui";
        d.textAlign = "center";
        d.textBaseline = "middle";
        d.fillText("⚡", x, y);
      }
    }
    for (const p of world.bodies) {
      if (!p.alive || swimming(world, p)) continue;
      const ready = tide
        ? 1 - Math.max(0, p.cool - 0.7) / 0.9
        : 1 - p.cool / 1.6;
      const arc = (r, color, width, f) => {
        d.beginPath();
        d.arc(p.x, p.y, r, -tau / 4, tau * (f - 0.25));
        d.strokeStyle = color;
        d.lineWidth = width;
        d.stroke();
      };
      arc(27, "#162947", 4, 1);
      arc(27, "white", 4, ready);
      if (protectedLanding(world, p)) arc(36, "#75faff", 6, 1);
      if (p.id === me) arc(32, "#162947", 3, 1);
      // The bear faces the camera. A small pointer shows its actual dash heading.
      if (!tide && world.round !== 7) {
        d.save();
        d.translate(p.x, p.y);
        d.rotate(p.face);
        d.beginPath();
        d.moveTo(43, 0);
        d.lineTo(29, -9);
        d.lineTo(29, 9);
        d.closePath();
        d.fillStyle = palette[p.id];
        d.strokeStyle = "#162947";
        d.lineWidth = 3;
        d.fill();
        d.stroke();
        d.restore();
      }
      if (world.holder === p.id && world.lock > t)
        arc(36, "#ffac00", 7, world.lock - t);
    }
    if (tide) d.restore();
    map.needsUpdate = true;
  }

  function draw(c, text, struck) {
    if (context.isContextLost()) return false;
    const t = Math.max(0, world.time);
    const king = world.round === 6 && world.bodies[world.holder];
    let raceLabels;
    if (race) raceLabels = race.draw(renderer, text);
    else {
      view.update();
      camera.left = view.x - 320 / view.zoom;
      camera.right = view.x + 320 / view.zoom;
      camera.top = -view.y + 320 / view.zoom;
      camera.bottom = -view.y - 320 / view.zoom;
      camera.updateProjectionMatrix();
      if (board) station.update(t);
      else deckArt(t);
      water.position.x = reduced ? 0 : Math.sin(t) * 7;
      crown.position.set(king?.x ?? 0, king ? 59 : 6, king?.y ?? 0);
      crown.rotation.y = reduced ? 0 : t * 2;
      for (const p of world.bodies) {
        if (board) break;
        const { base, body, feet } = actors[p.id];
        base.visible = p.alive && !swimming(world, p);
        base.position.set(p.x, level && onRamp(p, level) ? 6 : 0, p.y);
        if (world.round === 4) base.scale.setScalar(p.points ? 34 : 21);
        const speed = Math.hypot(p.vx, p.vy);
        const stride = reduced
          ? 0
          : Math.min(1, speed / 100) * Math.sin(t * 19 + p.id);
        const jump =
          tide && jumping(p) ? Math.sin((Math.PI * (1.6 - p.cool)) / 0.6) : 0;
        body.position.y = 1.6 * jump + 0.1 * Math.abs(stride);
        body.rotation.y = Math.cos(p.face) * 0.85;
        body.rotation.z = reduced
          ? 0
          : -Math.max(-0.3, Math.min(0.3, p.vx / 1500));
        body.scale.y =
          1 - 0.2 * Math.max(0, 1 - (t - (struck[p.id] ?? -9)) / 0.16);
        feet.forEach(
          (foot, k) => (foot.position.z = 0.07 + (k ? 1 : -1) * 0.15 * stride),
        );
      }
      renderer.render(scene, camera);
    }
    c.drawImage(surface, -320, -320, 640, 640);
    const chip = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x - w / 2, y - h / 2, w, h, 14);
      c.fill();
    };
    const navy = "#132744";
    chip(-195, -283, 226, 54, "#fff9e9");
    chip(249, -283, 116, 54, navy);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = navy;
    c.font = "italic 900 29px Georgia";
    c.fillText(events[world.round - 1][0], -195, -282, 208);
    c.font = "900 32px system-ui";
    c.fillStyle = "white";
    c.fillText(Math.max(0, Math.ceil(20 - t)) + "s", 249, -282);
    raceLabels?.();
    if (board) {
      station.labels(text, t);
      if (!world.bodies[me]) return true;
    }
    const label = (str, x, y, size, color) => {
      const [sx, sy] = view.screen(x, y);
      if (Math.abs(sy) < 252 && Math.abs(sx) < 312)
        text(str, sx, sy, size, color);
    };
    stage?.labels(label, t, text);
    guide(c, view, world, me, palette);
    if (tide && t >= stormStart - 1)
      text(
        t < stormStart ? "Storm incoming!" : "STORM!",
        0,
        -220,
        30,
        "#ffe561",
      );
    if (king && t - world.lock >= 3)
      text(
        "Reign " + Math.floor(t - world.lock + 1) + "s",
        0,
        236,
        23,
        "#ffe561",
      );
    const alive = world.bodies.filter((p) => p.alive);
    const gap = Math.min(112, 600 / alive.length);
    alive.forEach((p, i) => {
      const x = (i - (alive.length - 1) / 2) * gap;
      const color = palette[p.id];
      const y = p.y * tilt + 34;
      if (swimming(world, p)) {
        label("#" + (p.id + 1) + " ↻", p.x, p.y * tilt, 24, color);
      } else if (!board && !race)
        label(
          (p.id === me ? "YOU" : p.id + 1) + (stage?.mark(p) ?? ""),
          p.x,
          y,
          21,
          p.id === me ? "white" : color,
        );
      if (p === king || p.id === me)
        chip(x, 284, gap, 52, p === king ? "#ffcc30" : "white");
      if (ink && alive.length > 5) {
        chip(x, 284, gap - 4, 48, navy);
        c.fillStyle = color;
        c.font = "900 17px system-ui";
        c.fillText("#" + (p.id + 1), x, 273);
        c.fillStyle = "white";
        c.font = "900 21px system-ui";
        c.fillText(coverage(p.points), x, 295, gap - 9);
      } else {
        chip(x, 284, gap - 4, 46, navy);
        chip(x - gap / 2 + 20, 284, 29, 29, color);
        c.fillStyle = navy;
        c.font = "900 20px system-ui";
        c.fillText(p.id + 1, x - gap / 2 + 20, 285);
        c.fillStyle = "white";
        c.font = "900 25px system-ui";
        c.fillText(
          ink ? coverage(p.points) : race ? raceScore(p.points) : p.points,
          x + 15,
          285,
          gap - 41,
        );
      }
    });
    return true;
  }
  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    race?.dispose();
    bubbles?.dispose();
    map.dispose();
    shadowMap.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { draw, dispose, view };
}
