import * as T from "../vendor/three.min.js";
import { slider, lane } from "./festival.js";

// Face the stations towards the camera. A unit of horizontal travel is
// exactly one simulation unit, even at the ends of a row of eight seats.
export function stations(w, kit) {
  const {
    scene,
    palette,
    me,
    tilt,
    add,
    box,
    ball,
    drum,
    player,
    actors,
    rand,
  } = kit;
  const game = w.round,
    n = w.bodies.length;
  const stage = add(new T.Group(), 0, 0, 0);
  stage.rotation.x = -Math.asin(tilt);
  const navy = "#242742",
    white = "#fff9e7",
    gold = "#ffdc42",
    red = "#ff4563";
  const signal = () => Math.max(0, w.field[0]);
  const bulbs = [white, "#ff5267", "#67ff97"];
  const updates = [];
  function backdrop() {
    if (game === 11) {
      scene.background.set("#7ecef6");
      for (let i = 0; i < 14; i++) {
        const x = rand() * 700 - 350,
          y = rand() * 600 - 300;
        for (let j = -1; j <= 1; j++)
          ball(
            x + j * 38,
            y,
            -156,
            48,
            j ? 22 : 39,
            28,
            i % 2 ? white : "#d6f6ff",
            stage,
          );
      }
    } else if (game === 12) {
      scene.background.set("#574599");
      for (let i = 0; i < 16; i++) {
        const h = 60 + rand() * 230;
        box(
          i * 44 - 330,
          -310 + h / 2,
          -100,
          46,
          h,
          40,
          i % 2 ? "#8663bb" : "#7153ac",
          4,
          stage,
        );
        for (let j = 0; j < 4; j++)
          box(i * 44 - 330, -323 + h - j * 24, -78, 22, 8, 3, gold, 1, stage);
      }
      box(0, 213, 0, 400, 66, 34, navy, 20, stage);
      for (const s of [-1, 1])
        bulbs.forEach((color, i) => {
          const light = ball(
            s * (100 + i * 36),
            213,
            20,
            14,
            14,
            9,
            color,
            stage,
            true,
          );
          updates.push(() => (light.visible = i === signal()));
        });
    } else if (game === 13) {
      scene.background.set("#ffba85");
      ball(214, 145, -190, 86, 86, 32, "#ffe397", stage);
      for (let i = 0; i < 10; i++) {
        const h = 110 + rand() * 190;
        box(
          i * 77 - 350,
          -300 + h / 2,
          -125,
          78,
          h,
          64,
          i % 2 ? "#d87770" : "#ea906f",
          6,
          stage,
        );
      }
      for (const s of [-1, 1]) {
        box(286 * s, 4, -87, 19, 410, 20, gold, 2, stage);
        box(194 * s, 201, -87, 237, 19, 20, gold, 2, stage);
        box(260 * s, 218, -80, 44, 33, 34, navy, 5, stage);
      }
    } else {
      scene.background.set("#328f79");
      for (const s of [-1, 1])
        for (let i = -4; i <= 4; i++) {
          const x = i * 78,
            y = s * 257;
          ball(x, y, -80, 49, 46, 43, i % 2 ? "#4eb76f" : "#69c86c", stage);
          ball(x - 11, y + 14, -49, 23, 19, 22, "#96da6a", stage);
        }
    }
  }
  backdrop();
  function track(p, y, color) {
    const road = add(new T.Group(), 0, -y, 0, stage);
    road.rotation.x = 0.16;
    if (me === p.id) road.scale.set(1.14, 2.8, 1.5);
    box(0, 0, -12, 452, 44, 16, p.id === me ? "#625ba2" : "#343859", 5, road);
    box(0, 14, -3, 448, 10, 2, gold, 1, road);
    const marks = Array.from({ length: 9 }, () =>
      box(0, -4, -2, 21, 2, 2, white, 1, road),
    );
    const barriers = [0, 1, 2].map(() =>
      box(0, 0, 3, 11, 16, 10, red, 3, road),
    );
    const finish = box(0, 0, 3, 8, 41, 8, white, 2, road);
    const car = add(new T.Group(), -155, 0, 10, road);
    box(0, 0, 0, 32, 15, 11, color, 5, car);
    box(3, 0, 6, 12, 12, 6, navy, 3, car);
    for (const dx of [-9, 9])
      for (const dy of [-8, 8]) box(dx, dy, 0, 8, 5, 6, navy, 2, car);
    if (p.id === me) {
      car.scale.set(1.55, 0.64, 1);
      // Roadside markers pass at the same speed as the barriers.
      const shrubs = Array.from({ length: 8 }, (_, i) => {
        const tree = add(new T.Group(), 0, (i % 2 ? 1 : -1) * 51, -12, road);
        ball(0, 0, 0, 23, 10, 17, i % 3 ? "#56bb65" : "#99dc63", tree);
        ball(-5, 3, 10, 12, 5, 10, "#a3df65", tree);
        return tree;
      });
      updates.push(() =>
        shrubs.forEach(
          (o, i) => (o.position.x = 280 - ((p.x * 23 + i * 70) % 560)),
        ),
      );
    }
    const trail = box(-29, 0, 0, 25, 6, 5, gold, 2, car, true);
    updates.push((t) => {
      car.visible = p.alive;
      car.position.y = -14 * p.y;
      car.rotation.z = p.flag ? 0.5 : 0;
      trail.visible = p.cool - t > 1.2;
      marks.forEach(
        (m, j) => (m.position.x = -200 + j * 50 - ((p.x * 23) % 50) + 25),
      );
      const start = Math.floor(p.x / 10) - 1;
      barriers.forEach((o, i) => {
        const j = start + i,
          x = -155 + ((j + 1) * 10 - p.x) * 23;
        o.visible = j >= 0 && j < 9 && x > -220 && x < 220;
        o.position.set(x, (1 - lane(t, j)) * 14, 3);
      });
      finish.position.x = -155 + (100 - p.x) * 23;
      finish.visible = finish.position.x < 220;
    });
  }
  function balloon(g, p, color) {
    const b = ball(0, 12, 0, 1, 1, 1, color, g);
    const shine = ball(0, 0, 0, 6, 9, 3, white, g, true);
    const knot = box(0, 0, 1, 11, 8, 7, color, 2, g);
    const string = box(0, -18, -5, 2, 56, 2, white, 1, g);
    const bits = Array.from({ length: 10 }, (_, i) =>
      box(
        43 * Math.cos(i * 0.628),
        12 + 43 * Math.sin(i * 0.628),
        0,
        7,
        11,
        6,
        i % 2 ? color : gold,
        2,
        g,
      ),
    );
    updates.push(() => {
      const r = 26 + Math.max(0, p.flag) * 2.5;
      b.scale.set(r, r * 1.08, r);
      shine.position.set(-r * 0.38, 12 + r * 0.54, r * 0.78);
      knot.position.y = 10 - r * 1.08;
      b.visible = shine.visible = knot.visible = string.visible = p.flag !== -1;
      for (const bit of bits) bit.visible = !b.visible;
    });
  }
  function reaction(g, p) {
    player(0, 0, p.id);
    const { base, body } = actors[p.id];
    g.rotation.x = 0.2;
    g.add(base);
    base.position.y = -9;
    base.scale.setScalar(49);
    base.rotation.x = 0.1;
    updates.push(
      () => (body.rotation.z = p.flag < 0 ? -0.55 : p.flag > 0 ? 0.24 : 0),
    );
  }
  function tower(g, p, color) {
    g.rotation.x = 0.32;
    const b = p.id * 8;
    box(0, -40, 0, 48, 7, 26, white, 2, g);
    const blocks = Array.from({ length: 3 }, () =>
      box(0, 0, 0, 48, 15, 25, color, 2, g),
    );
    const block = box(0, 48, 0, 48, 14, 25, gold, 2, g);
    const rope = box(0, 70, 0, 4, 36, 4, navy, 1, g);
    const guide = box(0, 0, -16, 48, 78, 2, "#9b635f", 1, g);
    updates.push((t) => {
      const count = Math.min(3, p.flag);
      blocks.forEach((o, j) => {
        o.visible = j < count;
        if (o.visible) {
          o.position.set(w.field[b + 3 + 2 * j], -29 + 16 * (count - 1 - j), 0);
          o.scale.x = w.field[b + 2 + 2 * j] / 48;
        }
      });
      rope.position.x = guide.position.x = block.position.x = slider(t, p.id);
      guide.scale.x = block.scale.x = w.field[b] > 0 ? w.field[b] / 48 : 1;
    });
  }
  // Phones frame their own station. The TV keeps every seat in view.
  const personal = !!w.bodies[me];
  const seats = w.bodies.map((p) => {
    if (personal && p.id !== me) return null;
    const i = p.id,
      color = palette[i];
    if (game === 16) {
      const y = personal ? 0 : 23 + (i - (n - 1) / 2) * Math.min(91, 368 / n);
      track(p, y, color);
      return { p, y, color };
    }
    const cols = Math.min(n, 4),
      row = Math.floor(i / 4),
      width = Math.min(cols, n - row * 4);
    const x = personal ? 0 : ((i % 4) - (width - 1) / 2) * 140,
      y = personal ? 36 : n > 4 ? -48 + row * 192 : 35;
    const g = add(new T.Group(), x, -y, 0, stage);
    const scale = personal ? { 11: 2.23, 12: 2.1, 13: 2.42 }[game] : 1;
    g.scale.setScalar(scale);
    box(
      x,
      -y - 62 * scale,
      -12,
      131 * scale,
      42 * scale,
      38,
      i === me ? gold : navy,
      11,
      stage,
    );
    if (game === 12) drum(0, -13, 0, 53, 15, color, 32, g);
    if (game === 11) box(0, -43, 0, 49, 17, 26, "#b26c40", 5, g);
    if (game === 13) box(0, 4, -27, 130, 146, 14, "#c27b66", 9, g);
    ({ 11: balloon, 12: reaction, 13: tower })[game](g, p, color);
    updates.push(() => (g.visible = p.alive));
    return { p, x, y, color, scale };
  });
  function labels(text, t) {
    const title = {
      11: "Pump · pause to bank",
      12: ["WAIT", "STOP!", "GO!"][signal()],
      13: "Land on the stack",
      16: "↑ Fast lane · dodge red",
    }[game];
    text(title, 0, -213, 35, game === 12 ? bulbs[signal()] : gold);
    if (game === 11 || game === 12)
      text(
        "Heat " +
          Math.min(4, 1 + Math.floor(t / 5)) +
          " / 4   ·   " +
          Math.ceil(5 - (t % 5)) +
          "s",
        0,
        -165,
        24,
        white,
      );
    for (const { p, x, y, color, scale } of seats.filter(Boolean)) {
      const name = p.id === me ? "YOU" : "#" + (p.id + 1);
      if (game === 16) {
        text(
          name,
          personal ? -200 : -267,
          personal ? y - 107 : y,
          personal ? 32 : 21,
          color,
        );
        text(
          !p.alive ? "Away" : p.points >= 100 ? "FIN" : p.flag ? "!" : p.points,
          personal ? 200 : 262,
          personal ? y - 107 : y,
          personal ? 32 : 22,
          color,
          74,
        );
        continue;
      }
      text(
        name + " · " + p.points,
        x,
        y + 63 * scale,
        personal ? 36 : 24,
        color,
        121 * scale,
      );
      if (!p.alive) text("Away", x, y, 24, white);
      else if (game === 11)
        text(
          p.flag === -1
            ? "POP"
            : p.flag === -2
              ? "SAFE"
              : "+" + Math.round((p.flag * (p.flag + 1)) / 4),
          x,
          y - 12 * scale,
          personal ? 41 : 25,
          white,
        );
      else if (game === 12)
        text(
          p.flag < 0 ? "Early" : p.flag > 0 ? p.flag + "ms" : "…",
          x,
          y + 24 * scale,
          personal ? 37 : 23,
          white,
          119 * scale,
        );
    }
  }
  return {
    update(t) {
      for (const fn of updates) fn(t);
    },
    labels,
  };
}
