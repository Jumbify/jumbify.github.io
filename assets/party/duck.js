import { checkpoint, loop, realtime, controller } from "./realtime.js";
import { pond, step, tell, ask, guess, wanted, snapshot, restore, news, looks, phases, size, suspense, thinking, toys } from "./pond.js";
import { duck, crown, toyArt, taskArt, picture, yellow } from "./duck-art.js";
import { gains } from "./motion.js";
import { tone, say, soundButton } from "./sound.js";
import { water as deep } from "./water.js";

export const colors = [
  "#ff5f7e",
  "#4bc7ff",
  "#6fe06a",
  "#c79bff",
  "#ff9a3d",
  "#ffffff",
  "#ff9bea",
  "#3fe0c5",
];
const corners = ["top left", "top right", "bottom left", "bottom right"];
export const taskText = (kind, what) =>
  [
    `Stop beside the ${toys[what]}`,
    `Swim around the ${toys[what]}`,
    `Touch the ${corners[what]} corner`,
    "Spin in circles",
    "Follow another duck",
    `Visit the ${toys[what]} twice`,
    `Spin beside the ${toys[what]}`,
  ][kind];
// Pushes labels apart until none overlap.
function spread(points, gap) {
  for (let n = 0; n < 40; n++)
    for (const a of points)
      for (const b of points) {
        const dx = a.x - b.x, dy = a.y - b.y, away = Math.hypot(dx, dy);
        if (a === b || away >= gap) continue;
        const k = (gap - away) / 2 / (away || 1);
        a.x += away ? dx * k : 1;
        a.y += dy * k;
        b.x -= dx * k;
        b.y -= dy * k;
      }
  return points;
}
const face = "ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";

function sprite(art) {
  const image = new Image();
  image.src = "data:image/svg+xml," + encodeURIComponent(picture(art));
  return image;
}

