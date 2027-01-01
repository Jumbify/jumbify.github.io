import * as T from "../vendor/three.min.js";
import {
  spots,
  pins,
  rainbow,
  lights,
  beam,
  truck,
  pads,
  symbols,
  memory,
  rock,
} from "./rush.js";

// Positions come from the contact functions, including on a relay guest.
// Paint markings at ground level and keep the moving pieces as reusable meshes.
export function scenery(w, kit) {
  const {
    scene,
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
  } = kit;
  const gold = "#ffda43",
    white = "#fff9df",
    navy = "#242345",
    red = "#ff4564";
  const group = (x = 0, y = 0, z = 0) => add(new T.Group(), x, y, z);
  const cone = (x, y, z, r, h, color, parent) =>
    mesh(new T.ConeGeometry(r, h, 10), color, x, y, z, parent);
  const circle = (d, x, y, r, color, width = 0) => {
    d.beginPath();
    d.arc(x, y, r, 0, Math.PI * 2);
    if (width) {
      d.strokeStyle = color;
      d.lineWidth = width;
      d.stroke();
    } else {
      d.fillStyle = color;
      d.fill();
    }
  };
  function base(bg, side, trim, floor) {
    scene.background.set(bg);
    drum(0, -25, 0, 270, 46, side);
    ring(0, -3, 0, 264, 7, trim);
    return (d) => {
      d.fillStyle = floor;
      d.fillRect(-260, -260, 520, 520);
    };
  }
  function corners(fn) {
    for (const s of [-1, 1]) for (const z of [-239, 239]) fn(s * 239, z, s);
  }
  function tiles(d, step, color) {
    d.fillStyle = color;
    for (let x = -260; x < 260; x += step) {
      d.fillRect(x, -260, 2, 520);
      d.fillRect(-260, x, 520, 2);
    }
  }
  function stars() {
    const fill = base("#86cff9", "#9b88ec", white, "#6560bd");
    around(20, 335, (x, z, a, i) => {
      const cloud = group(x, -40, z);
      for (let j = -1; j <= 1; j++)
        ball(
          j * 35,
          0,
          0,
          41,
          j ? 28 : 48,
          38,
          i % 2 ? white : "#def6ff",
          cloud,
        );
    });
    for (let i = 0; i < 50; i++)
      ball(rand() * 640 - 320, -66, rand() * 720 - 360, 3, 3, 3, white);
    function star() {
      const g = group();
      ball(0, 0, 0, 13, 12, 7, gold, g);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4;
        cone(12 * Math.sin(a), 12 * Math.cos(a), 0, 9, 18, gold, g).rotation.z =
          -a;
      }
      for (const s of [-1, 1]) ball(s * 4, 1, 7, 1.5, 3, 1.5, navy, g);
      g.rotation.x = -0.8;
      return g;
    }
    const pieces = spots.map(star),
      giant = star();
    giant.scale.setScalar(2.1);
    const halo = ring(0, 3, 0, 24, 4, "#ff52ff", scene, true);
    return {
      paint(d, t) {
        fill(d);
        for (const r of [103, 204]) circle(d, 0, 0, r, "#8581dc", 3);
        halo.visible = false;
        pieces.forEach((g, i) => {
          const q = spots[i];
          g.visible = w.field[i] <= t;
          g.position.set(
            q.x,
            12 + (reduced ? 0 : 4 * Math.sin(4 * t + i)),
            q.y,
          );
          if (g.visible && rainbow(i, t)) {
            halo.visible = true;
            halo.position.set(q.x, 3, q.y);
            circle(d, q.x, q.y, 30, "#72ffff", 4);
          }
        });
        giant.visible = t >= 13 && w.field[12] < 0;
        giant.position.y = 24 + Math.max(0, 15 - t) * 170;
      },
      labels(text, t) {
        if (halo.visible)
          text("+3", halo.position.x, halo.position.z * tilt + 21, 21, white);
        if (giant.visible)
          text(
            t < 15 ? "+5 ↓" : "+5",
            0,
            22 - Math.max(0, 15 - t) * 92,
            28,
            white,
          );
      },
    };
  }
  function disco() {
    const fill = base("#38205f", "#191635", "#fa71cb", "#392f74");
    corners((x, z) => {
      box(x, 1, z, 72, 98, 60, navy, 9);
      for (const y of [-16, 24]) {
        drum(x, y, z + 31, 18, 6, "#655694", 24).rotation.x = Math.PI / 2;
        ball(x, y, z + 35, 9, 9, 5, "#ff76c7");
      }
    });
    around(36, 269, (x, z, a, i) =>
      ball(x, 3, z, 8, 6, 8, i % 2 ? gold : "#6efaff", scene, true),
    );
    const beams = [0, 1].map(() => {
      const g = cone(0, 95, 0, 1, 190, white);
      g.material = new T.MeshBasicMaterial({
        color: white,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      });
      return g;
    });
    return {
      paint(d, t) {
        fill(d);
        tiles(d, 52, "#544b91");
        beams.forEach((g) => (g.visible = false));
        lights(t).forEach((q, i) => {
          const color = q.value === 2 ? gold : white,
            g = beams[i];
          g.visible = true;
          g.position.set(q.x, 95, q.y);
          g.scale.set(q.r, 1, q.r);
          g.material.color.set(color);
          circle(d, q.x, q.y, q.r, color + "80");
          circle(d, q.x, q.y, q.r, color, 6);
        });
        for (const p of w.bodies)
          if (p.alive && p.flag) circle(d, p.x, p.y, 33, gold, 5);
      },
      labels(text, t) {
        for (const q of lights(t))
          text("×" + q.value, q.x, q.y * tilt, 27, gold);
        if ((t >= 5 && t < 6) || (t >= 10 && t < 11))
          text(t < 6 ? "SPLIT!" : "GOLD!", 0, -230, 29, gold);
      },
    };
  }
  function reactor() {
    const fill = base("#121e3b", "#253f61", "#41e8f9", "#203452");
    around(16, 298, (x, z, a, i) => {
      box(x, -18, z, 58, 42, 39, "#465681", 6).rotation.y = a;
      box(
        x,
        4,
        z,
        39,
        5,
        12,
        i % 2 ? "#50eefc" : red,
        2,
        scene,
        true,
      ).rotation.y = a;
    });
    drum(0, 5, 0, 41, 10, navy);
    ring(0, 12, 0, 31, 5, red, scene, true);
    ball(0, 11, 0, 22, 19, 22, red);
    const arms = [0, 1].map(() => {
      const g = group();
      box(0, 7, 0, 520, 9, 18, red, 4, g, true);
      box(0, 12, 0, 518, 3, 5, white, 1, g, true);
      return g;
    });
    return {
      paint(d, t) {
        fill(d);
        for (const r of [120, 170, 220]) circle(d, 0, 0, r, "#375478", 3);
        circle(d, 0, 0, 75, "#c23866");
        circle(d, 0, 0, 75, white, 3);
        arms[0].rotation.y = -beam(t);
        arms[1].visible = t >= 14;
        arms[1].rotation.y = -beam(t) - Math.PI / 2;
        if (t >= 13 && t < 14) {
          d.save();
          d.rotate(beam(t));
          d.fillStyle = "#ff859d88";
          d.fillRect(-9, -260, 18, 520);
          d.restore();
        }
      },
      labels(text, t) {
        if ((t >= 5.5 && t < 7) || (t >= 12.5 && t < 14))
          text(t < 7 ? "Reverse!" : "Double!", 0, 0, 32, gold);
      },
      mark: (p) => " ♥" + p.points,
    };
  }
  function parcels() {
    const fill = base("#70bdac", "#a36752", "#ffe49b", "#f4c487");
    corners((x, z, s) => {
      for (let i = 0; i < 3; i++) {
        const h = 25 + i * 24;
        box(
          x + s * (i - 1) * 41,
          h / 2 - 32,
          z,
          40,
          h,
          67,
          ["#ff755d", "#49a1ce", white][i],
          4,
        );
        box(x + s * (i - 1) * 41, h - 31, z, 7, 4, 64, navy, 2);
      }
    });
    const boxes = Array.from({ length: 9 }, (_, i) => {
      const g = group(),
        a = i === 8 ? 43 : 28;
      box(0, 0, 0, a, a, a, i === 8 ? gold : "#eb823d", 4, g);
      box(0, 0, 0, 6, a + 2, a + 2, white, 1, g);
      return g;
    });
    const van = group();
    box(-10, 17, 0, 50, 32, 35, "#008e76", 5, van);
    box(24, 13, 0, 22, 25, 32, "#6fffc1", 5, van);
    box(26, 21, 0, 16, 8, 33, navy, 3, van);
    for (const x of [-22, 23])
      for (const z of [-17, 17]) ball(x, 6, z, 8, 8, 5, navy, van);
    return {
      paint(d, t) {
        fill(d);
        circle(d, 0, 0, 180, "#bc9077", 90);
        d.setLineDash([18, 14]);
        circle(d, 0, 0, 180, white, 4);
        d.setLineDash([]);
        boxes.forEach((g, i) => {
          const p = w.bodies.find((p) => p.alive && p.flag === i + 1);
          g.visible = !!p || w.field[i * 3 + 2] <= t;
          g.position.set(
            p?.x ?? w.field[i * 3],
            p ? 69 : 15,
            p?.y ?? w.field[i * 3 + 1],
          );
        });
        const q = truck(t);
        van.position.set(q.x, 0, q.y);
        circle(d, q.x, q.y, 50, "#62fc9d", 7);
      },
      labels(text, t) {
        const q = truck(t);
        text("DROP", q.x, q.y * tilt - 12, 22, white);
        const heavy = boxes[8];
        if (heavy.visible)
          text(
            "×3",
            heavy.position.x,
            heavy.position.z * tilt - heavy.position.y * 0.54,
            23,
            white,
          );
      },
    };
  }
  function course(memoryGame) {
    const fill = memoryGame
      ? base("#fca3c4", "#bc5683", white, "#8354ad")
      : base("#73c459", "#41436a", red, "#499868");
    if (memoryGame) {
      corners((x, z, s) => {
        drum(x, 1, z, 5, 86, white);
        ball(x, 50, z, 35, 35, 16, s > 0 ? "#64e5df" : red);
        ball(x - 10, 61, z + 12, 7, 8, 4, white);
      });
      around(36, 269, (x, z, a, i) =>
        ball(x, 0, z, 17, 10, 17, i % 2 ? white : "#ff87bd"),
      );
    } else {
      around(
        48,
        266,
        (x, z, a, i) =>
          (box(x, 0, z, 34, 12, 14, i % 2 ? white : red, 3).rotation.y = a),
      );
      corners((x, z) => {
        drum(x, 8, z, 4, 110, navy);
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 2; j++)
            box(
              x + 8 + i * 14,
              56 - j * 14,
              z,
              14,
              14,
              3,
              (i + j) % 2 ? navy : white,
            );
      });
    }
    pads.forEach(({ x, y }, i) => {
      if (memoryGame)
        ring(
          x,
          1,
          y,
          66,
          4,
          ["#ff92b3", "#77dffa", gold, "#8ef0b9", "#eaacff", "#ffad7c"][i],
        );
      else
        for (const s of [-1, 1]) {
          const a = (i * Math.PI) / 3;
          drum(
            x + s * 46 * Math.cos(a),
            12,
            y + s * 46 * Math.sin(a),
            6,
            24,
            white,
            12,
          );
        }
    });
    return {
      paint(d, t) {
        fill(d);
        if (!memoryGame) {
          circle(d, 0, 0, 167, "#555977", 118);
          d.setLineDash([18, 12]);
          circle(d, 0, 0, 167, white, 3);
          d.setLineDash([]);
        }
        const m = memory(Math.min(19.999, t));
        pads.forEach(({ x, y }, i) => {
          const active = memoryGame
            ? w.time >= 0 && m.watch && m.left > 0.15 && i === w.field[m.slot]
            : w.bodies[me]?.points % 6 === i;
          const r = memoryGame ? 65 : 46;
          circle(
            d,
            x,
            y,
            r,
            active ? gold : memoryGame ? "#57417c" : "#238b82",
          );
          circle(
            d,
            x,
            y,
            r - 4,
            active ? white : memoryGame ? "#b9a1e3" : "#96ffce",
            active ? 7 : 3,
          );
          if (memoryGame && w.field[7] > t && w.field[6] === i)
            circle(d, x, y, 56, "#83ff91", 9);
          if (memoryGame && w.bodies[me]?.flag === i + 1)
            circle(d, x, y, 50, white, 5);
        });
      },
      labels(text, t) {
        pads.forEach((q, i) =>
          text(
            memoryGame ? symbols[i] : i + 1,
            q.x,
            q.y * tilt,
            memoryGame ? 39 : 31,
            white,
          ),
        );
        if (memoryGame && w.time >= 0) {
          const m = memory(Math.min(19.999, t));
          text(
            (m.watch ? "Watch " : "Go ") + (m.index + 1) + "/" + m.size,
            28,
            -282,
            26,
            gold,
          );
          if (!m.watch) text(Math.ceil(m.left), 132, -282, 37, white);
        }
      },
      mark: (p) =>
        memoryGame ? (p.flag ? " ✓" : "") : " →" + ((p.points % 6) + 1),
    };
  }
  function bowling() {
    const fill = base("#523561", "#673036", "#fa6662", "#ffd399");
    corners((x, z) => {
      ball(x, 0, z, 46, 46, 46, "#834abc");
      for (const [dx, dz] of [
        [0, 11],
        [-10, -6],
        [10, -6],
      ])
        ball(x + dx, 42, z + dz, 6, 4, 6, navy);
    });
    const pieces = spots.map(() => {
      const g = group();
      ball(0, 13, 0, 14, 17, 14, white, g);
      drum(0, 28, 0, 8, 12, red, 16, g);
      ball(0, 38, 0, 10, 10, 10, white, g);
      return g;
    });
    return {
      paint(d, t) {
        fill(d);
        d.fillStyle = "#f5b978";
        for (let x = -260; x < 260; x += 52) d.fillRect(x, -260, 26, 520);
        for (const r of [103, 204]) circle(d, 0, 0, r, "#b3694e", 3);
        pins(t).forEach(({ x, y }, i) => {
          pieces[i].visible = w.field[i] <= t;
          pieces[i].position.set(x, 0, y);
        });
      },
      mark: (p) => (p.flag ? " ×" + p.flag : ""),
    };
  }
  function summit() {
    const fill = base("#b1eaff", "#6fb7dd", white, "#598acc");
    around(18, 336, (x, z, a, i) => {
      cone(x, -27, z, 65, 110, i % 2 ? "#446fa1" : "#788ed1");
      cone(x, 11, z, 25, 43, white);
    });
    const rocks = [0, 1, 2].map(() => {
      const g = group();
      drum(0, 0, 0, 23, 32, "#4c4966", 7, g).rotation.z = 0.7;
      ball(0, 0, 0, 22, 23, 22, "#65617b", g);
      ball(9, 16, 7, 9, 6, 8, "#b3b4cf", g);
      return g;
    });
    return {
      paint(d, t) {
        fill(d);
        circle(d, 0, 0, 190, "#9fe6ff");
        circle(d, 0, 0, 190, white, 6);
        d.save();
        d.rotate(t);
        d.strokeStyle = "#409ecc";
        d.lineWidth = 7;
        for (const x of [110, 135, 160]) {
          d.beginPath();
          d.moveTo(x - 12, -15);
          d.lineTo(x, 0);
          d.lineTo(x - 12, 15);
          d.stroke();
        }
        d.restore();
        rocks.forEach((g, i) => {
          const q = rock(t, i);
          g.position.set(q.x, 21, q.y);
          if (!reduced) g.rotation.z = -t * 6;
        });
      },
    };
  }
  function volcano() {
    const fill = base("#ff8254", "#6f3948", "#ffbf40", "#844955");
    around(18, 325, (x, z, a, i) => {
      drum(x, -32, z, 39, 60 + (i % 3) * 18, "#4a344a", 7);
      if (i % 3 === 2) drum(x, 17, z, 27, 4, "#ffac32", 7);
    });
    const bomb = group();
    ball(0, 0, 0, 21, 21, 21, navy, bomb);
    drum(0, 22, 0, 5, 12, gold, 12, bomb);
    const spark = ball(0, 30, 0, 9, 9, 9, red, bomb, true);
    return {
      paint(d, t) {
        fill(d);
        tiles(d, 65, "#713d50");
        const p = w.bodies[w.holder];
        bomb.visible = !!p;
        if (!p) return;
        bomb.position.set(p.x, 75, p.y);
        spark.scale.setScalar(reduced ? 9 : 9 + 3 * Math.sin(t * 16));
        circle(d, p.x, p.y, 39, "#ff5135", 8);
      },
      mark: (p) => (p.id === w.holder ? " !" : ""),
    };
  }
  const build = {
    1: stars,
    2: disco,
    4: reactor,
    5: parcels,
    7: () => course(true),
    8: () => course(false),
    10: bowling,
    14: summit,
    15: volcano,
  };
  return { labels() {}, mark: () => "", ...build[w.round]() };
}
