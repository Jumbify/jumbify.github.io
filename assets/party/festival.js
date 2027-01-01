// One-button events use the same input snapshots as the steering games.
// Public per-player progress lives in the arena frame. Hidden pop limits
// and future signals stay on the host and survive checkpoint recovery.
export const actionNames = {
  7: "Lock",
  9: "Jump",
  11: "Pump",
  12: "Tap",
  13: "Drop",
  16: "Boost",
};
export const soloBoard = (id) => [11, 12, 13, 16].includes(id);
export const slider = (t, i) => Math.sin(t * 3.4 + i * Math.PI) * 36;
export const lane = (t, i) => 1 + Math.sin(t * 2.1 + i);
export function boardStep(w, inputs, fx, dt) {
  const t = w.time,
    game = w.round,
    f = w.field;
  const trial = Math.min(3, Math.floor(t / 5)),
    elapsed = t % 5;
  if ((game === 11 || game === 12) && w.trial !== trial) {
    w.trial = trial;
    w.signal = 1.7 + Math.random() * 2.1;
    w.fake = 0.25 + Math.random() * (w.signal - 1);
    w.limit = 6 + Math.floor(Math.random() * 6);
    for (const p of w.bodies) {
      p.done = false;
      p.flag = 0;
      p.pump = 0;
    }
  }
  if (game === 12)
    f[0] =
      elapsed >= w.signal
        ? 2
        : elapsed > w.fake && elapsed < w.fake + 0.4
          ? 1
          : 0;
  for (const p of w.bodies) {
    if (!p.alive) continue;
    const { pressed, y } = inputs(p.id),
      i = p.id;
    const prize = (n) => {
      p.points += n;
      fx("prize", p);
    };
    if (game === 11 && !p.done) {
      if (pressed) {
        p.pump++;
        p.last = t;
        p.flag = p.pump;
        if (p.pump >= w.limit) {
          p.flag = -1;
          p.done = true;
          fx("miss", p);
        }
      }
      if (!p.done && p.pump && (t - p.last >= 0.8 || elapsed >= 4.98)) {
        prize(Math.round((p.pump * (p.pump + 1)) / 4));
        p.done = true;
        p.flag = -2;
      }
    }
    if (game === 12 && pressed && !p.done) {
      p.done = true;
      if (f[0] !== 2) {
        p.flag = -1;
        fx("miss", p);
      } else {
        p.flag = Math.max(1, Math.round((elapsed - w.signal) * 1000));
        prize(Math.max(1, 10 - Math.floor(p.flag / 80)));
      }
    }
    if (game === 13) {
      const base = i * 8;
      if (!p.width) {
        p.width = 48;
        p.center = 0;
        p.next = 0;
        f[base] = 48;
        f[base + 1] = 0;
      }
      if (pressed && t >= p.next) {
        p.next = t + 0.42;
        const offset = slider(t, i) - p.center,
          overlap = p.width - Math.abs(offset);
        if (overlap < 5) {
          p.width = 48;
          p.center = 0;
          p.height = 0;
          fx("miss", p);
        } else {
          p.width = overlap;
          p.center += offset / 2;
          p.height = (p.height || 0) + 1;
          for (let j = 6; j >= 4; j -= 2) {
            f[base + j] = f[base + j - 2];
            f[base + j + 1] = f[base + j - 1];
          }
          f[base + 2] = p.width;
          f[base + 3] = p.center;
          prize(Math.min(4, p.height));
        }
        f[base] = p.width;
        f[base + 1] = p.center;
      }
      p.flag = p.height || 0;
    }
    if (game === 16) raceStep(p, y, pressed, t, fx, dt);
  }
}