function painter(canvas, world, players) {
  const { width, height } = world;
  canvas.width = width * 2;
  canvas.height = height * 2;
  const c = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Keep only five seconds of public positions on this screen. Nothing is
  // recorded on the server or added to the host's session checkpoint.
  const trails = world.ducks.map(() => []);
  let sample = -Infinity, lastLook = -1;
  const plain = sprite(duck(yellow));
  const mine = colors.map((color) => sprite(duck(color)));
  const things = toys.map((name) => sprite(toyArt[name]));
  // Turn a duck only once it clearly heads the other way.
  const side = world.ducks.map((d) => (Math.cos(d.face) < 0 ? -1 : 1));
  c.font = "900 22px " + face;
  const names = players.map(({ name }) => {
    let text = name;
    while (c.measureText(text).width > 170) text = text.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
    return text;
  });
  // The pool is 3D, with names and messages on this canvas above it. A browser
  // with no WebGL 2 gets everything on this canvas, flat.
  let pool, tries = 0;
  function dive() {
    pool = deep(world, colors);
    if (pool) canvas.after(pool.canvas);
  }
  dive();
  let backdrop;
  function tub() {
    backdrop = document.createElement("canvas");
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const g = backdrop.getContext("2d");
    g.scale(2, 2);
    g.fillStyle = "#43bdee";
    g.fillRect(0, 0, width, height);
    g.strokeStyle = "#ffffff38";
    g.lineWidth = 5;
    g.lineCap = "round";
    for (let y = 26, row = 0; y < height; y += 54, row++)
      for (let x = row % 2 ? 20 : 78; x < width; x += 132) {
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 13, y - 11, x + 26, y);
        g.quadraticCurveTo(x + 39, y + 11, x + 52, y);
        g.stroke();
      }
  }
  function draw(image, x, y, size, turn = 0, flip = 1) {
    if (!image.complete || !image.naturalWidth) return;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(flip, 1);
    c.drawImage(image, -size / 2, -size / 2, size, size);
    c.restore();
  }
  function text(label, x, y, size, color = "#fff", max = width * 0.92) {
    c.font = "900 " + size + "px " + face;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = Math.max(5, size / 6);
    // Keep a name in the corner on screen.
    const half = Math.min(max, c.measureText(label).width) / 2 + 10;
    x = Math.max(half, Math.min(width - half, x));
    c.strokeStyle = "#4a2c05";
    c.strokeText(label, x, y, max);
    c.fillStyle = color;
    c.fillText(label, x, y, max);
  }
  function badge(label, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = "#fff";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#4a2c05";
    c.stroke();
    c.fillStyle = "#4a2c05";
    c.font = "900 " + r * 1.15 + "px " + face;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, x, y + 1);
  }
  function rings(x, y, age, big = 1) {
    if (age < 0 || age > 0.9) return;
    c.strokeStyle = `rgba(255,255,255,${1 - age / 0.9})`;
    c.lineWidth = 6;
    for (const r of [20, 46]) {
      c.beginPath();
      c.ellipse(x, y + 10, (r + age * 70) * big, (r + age * 70) * 0.6 * big, 0, 0, 7);
      c.stroke();
    }
    c.fillStyle = "#fff";
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      c.beginPath();
      c.arc(
        x + Math.cos(a) * (18 + age * 90) * big,
        y + Math.sin(a) * (10 + age * 40) * big - Math.sin(Math.min(1, age / 0.7) * Math.PI) * 34,
        6 * (1 - age / 0.9),
        0,
        7,
      );
      c.fill();
    }
  }
  function flat() {
    const { time: t, done } = world;
    if (!backdrop) tub();
    c.drawImage(backdrop, 0, 0, width, height);
    function float(toy, i) {
            c.fillStyle = "#1687bb55";
      c.beginPath();
      c.ellipse(toy.x, toy.y + 24, 42, 14, 0, 0, 7);
      c.fill();
      draw(things[i], toy.x, toy.y, 84, Math.sin(t * 1.6 + i) * 0.07);
    }
    // Lower on the screen is closer, so nothing hides a toy completely.
    const floating = [...world.ducks, ...world.toys.map((toy, i) => ({ toy, i, y: toy.y + 4 }))];
    for (const d of floating.sort((a, b) => a.y - b.y)) {
      if (d.toy) {
        float(d.toy, d.i);
        continue;
      }
      const cos = Math.cos(d.face);
      if (Math.abs(cos) > 0.2) side[d.id] = Math.sign(cos);
      const sunk = d.sunk > -9 ? t - d.sunk : -1;
      const known = d.who >= 0;
      if (sunk > 1.1 && !known) continue;
      if (done && known) continue;
      const hop = known && sunk >= 0 && sunk < 0.9 ? Math.sin((sunk / 0.9) * Math.PI) * 60 : 0;
      c.save();
      if (done) c.globalAlpha = 0.35;
      else if (sunk >= 0 && !known) c.globalAlpha = Math.min(1, 1.1 - sunk);
      c.fillStyle = "#1687bb66";
      c.beginPath();
      c.ellipse(d.x, d.y + 17, 25, 9, 0, 0, 7);
      c.fill();
      const paddle = d.moving ? Math.sin(t * 13 + d.id) * 0.13 : Math.sin(t * 2 + d.id) * 0.04;
      const over = sunk < 0 ? 0 : known ? Math.min(1, sunk / 0.9) * Math.PI * 2 : Math.min(1, sunk / 0.3) * Math.PI;
      draw(known ? mine[d.who] : plain, d.x, d.y - hop + Math.sin(t * 2.4 + d.id * 1.7) * 2, known ? 70 : 62, paddle + over, side[d.id]);
      c.restore();
      if (sunk >= 0) rings(d.x, d.y, sunk);
    }
    if (done)
      for (const d of world.ducks)
        if (d.who >= 0) draw(mine[d.who], d.x, d.y, 60 + 30 * Math.min(1, (t - done.at) / 0.25), 0, side[d.id]);
  }
  // `direct` means this device runs the round, so positions need no smoothing.
  return function (direct) {
    const { time: t, done } = world;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, width, height);
    let solid = pool?.draw(direct);
    // After a graphics crash, build the pool again.
    if (!solid && tries++ % 30 === 0) {
      dive();
      solid = pool?.draw(direct);
    }
    const place = solid ? pool.place : (x, y) => [x, y];
    if (!solid) flat();
    for (const d of world.ducks) {
      if (d.who < 0 || t - d.sunk < 0.9) continue;
      const [x, y] = place(d.x, d.y);
      text(names[d.who], x, y < 80 ? y + 54 : y - 50, done ? 26 : 20, colors[d.who]);
    }
    if (done) return text("Here’s who was who", width / 2, height * 0.09, width / 16, "#fff27a");
    if (t < 0) return text(t < -3 ? "Which one is you?" : Math.ceil(-t), width / 2, height / 2, t < -3 ? width / 11 : width / 5, "#fff27a");
    if (world.phase === phases.swim) {
      if (lastLook !== world.look) {
        lastLook = world.look;
        for (const trail of trails) trail.length = 0;
      }
      if (t - sample >= 0.08) {
        sample = t;
        for (const d of world.ducks) {
          const trail = trails[d.id];
          trail.push([d.x, d.y, t]);
          while (trail[0][2] < t - 5) trail.shift();
        }
      }
      const [kind, , at] = world.news;
      if (kind === news.task && t - at < 2) text("Someone completed their task!", width / 2, height * 0.09, width / 18, "#fff27a");
      else if (!world.look && t < 1.4) text("Find your duck!", width / 2, height / 2, width / 11, "#fff27a");
      else if (world.look && world.until - t > 20.5) text("Keep swimming!", width / 2, height / 2, width / 11, "#fff27a");
      return;
    }
    const [accused, since, by] = world.accused;
    if (world.phase === phases.guess) {
      for (const { x, y, id } of spread(world.ducks.filter((d) => d.who < 0 && d.sunk === -9).map((d) => {
        const [x, y] = place(d.x, d.y, 30);
        return { x, y: Math.max(20, y - (solid ? 24 : 38)), id: d.id };
      }), 40)) badge(id + 1, x, y, 18);
      if (world.until - t > thinking - 3) text("Freeze! Who’s a real player?", width / 2, height * 0.09, width / 17, "#fff27a");
      return;
    }
    if (accused < 0) {
      if (world.until - since > 1) text("Nobody named a duck", width / 2, height / 2, width / 14, "#fff27a");
      return;
    }
    const target = world.ducks[accused],
      [x, y] = place(target.x, target.y, 15),
      known = target.sunk > -9;
    // A spotlight that closes in while everyone waits to find out.
    const wait = reduced.matches ? 1 : Math.max(0, Math.min(1, (t - since) / suspense));
    c.fillStyle = `rgba(6, 34, 52, ${known ? 0.35 : 0.3 + wait * 0.4})`;
    c.save();
    c.beginPath();
    if (solid) {
      // Only the pool goes dark, not the page around it.
      const [a, b, e, f] = [[-28, -28], [width + 28, -28], [width + 28, height + 28], [-28, height + 28]].map(([u, v]) => place(u, v, 13));
      c.moveTo((a[0] + b[0]) / 2, a[1]);
      for (const [p, q] of [[b, e], [e, f], [f, a], [a, b]]) c.arcTo(...p, ...q, 56);
      c.closePath();
      c.clip();
      c.beginPath();
    }
    c.rect(0, 0, width, height);
    const beam = known ? 90 : 170 - 100 * wait;
    c.moveTo(x + beam, y);
    c.arc(x, y, beam, 0, Math.PI * 2);
    c.fill("evenodd");
    c.restore();
    const low = y < height * 0.4 ? 0.72 : 0.2;
    const who = players.flatMap((_, i) => (by & (1 << i) ? [names[i]] : []));
    const callers = who.length < 3 ? who.join(" and ") : who.length + " players";
    if (!known) {
      const trail = trails[accused];
      if (trail.length > 1) {
        const end = Math.floor((trail.length - 1) * wait);
        c.save();
        c.lineCap = "round";
        c.beginPath();
        for (let i = 0; i <= end; i++) {
          const [u, v] = trail[i];
          c.lineTo(...place(u, v, 10));
        }
        c.strokeStyle = "#07314d";
        c.lineWidth = 10;
        c.stroke();
        c.strokeStyle = "#fff27a";
        c.lineWidth = 5;
        c.setLineDash([4, 11]);
        c.stroke();
        c.restore();
        const [u, v] = trail[end];
        c.beginPath();
        c.arc(...place(u, v, 10), 9, 0, 2 * Math.PI);
        c.fillStyle = "#fff27a";
        c.fill();
        c.strokeStyle = "#07314d";
        c.lineWidth = 4;
        c.stroke();
      }
      text(callers, width / 2, height * low, width / 16);
      text(`${who.length > 1 ? "say" : "says"} ${accused + 1} is real…`, width / 2, height * low + width / 14, width / 16, "#fff27a");
      badge(accused + 1, x, Math.max(24, y - 62), 24);
    } else {
      const caught = target.who >= 0;
      const age = Math.max(0, t - target.sunk);
      if (!reduced.matches && age < 0.9) {
        rings(x, y, age, 1.5);
        if (caught) {
          for (let i = 0; i < 18; i++) {
            const angle = (i / 18) * Math.PI * 2;
            const distance = 40 + age * (130 + (i % 3) * 80);
            c.save();
            c.translate(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance + 180 * age ** 2);
            c.rotate(angle + age * 8);
            c.globalAlpha = 1 - age / 0.9;
            c.fillStyle = [colors[target.who], "#fff27a", "#fff"][i % 3];
            c.fillRect(-5, -10, 10, 20);
            c.restore();
          }
        }
      }
      const grow = reduced.matches ? 1 : 1 + 0.25 * Math.max(0, 1 - age / 0.25);
      const title = caught ? `It’s ${players[target.who].name}!`.toUpperCase() : "Just a duck!";
      text(title, width / 2, height * low, (width / 9) * grow, caught ? colors[target.who] : "#fff");
      text(`${callers}  ${caught ? "+2" : "−1"}${who.length > 1 ? " each" : ""}`, width / 2, height * low + width / 10, width / 19, "#fff27a");
    }
  };
}

