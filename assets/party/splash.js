import * as T from "../vendor/three.min.js";
import { events, tiles, jumping, swell } from "./rush.js";

// A fixed orthographic view keeps stick directions and the banked wall aligned.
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
  const tilt = 0.84;
  camera.position.set(0, 1000 * tilt, 1000 * Math.sqrt(1 - tilt * tilt));
  camera.lookAt(0, 0, 0);
  const scene = new T.Scene(),
    root = scene,
    actors = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    actors.push({ body, base, feet });
  }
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
  add(new T.DirectionalLight("#fff0d8", 2.4), -6, 12, 6);
  scene.add(new T.HemisphereLight("#fffaff", "#ffc0ab", 1.85));
  scene.background = new T.Color("#35cfdf");
  const ink = world.round === 3,
    tide = world.round === 9;
  crown.visible = world.round === 6;
  for (const p of world.bodies) player(p.x, p.y, p.id);

  // Striped floats, mooring posts and pennants frame the playable disk.
  drum(0, -20, 0, 271, 27, "#ff543e");
  drum(0, -6, 0, 269, 10, "#fff5da");
  around(42, 267, (x, z, a, i) => {
    box(x, 1, z, 39.6, 12, 14, i % 2 ? "#ff5546" : "#fff7de", 4).rotation.y = a;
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
  const water = add(new T.Group(), 0, -40, 0);
  for (let i = 0; i < 85; i++) {
    const x = rand() * 680 - 340,
      z = rand() * 810 - 405;
    if (Math.hypot(x, z) > 272)
      ball(x, 0, z, 6 + rand() * 20, 1, 2, "#a3f8f6", water, true);
  }

  // Keep the foam behind the scoring line so the leading edge stays precise.
  const foam = Array.from({ length: tide ? 88 : 0 }, () => ({
    radius: 2 + rand() * 4,
    offset: 6 + rand() * 15,
  }));
  const transform = new T.Matrix4();
  let bubbles;
  if (tide) {
    bubbles = new T.InstancedMesh(sphere, mat("#faffff"), foam.length);
    bubbles.frustumCulled = false;
    scene.add(bubbles);
  }
  function wave(t) {
    const { r, i } = swell(t);
    const direction = i % 3,
      v = r * 2 - 260;
    d.save();
    d.beginPath();
    d.rect(-260, -260, 520, 520);
    if (!direction) {
      d.moveTo(Math.max(0, r), 0);
      d.arc(0, 0, Math.max(0, r), 0, tau);
    } else if (direction === 1) d.rect(-260, -260, v + 260, 520);
    else d.rect(-260, -260, 520, v + 260);
    d.fillStyle = i === 7 ? "#9448ff91" : "#00bff296";
    d.fill("evenodd");
    d.restore();
    bubbles.count = 0;
    foam.forEach(({ radius, offset }, index) => {
      const f = index / foam.length,
        a = tau * f,
        along = (f - 0.5) * 520;
      const x = !direction
        ? Math.cos(a) * (r + offset)
        : direction === 1
          ? v + offset
          : along;
      const z = !direction
        ? Math.sin(a) * (r + offset)
        : direction === 2
          ? v + offset
          : along;
      if (r <= 0 || Math.hypot(x, z) >= 257) return;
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
  const floor = add(
    new T.Mesh(
      new T.PlaneGeometry(520, 520),
      new T.MeshBasicMaterial({ map, alphaTest: 0.5 }),
    ),
    0,
    0,
    0,
  );
  floor.rotation.x = -Math.PI / 2;
  d.translate(384, 384);
  d.scale(768 / 520, 768 / 520);
  d.beginPath();
  d.arc(0, 0, 260, 0, tau);
  d.clip();
  function deckArt(t) {
    d.fillStyle = ink ? "#315779" : "#cb8547";
    d.fillRect(-260, -260, 520, 520);
    for (let j = 0; j < 17; j++) {
      d.fillStyle = ink
        ? j % 2
          ? "#48799e"
          : "#427099"
        : j % 2
          ? "#ffda99"
          : "#ffcc87";
      d.fillRect(-260, j * 31 - 260, 520, 30);
    }
    if (ink) {
      d.font = "bold 22px system-ui";
      d.textAlign = "center";
      d.textBaseline = "middle";
      tiles.forEach(({ x, y }, i) => {
        const id = world.field[i];
        d.beginPath();
        d.roundRect(x - 25, y - 25, 50, 50, 7);
        d.fillStyle = palette[id] ?? "#c1e6ec";
        d.fill();
        if (world.wet[i] > t) {
          d.lineWidth = 4;
          d.strokeStyle = "white";
          d.stroke();
        }
        if (id >= 0) {
          d.fillStyle = "#162947";
          d.fillText(id + 1, x, y);
        }
      });
    } else if (tide) {
      wave(t);
      const { r, i } = swell(t);
      d.beginPath();
      if (i % 3 === 0) {
        if (r > 0) d.arc(0, 0, r, 0, tau);
      } else {
        const v = r * 2 - 260;
        if (i % 3 === 1) {
          d.moveTo(v, -260);
          d.lineTo(v, 260);
        } else {
          d.moveTo(-260, v);
          d.lineTo(260, v);
        }
      }
      d.strokeStyle = i === 7 ? "#9340e9cc" : "#009beedb";
      d.lineWidth = i === 7 ? 62 : 32;
      d.stroke();
      d.strokeStyle = "white";
      d.lineWidth = 6;
      d.stroke();
    } else {
      d.strokeStyle = "#fff4d9";
      d.lineWidth = 4;
      d.beginPath();
      d.arc(0, 0, 51, 0, tau);
      d.stroke();
    }
    for (const p of world.bodies) {
      if (!p.alive) continue;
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
      if (p.id === me) arc(32, "#162947", 3, 1);
      // The bear faces the camera. A small pointer shows its actual dash heading.
      if (!tide) {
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
    map.needsUpdate = true;
  }

  function draw(c, text, struck) {
    if (context.isContextLost()) return false;
    const t = Math.max(0, world.time);
    deckArt(t);
    water.position.x = reduced ? 0 : Math.sin(t) * 7;
    const king = world.bodies[world.holder];
    crown.position.set(king?.x ?? 0, king ? 59 : 6, king?.y ?? 0);
    crown.rotation.y = reduced ? 0 : t * 2;
    for (const p of world.bodies) {
      const { base, body, feet } = actors[p.id];
      base.visible = p.alive;
      base.position.set(p.x, 0, p.y);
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
    if (king && t - world.lock >= 3)
      text(
        "Reign " + Math.floor(t - world.lock + 1) + "s",
        0,
        245,
        23,
        "#ffe561",
      );
    const alive = world.bodies.filter((p) => p.alive);
    const gap = Math.min(112, 600 / alive.length);
    alive.forEach((p, i) => {
      const x = (i - (alive.length - 1) / 2) * gap;
      const color = palette[p.id];
      const y = p.y * tilt + 34;
      text(
        p.id === me ? "YOU" : p.id + 1,
        p.x,
        y,
        21,
        p.id === me ? "white" : color,
      );
      if (p === king || p.id === me)
        chip(x, 284, gap, 52, p === king ? "#ffcc30" : "white");
      chip(x, 284, gap - 4, 46, navy);
      chip(x - gap / 2 + 20, 284, 29, 29, color);
      c.fillStyle = navy;
      c.font = "900 20px system-ui";
      c.fillText(p.id + 1, x - gap / 2 + 20, 285);
      c.fillStyle = "white";
      c.font = "900 25px system-ui";
      c.fillText(p.points, x + 15, 285, gap - 41);
    });
    return true;
  }
  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    bubbles?.dispose();
    map.dispose();
    shadowMap.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { draw, dispose };
}