// The track scrolls past each runner. A narrow express lane pays extra
// distance but also puts the runner in the path of the swinging barriers.
function raceStep(p, y, pressed, t, fx, dt) {
  if (p.finished) return;
  p.y = Math.max(-1, Math.min(1, p.y + y * 4.2 * dt));
  if (pressed && t >= p.cool) {
    p.boost = t + 0.4;
    p.cool = t + 1.6;
  }
  const segment = Math.floor(p.x / 10);
  const speed =
    t < p.stun ? 0 : (p.y < -0.65 ? 6 : 4.5) + (t < p.boost ? 5 : 0);
  p.x += speed * dt;
  if (Math.floor(p.x / 10) > segment && p.x < 100) {
    if (Math.abs(p.y + 1 - lane(t, segment)) < 0.52) {
      p.stun = t + 0.85;
      fx("miss", p);
    } else fx("prize", p);
  }
  p.flag = +(t < p.stun);
  p.points = Math.floor(p.x);
  if (p.x >= 100) {
    p.finished = true;
    p.points = 100 + Math.floor(20 - t);
    fx("prize", p);
  }
}

export function drawBoard(w, c, disk, text, colors, me) {
  const t = Math.max(0, w.time),
    game = w.round,
    f = w.field;
  const gold = "#ffdf42",
    white = "#fff";
  const say = (s, x, y, size, color = white, max = 400) =>
    text(s, x, y, size, color, max);
  const box = (x, y, width, height, r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fill();
  };
  const base = c.createLinearGradient(0, -240, 0, 248);
  base.addColorStop(0, "#342577");
  base.addColorStop(1, "#100d35");
  c.fillStyle = base;
  c.beginPath();
  c.roundRect(-290, -248, 580, 496, 38);
  c.fill();
  if (game === 12) {
    const signal = Math.max(0, Math.min(2, Math.trunc(f[0])));
    const hue = ["#ffdf42", "#ff4169", "#63ffb5"][signal];
    for (const sign of [-1, 1]) {
      box(sign * 172 - 65, -232, 130, 48, 22, "#0e0e2a");
      for (const j of [-1, 0, 1]) {
        const x = sign * 172 + j * 39;
        disk(x, -208, 15, hue + "22");
        if (j === [0, -1, 1][signal]) disk(x, -208, 13, hue, white);
      }
    }
  }
  const title =
    game === 11
      ? "Pump · pause to bank"
      : game === 12
        ? ["WAIT", "STOP!", "GO!"][Math.max(0, f[0])]
        : game === 13
          ? "Land on the stack"
          : "↑ Fast lane · dodge red";
  say(
    title,
    0,
    -208,
    36,
    game === 12 ? [white, "#ff6688", "#6cff99"][Math.max(0, f[0])] : gold,
  );
  if (game === 11 || game === 12)
    say(
      "Heat " +
        Math.min(4, 1 + Math.floor(t / 5)) +
        " / 4   ·   " +
        Math.ceil(5 - (t % 5)) +
        "s",
      0,
      -161,
      24,
    );
  const n = w.bodies.length;
  for (const p of w.bodies) {
    const i = p.id,
      color = colors[i];
    if (game === 16) {
      const y = 32 + (i - (n - 1) / 2) * Math.min(88, 365 / n);
      say("#" + (i + 1), -254, y, 22, color);
      c.save();
      c.beginPath();
      c.rect(-225, y - 21, 450, 42);
      c.clip();
      c.fillStyle = i === me ? "#62579c" : "#333367";
      c.fillRect(-225, y - 21, 450, 42);
      c.fillStyle = "#937035";
      c.fillRect(-225, y - 21, 450, 10);
      c.fillStyle = "#ffffff77";
      for (let x = -240 - ((p.x * 23) % 48); x < 225; x += 48)
        c.fillRect(x, y + 3, 22, 2);
      for (let j = 0; j < 10; j++) {
        const x = -155 + ((j + 1) * 10 - p.x) * 23;
        c.fillStyle = j === 9 ? white : "#ff426a";
        c.fillRect(
          x,
          y + (j === 9 ? -21 : (lane(t, j) - 1) * 14 - 8),
          10,
          j === 9 ? 42 : 16,
        );
      }
      const cy = y + p.y * 14;
      box(-173, cy - 9, 33, 18, 7, p.flag ? "#ff426a" : color);
      box(-159, cy - 7, 10, 14, 3, "#171735");
      for (const dy of [-10, 7])
        for (const dx of [-170, -150]) box(dx, cy + dy, 8, 4, 1, "#080824");
      if (p.cool - t > 1.22) box(-202, cy - 4, 31, 8, 4, gold);
      if (p.flag) say("!", -116, cy, 26, gold);
      c.restore();
      say(p.points >= 100 ? "FIN" : p.points, 255, y, 22, color);
      continue;
    }
    const cols = Math.min(n, 4),
      x = ((i % cols) - (cols - 1) / 2) * 133,
      y = n > 4 ? -45 + Math.floor(i / 4) * 183 : 48;
    box(x - 62, y - 85, 124, 174, 18, i === me ? color : "#494385");
    box(x - 59, y - 82, 118, 168, 16, "#211d50");
    box(x - 58, y + 47, 116, 37, 14, i === me ? color + "77" : "#120e33");
    if (!p.alive) {
      say("Away", x, y, 22, "#ccc");
      continue;
    }
    if (game === 11) {
      c.strokeStyle = white;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x - 10, y + 30, x, y + 46);
      c.stroke();
      const radius = 26 + Math.max(0, p.flag) * 2.5;
      if (p.flag === -1) {
        for (let k = 0; k < 10; k++)
          disk(
            x + 40 * Math.cos(k * 0.628),
            y - 12 + 40 * Math.sin(k * 0.628),
            4,
            color,
          );
      } else {
        disk(x, y - 12, radius, color, white);
        disk(
          x - radius * 0.4,
          y - 12 - radius * 0.55,
          radius * 0.14,
          "#ffffffaa",
        );
        box(x - 6, y - 13 + radius, 12, 7, 2, color);
      }
      say(
        p.flag === -1
          ? "POP"
          : p.flag === -2
            ? "SAFE"
            : "+" + Math.round((p.flag * (p.flag + 1)) / 4),
        x,
        y - 10,
        25,
      );
    } else if (game === 12) {
      const cy = y - 27 + 3 * Math.sin(t * 4 + i);
      disk(x, cy, 34, color, "#0e0d28", 5);
      box(x - 27, cy - 13, 54, 26, 12, "#11112a");
      for (const dx of [-11, 11]) {
        if (p.flag < 0) say("×", x + dx, cy, 19, "#ff496a");
        else box(x + dx - 4, cy - 7, 8, p.flag > 0 ? 14 : 11, 4, white);
      }
      say(
        p.flag < 0 ? "Early" : p.flag > 0 ? p.flag + "ms" : "…",
        x,
        y + 26,
        24,
        color,
        119,
      );
    } else {
      const b = i * 8;
      c.fillStyle = color;
      for (let j = 0; j < Math.min(p.flag, 3); j++)
        c.fillRect(
          x + f[b + 3 + 2 * j] - f[b + 2 + 2 * j] / 2,
          y + 22 - 16 * j,
          f[b + 2 + 2 * j],
          14,
        );
      const moving = x + slider(t, i);
      c.fillStyle = "#ffdf4228";
      c.fillRect(
        moving - f[b] / 2,
        y - 33,
        Math.max(1, f[b]),
        70 - 16 * Math.min(p.flag, 3),
      );
      c.fillStyle = gold;
      c.fillRect(moving - 2, y - 80, 4, 35);
      c.fillRect(x + slider(t, i) - f[b] / 2, y - 45, Math.max(1, f[b]), 12);
      c.fillStyle = white;
      c.fillRect(x - 24, y + 38, 48, 5);
    }
    say("#" + (i + 1) + " · " + p.points, x, y + 66, 25, color, 120);
  }
}