let current;
export function disposeDuck() {
  current?.close();
  current = null;
}
export function duckPacket(data) {
  if (!current || current.turn !== data.turn) return;
  if (data.arena) current.display?.(data.arena);
  else if (data.tell) current.tell?.(data.tell);
  else if (data.ask) current.ask?.(data.ask);
  else if (data.guess) current.guess?.(data.from, data.pick);
  else current.net.receive(data);
}

const list = (names) =>
  names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);

function results(room, g, send, escape) {
  const { players, host, me, round, rounds, phase, recap } = g;
  const leader = host || g.owner;
  const won = gains(players);
  const final = phase === "podium";
  const top = Math.max(...players.map((p) => p.score));
  const best = Math.max(...won);
  const stars = players.flatMap((p, i) => ((final ? p.score === top : best > 0 && won[i] === best) ? [i] : []));
  const self = (i) => !host && i === me;
  const name = (i) => (self(i) ? "You" : escape(players[i].name));
  const [star] = stars;
  const { tasks, hits, wrong } = recap;
  const headline = final
    ? stars.length > 1
      ? "It’s a tie!"
      : `${name(star)} ${self(star) ? "win" : "wins"}!`
    : stars.length > 1
      ? "It’s a tie this round!"
      : stars.length
        ? `${name(star)} had the best round!`
        : "What a crowd!";
  // Who found whom is the part everyone wants to hear. The TV has it all, and
  // a phone keeps to its own part so the scores stay on screen.
  const found = hits.flat();
  const lines = players.flatMap((_, i) => {
    const got = hits[i].filter((k) => host || self(i) || self(k));
    return got.length ? [`${name(i)} found ${list(got.map((k) => (self(k) ? "you" : escape(players[k].name))))}`] : [];
  });
  if (!host) {
    if (tasks[me]) lines.unshift(`${tasks[me]} ${tasks[me] > 1 ? "tasks" : "task"}: +${tasks[me]}`);
    if (!found.includes(me) && !recap.absent?.includes(me)) lines.push("Nobody found you: +2");
    if (wrong[me]) lines.push(`${wrong[me]} wrong ${wrong[me] > 1 ? "guesses" : "guess"}: −${wrong[me]}`);
  } else if (!found.length) lines.push("Nobody got found.");
  const story = lines.map((line) => `<span>${line}</span>`).join("");
  const rank = (i) => 1 + players.filter((p) => p.score > players[i].score).length;
  const rows = players
    .map((_, i) => i)
    .sort((a, b) => players[b].score - players[a].score)
    .map(
      (i) =>
        `<div class="${stars.includes(i) ? "lead" : ""}"><i>${rank(i)}</i>${picture(duck(colors[i]), "od-mini")}<span>${escape(players[i].name)}${self(i) ? " (you)" : ""}</span>${host && tasks[i] ? `<u role="img" aria-label="${tasks[i]} of ${looks} tasks">${"✓".repeat(tasks[i])}</u>` : ""}${won[i] ? `<em class="gain">+${won[i]}</em>` : ""}<b>${players[i].score}</b></div>`,
    )
    .join("");
  const flock = (stars.length ? stars : [-1])
    .map((i) => picture(duck(colors[i], final ? crown : ""), "od-duck"))
    .join("");
  room.innerHTML = `<section class="od-results${final ? " od-final" : ""}">
    <div class="od-pool" style="--ducks:${stars.length || 1}"><div>${flock}</div></div>
    <div class="od-verdict"><small>Round ${round} of ${rounds}</small><h2>${headline}</h2>
      <p class="od-story">${story && final ? "<span>Last round:</span>" : ""}${story}</p>
      <div class="standings">${rows}</div>
      ${final ? (leader ? '<button id="reset">Play again</button>' : "<p>Waiting for the host…</p>") : "<p>Next round coming up…</p>"}
    </div></section>`;
  if (leader && final) room.querySelector("#reset").onclick = () => send({ type: "reset" });
}

