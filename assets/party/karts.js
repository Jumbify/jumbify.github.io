import * as T from "../vendor/three.min.js";
import { courses, road, raceRank, raceScore } from "./racing.js";

// A single strip follows the same arc-length samples as the physics.
// Bake the road paint into one texture instead of drawing hundreds of stripes.
function ribbon(id) {
  const loop = id === 8;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 4096;
  const d = canvas.getContext("2d");
  d.fillStyle = loop ? "#636680" : "#bb7750";
  d.fillRect(0, 0, 512, 4096);
  for (let j = 0; j < 128; j++) {
    d.fillStyle = j % 2 ? (loop ? "#f45658" : "#ffb343") : "#fff5dc";
    for (const x of [0, 485]) d.fillRect(x, j * 32, 27, 32);
    if (j % 2 === 0) {
      d.fillStyle = loop ? "#f5eedd" : "#f6c17d";
      for (const x of [175, 331]) d.fillRect(x, j * 32, 5, 26);
    }
  }
  for (const x of [27, 477]) {
    d.fillStyle = "#fff6dd";
    d.fillRect(x, 0, 8, 4096);
  }
  for (const [s, y] of courses[id].pads) {
    d.save();
    d.translate(256 + y * 6.4, (100 - s) * 40.96);
    d.fillStyle = "#f5831b";
    d.fillRect(-71, -26, 142, 52);
    d.fillStyle = "#ffcd26";
    d.fillRect(-67, -24, 134, 48);
    d.strokeStyle = "#fff9dd";
    d.lineWidth = 6;
    for (const x of [-40, 0, 40]) {
      d.beginPath();
      d.moveTo(x - 17, 14);
      d.lineTo(x, -14);
      d.lineTo(x + 17, 14);
      d.stroke();
    }
    d.restore();
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 16; i++) {
      d.fillStyle = (i + j) % 2 ? "#fffdf5" : "#202038";
      d.fillRect(i * 32, j * 13, 32, 13);
    }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const geo = new T.PlaneGeometry(1, 1, 1, 500);
  for (let i = 0; i <= 500; i++)
    for (let j = 0; j < 2; j++) {
      const q = road(id, 100 - i / 5, j ? 40 : -40);
      geo.attributes.position.setXYZ(i * 2 + j, q.x, q.h, q.z);
    }
  geo.computeVertexNormals();
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map }));
}
export function kartScene(w, kit) {
  const {
    scene,
    add,
    player,
    actors,
    box,
    ball,
    drum,
    mesh,
    palette,
    me,
    rand,
    reduced,
  } = kit;
  const id = w.round,
    loop = id === 8,
    local = w.bodies[me],
    navy = "#20243e",
    cream = "#fff7da";
  const track = ribbon(id);
  scene.add(track);
  const sun = new T.DirectionalLight("#fff1d8", 2.35);
  add(sun, -300, 600, 240);
  scene.add(new T.HemisphereLight("#fffaff", "#ffcbab", 1.78));
  scene.background = new T.Color(loop ? "#88dbff" : "#ffe0a0");
  const chase = new T.PerspectiveCamera(loop ? 64 : 68, 1, 0.6, 2200);
  const span = loop ? 377 : 418;
  const tv = new T.OrthographicCamera(-span, span, span, -span, 1, 3200);
  tv.position.set(0, loop ? 1350 : 920, loop ? 510 : 1390);
  tv.lookAt(0, loop ? 36 : 104, 0);
  const group = () => add(new T.Group(), 0, 0, 0);
  function align(g, q, lift = 0) {
    g.position.set(q.x, q.h + lift, q.z);
    // Local -Z is forward and X is the right side of the road.
    g.rotation.set(
      Math.atan(q.grade),
      Math.atan2(-q.dx, -q.dz),
      Math.atan(q.bank),
      "YXZ",
    );
  }
  // Raised viaduct over water, or a switchback descending through the pines.
  box(0, loop ? -25 : -110, 0, 2600, 8, 2600, loop ? "#2dc5db" : "#669252", 1);
  for (let i = 0; i < 48; i++) {
    const s = (i * 100) / 48,
      q = road(id, s);
    const y = -26;
    if (loop) drum(q.x, (q.h + y) / 2 - 5, q.z, 9, q.h - y, "#ffd99a", 10);
    else ball(q.x, q.h - 76, q.z, 82, 48, 82, i % 2 ? "#78b64e" : "#85c453");
  }
  // Batch the roadside shapes. Position is derived from the fixed course,
  // so nearby trees never move into the road when the camera turns.
  function batch(geometry, color, items) {
    if (!items.length) return;
    const inst = new T.InstancedMesh(
      geometry,
      new T.MeshStandardMaterial({ color }),
      items.length,
    );
    const pose = new T.Group();
    items.forEach(([x, y, z, a, b, c, angle = 0], i) => {
      pose.position.set(x, y, z);
      pose.scale.set(a, b, c);
      pose.rotation.y = angle;
      pose.updateMatrix();
      inst.setMatrixAt(i, pose.matrix);
    });
    scene.add(inst);
  }
  const trunks = [],
    leaves = [[], []],
    posts = [],
    rails = [],
    hills = [];
  const count = loop ? 176 : 186;
  for (let i = 0; i < count; i++) {
    for (const side of [-1, 1]) {
      const s = (i * 100) / count;
      const a = road(id, s, 40 * side),
        b = road(id, ((i + 1) * 100) / count, 40 * side);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      rails.push([
        (a.x + b.x) / 2,
        (a.h + b.h) / 2 + 1,
        (a.z + b.z) / 2,
        2.1,
        2.6,
        len + 1,
        Math.atan2(b.x - a.x, b.z - a.z),
      ]);
      if (i % 3 === 0) posts.push([a.x, a.h + 2, a.z, 1.7, 5, 1.7]);
      if (i % 3 !== 0) continue;
      const q = road(id, s, side * (53 + rand() * 17));
      const h = 10 + rand() * 14;
      if (loop) {
        if (i % 6 !== 0 || (s > 29 && s < 47)) continue;
        hills.push([q.x, q.h - 29, q.z, 24, 27, 25]);
      }
      trunks.push([q.x, q.h - 3, q.z, 1.5, 24, 1.5]);
      for (let j = 0; j < 2; j++)
        leaves[j].push([
          q.x,
          q.h + 6 + h * (0.32 + j * 0.45),
          q.z,
          h * (0.58 - j * 0.14),
          h * (loop ? 0.55 : 1.14),
          h * (0.58 - j * 0.14),
        ]);
    }
  }
  const cube = () => new T.RoundedBoxGeometry(1, 1, 1, 1, 0.08);
  batch(cube(), loop ? "#ec464f" : "#864637", rails);
  batch(cube(), cream, posts);
  batch(new T.CylinderGeometry(1, 1, 1, 7), "#854d3d", trunks);
  batch(new T.SphereGeometry(1, 10, 7), "#6cc655", hills);
  leaves.forEach((items, i) =>
    batch(
      loop ? new T.SphereGeometry(1, 10, 7) : new T.ConeGeometry(1, 1, 8),
      loop ? ["#36b565", "#91db48"][i] : ["#146955", "#279962"][i],
      items,
    ),
  );
  for (let i = 0; i < 18; i++) {
    const angle = (i * Math.PI) / 9,
      x = Math.cos(angle) * 850,
      z = Math.sin(angle) * 960;
    const h = 205 + rand() * 220;
    mesh(
      new T.ConeGeometry(190, h, 8),
      i % 2 ? "#7aa2bb" : "#7cb5ae",
      x,
      h / 2 - 110,
      z,
    );
    mesh(new T.ConeGeometry(49, h / 4, 8), cream, x, h * 0.875 - 109, z);
  }
  for (const [s, y] of courses[id].logs) {
    const g = group();
    align(g, road(id, s, y));
    drum(0, 2.7, 0, 2.7, 20, "#9c4e26", 12, g).rotation.z = Math.PI / 2;
    for (const sign of [-1, 1]) {
      drum(10 * sign, 2.7, 0, 2.4, 0.5, "#ffca74", 12, g).rotation.z =
        Math.PI / 2;
      box(5 * sign, 2.7, 2.6, 5, 2, 0.5, "#ff5536", 0.1, g);
    }
  }
  // The hillside extends under both verges. A skirt closes the drop
  // between the grass and the trees on the valley side of each bend.
  if (!loop) {
    const land = new T.PlaneGeometry(1, 1, 6, 500);
    for (let i = 0; i <= 500; i++) {
      for (const [j, offset] of [-83, -64, -40, 0, 40, 64, 83].entries()) {
        const q = road(id, 100 - i / 5, offset);
        land.attributes.position.setXYZ(
          i * 7 + j,
          q.x,
          q.h - (Math.abs(offset) > 70 ? 50 : Math.abs(offset) > 40 ? 6 : 1),
          q.z,
        );
      }
    }
    land.computeVertexNormals();
    mesh(land, "#86bd52", 0, 0, 0);
  }
  const arch = group();
  align(arch, road(id, 99.8));
  for (const s of [-1, 1]) box(s * 39, 14, 0, 2, 28, 2, navy, 0.3, arch);
  const checkGeo = new T.PlaneGeometry(4, 4);
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 2; j++)
      mesh(
        checkGeo,
        (i + j) % 2 ? cream : navy,
        i * 4 - 38,
        26 + j * 4,
        0,
        arch,
        true,
      );
  const cars = w.bodies.map((p) => {
    const g = group(),
      car = add(new T.Group(), 0, 0, 0, g),
      color = palette[p.id];
    player(0, 0, p.id);
    const { base } = actors[p.id];
    car.add(base);
    base.position.set(0, 1.6, 0.5);
    base.rotation.y = Math.PI;
    base.scale.setScalar(3.65);
    box(0, 1.8, 0, 6.7, 2.3, 9, color, 0.9, car);
    box(0, 2, -4, 6.6, 1.9, 3, color, 0.7, car);
    box(0, 1.3, 4.5, 6.9, 1.3, 1.4, navy, 0.35, car);
    box(0, 3.5, 4, 7.3, 0.65, 1.6, color, 0.3, car);
    box(0, 2.2, 4.7, 2.2, 1.1, 0.45, cream, 0.15, car);
    const sparks = [];
    for (const s of [-1, 1]) {
      box(2.45 * s, 2.5, 4.6, 1.3, 0.8, 0.6, "#ff374a", 0.2, car, true);
      box(2 * s, 2.9, 4, 0.45, 1.2, 0.6, navy, 0.1, car);
      for (const z of [-3, 3]) {
        drum(s * 3.45, 1.45, z, 1.45, 1.8, navy, 14, car).rotation.z =
          Math.PI / 2;
        drum(s * 4.39, 1.45, z, 0.72, 0.16, cream, 12, car).rotation.z =
          Math.PI / 2;
      }
      sparks.push(ball(s * 2, 1, 6, 0.7, 0.6, 2, "#ffdb43", car, true));
    }
    ball(0, 0.18, 0, 4.4, 0.15, 5.6, "#343347", car);
    return { g, car, sparks };
  });
  function draw(renderer, text) {
    const personal = local?.alive && local.points < 100;
    const live = w.bodies.filter((p) => p.alive);
    const complete = live.length > 0 && live.every((p) => p.points >= 100);
    const camera = personal ? chase : tv;
    for (const p of w.bodies) {
      const { g, car, sparks } = cars[p.id];
      g.visible = p.alive && p.points < 100;
      // The chase camera sits behind the kart. Keep a trailing rival from
      // covering the driver as it approaches the rear bumper.
      if (
        personal &&
        p !== local &&
        p.x < local.x - 0.25 &&
        Math.abs(p.y - local.y) < 9
      )
        g.visible = false;
      if (!p.alive) continue;
      align(g, road(id, p.x, p.y), 0.25);
      car.scale.setScalar(personal ? 1 : 1.25);
      car.rotation.y = -p.face * (p.flag === 1 ? 0.48 : 0.16);
      for (const o of sparks) {
        o.visible = p.flag > 0;
        o.scale.z =
          p.flag === 2 ? 4 + (reduced ? 0 : 0.65 * Math.sin(w.time * 48)) : 1.2;
      }
    }
    if (personal) {
      const q = road(id, local.x, local.y);
      const back = reduced ? 35 : loop ? 28 : 31;
      const high = reduced ? 23 : loop ? 15 : 17;
      camera.position.set(
        q.x - q.dx * back,
        q.h + high - q.grade * back,
        q.z - q.dz * back,
      );
      camera.lookAt(q.x + q.dx * 16, q.h + 3 + q.grade * 16, q.z + q.dz * 16);
    }
    renderer.render(scene, camera);
    const markers = [];
    for (const p of w.bodies) {
      if (!cars[p.id].g.visible || p === local) continue;
      const q = road(id, p.x, p.y);
      const v = new T.Vector3(q.x, q.h + (personal ? 11 : 20), q.z).project(
        camera,
      );
      if (v.z < 0 || v.z > 1 || Math.abs(v.y) > 0.79 || Math.abs(v.x) > 0.92)
        continue;
      if (personal && Math.abs(p.x - local.x) > 10) continue;
      markers.push([
        p.id + 1,
        320 * v.x,
        -320 * v.y,
        personal ? 20 : 23,
        palette[p.id],
      ]);
    }
    return () => {
      for (const args of markers) text(...args);
      if (!personal) {
        if (local?.alive)
          text("Finished " + raceScore(local.points), 48, -282, 26, cream);
        if (complete) {
          text("Finish order", 0, -168, 42, cream);
          live
            .sort((a, b) => b.points - a.points)
            .forEach((p, i) => {
              text(
                raceScore(p.points) +
                  "   " +
                  (p === local ? "YOU" : "Player " + (p.id + 1)),
                0,
                -110 + i * 43,
                32,
                palette[p.id],
              );
            });
        }
        return;
      }
      text(
        "#" + raceRank(w, local) + " / " + w.bodies.length,
        52,
        -282,
        27,
        cream,
      );
      const msg =
        local.flag < 0
          ? "Ouch!"
          : local.flag === 2
            ? "BOOST!"
            : local.flag === 1
              ? "DRIFT"
              : Math.floor(local.x) + "%";
      text(msg, 0, 225, 31, local.flag === 2 ? "#ffdf3c" : cream);
    };
  }
  return {
    draw,
    dispose() {
      track.material.map.dispose();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
      });
    },
  };
}