export function renderDuck(room, g, send, escape) {
  const { turn, players, host, me, round, rounds, phase } = g;
  const leader = host || g.owner;
  if (current?.turn === turn) {
    if (leader) current.sync();
    return;
  }
  disposeDuck();
  if (phase !== "playing") return results(room, g, send, escape);
  gains(players);

  let path, world, status;
  let stop = () => {},
    unbind = () => {};
  const net = realtime(g, send, (value) => {
    if (path && path.textContent !== value) path.textContent = value;
  });
  const told = [];
  const report = () => {
    if (!world?.done || world.time - world.done.at < 4) return;
    const { tasks, hits, wrong } = world.done;
    send({ type: "finish", tasks, hits, wrong, turn });
  };
  // Tell each phone only about its own duck, whenever that changes.
  function inform(all) {
    for (let i = 0; i < players.length; i++) {
      const mine = g.owner && i === me;
      const state = tell(world, i);
      const picking = world.phase === phases.guess ? world.look + 1 : 0;
      const key = state.join() + "/" + picking;
      if (!all && told[i]?.key === key) continue;
      const fresh = all || told[i]?.picking !== picking;
      told[i] = { key, picking };
      if (mine) current.tell(state);
      else send({ type: "tell", to: i, tell: state, turn });
      if (!picking || !fresh) continue;
      if (mine) current.ask(ask(world, i));
      else send({ type: "ask", to: i, ask: ask(world, i), turn });
    }
  }
  let saveWorld;
  current = {
    turn,
    net,
    guess(from, pick) {
      if (leader && world) guess(world, from, pick);
    },
    sync() {
      report();
      inform(true);
    },
    close() {
      saveWorld?.close();
      stop();
      unbind();
      net.close();
    },
  };
  const reset = '<button class="quiet" id="reset">Back to lobby</button>';
  if (host) {
    room.innerHTML = `<section class="od-stage"><div class="od-view"><canvas aria-label="Pool full of ducks"></canvas></div><aside>
      <small>Round ${round} of ${rounds} · <span class="od-look"></span></small>
      <h2 class="od-clock"></h2>
      <p id="tip" role="status">Move your stick and watch for a duck that copies you.</p>
      <div class="od-wanted"><p>Watch for these tasks</p><ul></ul></div>
      <div class="od-names">${players.map((p, i) => `<div>${picture(duck(colors[i]), "od-mini")}<span>${escape(p.name)}</span><b class="od-call"></b></div>`).join("")}</div>
      <button class="quiet" id="sound"></button>${reset}</aside></section>`;
    status = room.querySelector("#tip");
  } else {
    room.innerHTML = `<section class="od-phone${g.phonesOnly ? " od-handheld" : ""}" style="--p:${colors[me]}">
      <div class="od-top"><small>Round ${round} of ${rounds} · <span id="path">${g.owner ? "Host" : "Relay"}</span></small>${g.phonesOnly ? "" : `<h2>${escape(players[me].name)}</h2>`}</div>
      ${g.phonesOnly ? '<div class="od-view"><canvas aria-label="Pool full of ducks"></canvas></div>' : ""}
      <div class="od-task"><div></div><p></p><div class="od-bar"><i></i></div></div>
      <p role="status"></p>
      <div class="od-pad"><div id="stick" aria-label="Drag to swim"><i></i></div></div>
      <div class="od-ask" hidden></div></section>`;
    path = room.querySelector("#path");
    const phone = room.querySelector(".od-phone");
    const line = phone.querySelector("p[role]");
    const task = phone.querySelector(".od-task");
    const sheet = phone.querySelector(".od-ask");
    let was = [];
    current.tell = (next) => {
      const [phase, look, kind, what, amount, found, zone, going] = next;
      const stage = phase === phases.swim ? going : phase + 1;
      phone.dataset.stage = stage;
      phone.classList.toggle("od-found", !!found);
      if (was[2] !== kind || was[3] !== what || !was.length) {
        task.firstElementChild.innerHTML = picture(taskArt(kind, what));
        task.querySelector("p").textContent = taskText(kind, what);
      }
      task.classList.toggle("od-ready", amount === 10);
      task.querySelector("i").style.width = amount * 10 + "%";
      if (amount === 10 && was[4] < 10) navigator.vibrate?.(60);
      if (found && was[5] === 0) navigator.vibrate?.([120, 60, 120, 60, 300]);
      if (kind === 5 && amount < 10 && was[4] !== amount && amount > 0) navigator.vibrate?.(35);
      was = next;
      sheet.hidden = stage !== 2;
      line.textContent = instruction();
      function instruction() {
        if (stage === 0) return `You start in the ${corners[zone]}. Watch for a wiggle.`;
        if (stage === 2) return "";
        if (stage === 3) return g.phonesOnly ? "Friend or decoy?" : "Watch the TV…";
        if (found) return "You’re spotted! Keep swimming and guess at the next freeze.";
        if (amount === 10) return "+1 task point! Keep acting like a duck.";
        if (!look) return `Look ${corners[zone]}. Wiggle your stick to find your duck.`;
        if (kind === 5) {
          if (amount >= 7) return `Go back to the ${toys[what]}!`;
          return amount >= 3 ? "Swim farther away from the toy." : "Touch the toy, swim away, then return.";
        }
        if (kind === 6) return "Get close, then circle your stick once.";
        return "Do your task and blend in.";
      }
    };
    current.ask = (all) => {
      const [own, pick, count] = all;
      const jobs = Array.from({ length: count }, (_, i) => all.slice(3 + i * 2, 5 + i * 2));
      const things = toys.map((name, i) => [name, ...all.slice(3 + count * 2 + i * 2, 5 + count * 2 + i * 2)]);
      const rest = all.slice(3 + count * 2 + toys.length * 2);
      const ducks = Array.from({ length: rest.length / 3 }, (_, id) => ({ id, x: rest[id * 3], y: rest[id * 3 + 1], who: rest[id * 3 + 2] })).filter((d) => d.who > -2);
      const { width, height } = size(players.length, g.phonesOnly);
      spread(ducks, width / 17);
      const r = width / 32;
      sheet.innerHTML = `<h2>Who’s a real player?</h2>
        <p>Watch for these tasks · ${jobs.map(([kind, what]) => taskText(kind, what).toLowerCase()).join(" · ")}</p>
        <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Map of the pool">${things.map(([name, x, y]) => `<g transform="translate(${x} ${y}) scale(${width / 800})" opacity=".55">${toyArt[name]}</g>`).join("")}
        ${ducks.map(({ id, x, y, who }) => `<g data-duck="${id}"${id === own ? " data-own" : ""}${who >= 0 ? ` data-who="${who}"` : ""} transform="translate(${x} ${y})"><circle r="${r}"${who >= 0 ? ` style="fill:${colors[who]}"` : ""}/><text font-size="${id === own ? r * 0.85 : r * 1.15}" y="${r * 0.38}" text-anchor="middle">${id === own ? "You" : who >= 0 ? "" : id + 1}</text></g>`).join("")}</svg>
        <div class="od-choose"><button id="accuse" disabled>Tap a duck</button><button id="skip" class="quiet">Skip</button></div>
        <p class="od-stakes">Right: +2 points. Wrong: −1.</p>`;
      const name = sheet.querySelector("#accuse");
      const skip = sheet.querySelector("#skip");
      const pool = sheet.querySelector("svg");
      let chosen = -1;
      const lock = (id) => {
        pool.classList.add("od-locked");
        name.disabled = skip.disabled = true;
        name.textContent = id < 0 ? "Skipped" : `You picked ${id + 1}`;
        skip.hidden = true;
        sheet.querySelector(".od-stakes").textContent = "Waiting for everyone…";
      };
      const mark = (id) => {
        chosen = id;
        pool.querySelector(".od-chosen")?.classList.remove("od-chosen");
        const one = pool.querySelector(`[data-duck="${id}"]`);
        one?.classList.add("od-chosen");
        if (one) pool.append(one);
      };
      if (pick > -2) {
        mark(pick);
        return lock(pick);
      }
      pool.onclick = (e) => {
        if (pool.matches(".od-locked")) return;
        const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(pool.getScreenCTM().inverse());
        const [near] = ducks.filter((d) => d.who < 0 && d.id !== own).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
        if (!near || Math.hypot(near.x - at.x, near.y - at.y) > width / 9) return;
        mark(near.id);
        name.disabled = false;
        name.textContent = `${near.id + 1} is real!`;
      };
      const settle = (id) => {
        lock(id);
        if (g.owner) current.guess(me, id);
        else send({ type: "guess", pick: id, turn });
      };
      name.onclick = () => settle(chosen);
      skip.onclick = () => settle(-1);
    };
    unbind = controller(room.querySelector("#stick"), document.createElement("button"), { move: net.move, press() {} });
  }
  if (g.owner)
    path.insertAdjacentHTML("afterend", ' · <button class="quiet" id="sound"></button> · <button class="quiet" id="reset">End match</button>');
  if (leader) {
    room.querySelector("#reset").onclick = () => {
      if (confirm("Leave the match and clear scores?")) send({ type: "reset" });
    };
    soundButton(room.querySelector("#sound"));
  }
  if (!host && !g.phonesOnly) return;

  world = pond(players.length, g.phonesOnly);
  if (leader) saveWorld = checkpoint(world, g);
  const paint = painter(room.querySelector("canvas"), world, players);
  const clock = room.querySelector(".od-clock") ?? room.querySelector(".od-top small").appendChild(document.createElement("b"));
  let last, heard;
  function show() {
    paint(leader);
    const { phase, look } = world;
    const still = phase === phases.reveal || world.done;
    const left = still ? -1 : Math.max(0, Math.ceil(Math.min(world.until - world.time, world.until - (look ? 0 : Math.max(0, world.time)))));
    if (last !== left) {
      last = left;
      clock.textContent = still ? (host ? "\u00a0" : "") : (host ? "" : " · ") + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
      clock.classList.toggle("od-late", left >= 0 && left <= 5);
    }
    if (!host) return;
    const state = [world.finished, world.news[2], world.accused[0], phase, look, world.time > 0, !!world.done, world.picks.filter((p) => p !== null).length].join();
    if (heard === state) return;
    heard = state;
    room.querySelector(".od-look").textContent = `Swim ${look + 1} of ${looks}`;
    const [id, , by] = world.accused;
    const target = world.ducks[id];
    const verdict = target && target.sunk > -9;
    for (const [i, label] of room.querySelectorAll(".od-call").entries()) {
      label.textContent = !(by & (1 << i)) ? "" : verdict ? (target.who < 0 ? "−1" : "+2") : `#${id + 1}`;
    }
    if (world.done) status.textContent = "Every duck shows its true colors.";
    else if (phase === phases.guess) {
      const ready = world.picks.filter((p) => p !== null).length;
      status.textContent = `Pick a duck on your phone, or skip. ${ready} of ${players.length} ready.`;
    } else if (phase === phases.reveal) {
      if (!target) status.textContent = "Guesses locked.";
      else if (!verdict) status.textContent = "Follow the trail. Friend or decoy?";
      else status.textContent = target.who < 0 ? "The decoy fooled you!" : `${players[target.who].name} got caught!`;
    } else {
      status.textContent = look ? "Do your task. Watch for copycats." : "Move your stick and watch for a duck that copies you.";
    }
    room.querySelector(".od-wanted ul").innerHTML = wanted(world).map(([kind, what]) => `<li>${taskText(kind, what)}</li>`).join("");
    for (const d of world.ducks)
      if (d.who >= 0 && d.sunk > -9) room.querySelectorAll(".od-names > div")[d.who].classList.add("out");
  }
  if (!leader) {
    current.display = (frame) => {
      restore(world, frame);
    };
    // Frames arrive 25 times a second, and the water moves between them.
    stop = loop((dt) => (world.time += dt), show);
    return;
  }
  current.sync();
  let published = -Infinity,
    reported = false;
  function effect(type, who) {
    if (type === "task") for (const [i, hz] of [660, 880].entries()) tone(hz, hz * 1.02, 0.18, i * 0.11);
    if (type === "freeze") for (const [i, hz] of [990, 660, 440].entries()) tone(hz, hz, 0.16, i * 0.09);
    if (type === "go") tone(440, 880, 0.3);
    // A drum roll of sorts, up to the answer.
    if (type === "accuse") for (let i = 0; i < 12; i++) tone(150 + i * 9, 120, 0.09, i * (suspense / 12));
    if (type === "duck") {
      tone(680, 370, 0.12);
      tone(570, 185, 0.28, 0.15);
    }
    if (type === "player") {
      for (const [i, hz] of [523, 659, 784, 1047, 1047].entries()) for (const part of [1, 1.5]) tone(hz * part, hz * part, 0.26, i * 0.12);
      say(`It’s ${players[who].name}!`);
    }
  }
  stop = loop(
    (dt) => {
      const before = Math.ceil(-world.time);
      const playing = !world.done;
      step(world, net.read, dt, effect);
      saveWorld.tick();
      if (before > 0 && before < 4 && Math.ceil(-world.time) !== before) tone(before === 1 ? 660 : 330, before === 1 ? 960 : 330, 0.14);
      if (playing && world.done) for (const [i, hz] of [523, 659, 784].entries()) tone(hz, hz, 0.22, 0.1 + i * 0.12);
      if (!reported && world.done && world.time - world.done.at >= 4) {
        reported = true;
        report();
      }
    },
    () => {
      show();
      inform();
      if (g.phonesOnly && world.time - published >= 1 / 25) {
        send({ type: "arena", arena: snapshot(world), turn });
        published = world.time;
      }
    },
  );
}
