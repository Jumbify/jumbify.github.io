import { loop, realtime, controller } from "./realtime.js";
import { pond, step, tell, snapshot, restore, news, seconds, grace, toys } from "./pond.js";
import { duck, crown, toyArt, picture, yellow } from "./duck-art.js";
import { gains } from "./motion.js";
import { tone, soundButton } from "./sound.js";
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
  // The pool is 3D where the device can manage it, with names and messages on
  // this canvas above it. Otherwise this canvas draws everything, flat.
  const pool = deep(world, colors);
  if (pool) canvas.after(pool.canvas);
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
    const { time: t, news: heard, done } = world;
    if (!backdrop) tub();
    c.drawImage(backdrop, 0, 0, width, height);
    function float(toy, i) {
      const age = heard[0] === news.toy && heard[1] === i ? t - heard[2] : 9;
      const jump = Math.max(0, 1 - age / 1.2);
      c.fillStyle = "#1687bb55";
      c.beginPath();
      c.ellipse(toy.x, toy.y + 24, 42, 14, 0, 0, 7);
      c.fill();
      rings(toy.x, toy.y, age, 1.3);
      draw(things[i], toy.x, toy.y - 10 * jump, 84 * (1 + jump * 0.35), Math.sin(t * 1.6 + i) * 0.07 + Math.sin(age * 22) * 0.3 * jump);
    }
    world.hands.forEach(({ crumb: [x, y, at] }) => {
      const age = t - at;
      if (age < 0 || age > 3) return;
      c.fillStyle = "#fff0c9";
      c.strokeStyle = "#a8691f";
      c.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        c.beginPath();
        c.arc(x + Math.cos(i * 2.4) * 5 * Math.sqrt(i) * 2, y + Math.sin(i * 2.4) * 4 * Math.sqrt(i) * 2, 6 * (1 - age / 4), 0, 7);
        c.fill();
        c.stroke();
      }
    });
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
      if (sunk > (known ? 2.2 : 1.1) && !done) continue;
      if (done && known) continue;
      const lunge = t - d.lunge;
      const hop = lunge < 0.36 ? Math.sin((lunge / 0.36) * Math.PI) * 24 : 0;
      c.save();
      if (done) c.globalAlpha = d.sunk > -9 ? 0 : 0.35;
      else if (sunk >= 0) c.globalAlpha = Math.min(1, (known ? 2.2 : 1.1) - sunk);
      c.fillStyle = "#1687bb66";
      c.beginPath();
      c.ellipse(d.x, d.y + 17, 25, 9, 0, 0, 7);
      c.fill();
      const paddle = d.moving ? Math.sin(t * 13 + d.id) * 0.13 : Math.sin(t * 2 + d.id) * 0.04;
      const over = sunk >= 0 ? Math.min(1, sunk / 0.3) * Math.PI : 0;
      draw(known ? mine[d.who] : plain, d.x, d.y - hop + Math.sin(t * 2.4 + d.id * 1.7) * 2, known ? 70 : 62, paddle + over, side[d.id]);
      c.restore();
      if (lunge < 0.9) rings(d.x, d.y, lunge, 0.6);
      if (sunk >= 0) rings(d.x, d.y, sunk);
    }
    if (done)
      for (const d of world.ducks)
        if (d.who >= 0) draw(mine[d.who], d.x, d.y, 60 + 30 * Math.min(1, (t - done.at) / 0.25), d.sunk > -9 ? Math.PI : 0, side[d.id]);
  }
  // `direct` means this device runs the round, so positions need no smoothing.
  return function (direct) {
    const { time: t, done } = world;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, width, height);
    const solid = pool?.draw(direct);
    const place = solid ? pool.place : (x, y) => [x, y];
    if (!solid) flat();
    for (const d of world.ducks) {
      if (d.who < 0) continue;
      const [x, y] = place(d.x, d.y),
        sunk = t - d.sunk;
      // The round is over: show who everyone was.
      if (done) text(names[d.who], x, y < 80 ? y + 54 : y - 54, 26, colors[d.who]);
      else if (sunk < 2.2) text(names[d.who] + "!", x, Math.max(30, y - 48 - sunk * 14), 34, colors[d.who]);
    }
    if (!done)
      for (const d of world.ducks) {
        if (d.sunk === -9 || d.who < 0) continue;
        const hand = world.hands[d.who],
          [x, y] = place(hand.x, hand.y);
        c.beginPath();
        c.roundRect(x - 15, y - 14, 30, 28, 9);
        c.fillStyle = "#f7cf8d";
        c.fill();
        c.lineWidth = 5;
        c.strokeStyle = colors[d.who];
        c.stroke();
      }
    if (t < 0) text(t < -3 ? "Which one is you?" : Math.ceil(-t), width / 2, height / 2, t < -3 ? width / 11 : width / 5, "#fff27a");
    else if (t < 1.4) text("Find your duck!", width / 2, height / 2, width / 11, "#fff27a");
    else if (t >= grace && t < grace + 1.3) text("Dunking is on!", width / 2, height / 2, width / 11, "#fff27a");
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
  else current.net.receive(data);
}

const list = (names) =>
  names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);

function results(room, g, send, escape) {
  const { players, host, me, round, rounds, phase, recap, winner } = g;
  const leader = host || g.owner;
  const won = gains(players);
  const final = phase === "podium";
  const top = Math.max(...players.map((p) => p.score));
  const stars = players.flatMap((p, i) => ((final ? p.score === top : i === winner) ? [i] : []));
  const self = (i) => !host && i === me;
  const name = (i) => (self(i) ? "You" : escape(players[i].name));
  const [star] = stars;
  const headline = final
    ? stars.length > 1
      ? "It’s a tie!"
      : `${name(star)} ${self(star) ? "win" : "wins"}!`
    : { toys: `${name(star ?? 0)} found every toy!`, last: `${name(star ?? 0)} ${self(star) ? "are" : "is"} the last one left!`, time: "Time’s up!", none: "Nobody’s left!" }[recap.how];
  // Who got whom is the part everyone wants to hear. The TV has it all, and a
  // phone keeps to its own part so the scores stay on screen.
  const mine = (by, k) => host || self(by) || self(k);
  const story = players
    .map((_, i) => [i, recap.out.flatMap((by, k) => (by === i && mine(by, k) ? [self(k) ? "you" : escape(players[k].name)] : []))])
    .filter(([, got]) => got.length)
    .map(([i, got]) => `<span>${name(i)} dunked ${list(got)}</span>`)
    .join("");
  const rank = (i) => 1 + players.filter((p) => p.score > players[i].score).length;
  const rows = players
    .map((_, i) => i)
    .sort((a, b) => players[b].score - players[a].score)
    .map(
      (i) =>
        `<div class="${stars.includes(i) ? "lead" : ""}"><i>${rank(i)}</i>${picture(duck(colors[i]), "od-mini")}<span>${escape(players[i].name)}${self(i) ? " (you)" : ""}</span>${won[i] ? `<em class="gain">+${won[i]}</em>` : ""}<b>${players[i].score}</b></div>`,
    )
    .join("");
  const flock = (stars.length ? stars : [-1])
    .map((i) => picture(duck(colors[i], final ? crown : ""), i < 0 ? "od-duck od-over" : "od-duck"))
    .join("");
  room.innerHTML = `<section class="od-results${final ? " od-final" : ""}">
    <div class="od-pool" style="--ducks:${stars.length || 1}"><div>${flock}</div></div>
    <div class="od-verdict"><small>Round ${round} of ${rounds}</small><h2>${headline}</h2>
      <p class="od-story">${story ? (final ? "<span>Last round:</span>" : "") + story : final || recap.out.some((by) => by >= 0) ? "" : "Nobody got dunked."}</p>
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
    if (!world?.done || world.time - world.done.at < 3) return;
    const { how, winner, out } = world.done;
    send({ type: "finish", how, winner, out, turn });
  };
  // Tell each phone only about its own duck, whenever that changes.
  function inform(all) {
    for (let i = 0; i < players.length; i++) {
      const state = tell(world, i);
      const key = state.join();
      if (!all && told[i] === key) continue;
      told[i] = key;
      if (g.owner && i === me) current.tell(state);
      else send({ type: "tell", to: i, tell: state, turn });
    }
  }
  current = {
    turn,
    net,
    sync() {
      report();
      inform(true);
    },
    close() {
      stop();
      unbind();
      net.close();
    },
  };
  const reset = '<button class="quiet" id="reset">Back to lobby</button>';
  if (host) {
    room.innerHTML = `<section class="od-stage"><div class="od-view"><canvas aria-label="Pool full of ducks"></canvas></div><aside>
      <small>Odd Duck · Round ${round} of ${rounds}</small>
      <h2 class="od-clock"></h2>
      <p id="tip" role="status">Move your stick and watch for a duck that copies you.</p>
      <div class="od-best"><p></p><div>${toys.map(() => "<i></i>").join("")}</div></div>
      <div class="od-names">${players.map((p, i) => `<div>${picture(duck(colors[i]), "od-mini")}<span>${escape(p.name)}</span></div>`).join("")}</div>
      <button class="quiet" id="sound"></button>${reset}</aside></section>`;
    status = room.querySelector("#tip");
  } else {
    room.innerHTML = `<section class="od-phone${g.phonesOnly ? " od-handheld" : ""}" style="--p:${colors[me]}">
      <div class="od-top"><small>Round ${round} of ${rounds} · <span id="path">${g.owner ? "Host" : "Relay"}</span></small>${g.phonesOnly ? "" : `<h2>${escape(players[me].name)}</h2>`}</div>
      ${g.phonesOnly ? '<div class="od-view"><canvas aria-label="Pool full of ducks"></canvas></div>' : ""}
      <div class="od-toys" role="img">${toys.map((name) => picture(toyArt[name])).join("")}</div>
      <p role="status"></p>
      <div class="od-pad"><div id="stick" aria-label="Drag to swim"><i></i></div><button id="dash">Dunk<span></span></button></div></section>`;
    path = room.querySelector("#path");
    const phone = room.querySelector(".od-phone");
    const button = room.querySelector("#dash");
    const line = phone.querySelector("p");
    const icons = [...phone.querySelectorAll(".od-toys svg")];
    let state = [0, 0, 0, 0],
      resting = false,
      timer;
    const ready = () => {
      const [stage, , left] = state;
      button.disabled = resting || !(stage === 3 || (stage === 2 && left));
    };
    const pause = (ms) => {
      clearTimeout(timer);
      resting = true;
      timer = setTimeout(() => {
        resting = false;
        ready();
      }, ms);
    };
    current.tell = (next) => {
      const [stage, found, left, zone] = next;
      if (stage === 2 && left < state[2] && state[0] === 2) pause(1200);
      if (stage === 3 && state[0] !== 3) {
        clearTimeout(timer);
        resting = false;
      }
      if (found > state[1] && state[0]) navigator.vibrate?.(60);
      state = next;
      phone.dataset.stage = stage;
      icons.forEach((icon, i) => icon.classList.toggle("found", !!(found & (1 << i))));
      const count = icons.filter((icon) => icon.matches(".found")).length;
      phone.querySelector(".od-toys").setAttribute("aria-label", count + " of 5 toys found");
      button.innerHTML = stage === 3 ? "Bread" : `Dunk<span>${left ? left + " left" : "None left"}</span>`;
      line.textContent =
        stage === 0
          ? `You start in the ${corners[zone]}.`
          : stage === 1
            ? `Find your duck. You started in the ${corners[zone]}.`
            : stage === 3
              ? "You’re out! Drop bread and the crowd will chase it."
              : count === 4
                ? "One toy to go!"
                : left
                  ? "Reach all 5 toys, or dunk a rival."
                  : "Out of dunks. Reach all 5 toys.";
      ready();
    };
    current.tell(state);
    if (!g.owner) line.textContent = "Get ready…";
    unbind = controller(room.querySelector("#stick"), button, {
      move: net.move,
      press() {
        if (button.disabled) return;
        net.press();
        if (state[0] !== 3) return;
        pause(4100);
        ready();
      },
    });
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
  const paint = painter(room.querySelector("canvas"), world, players);
  const clock = room.querySelector(".od-clock") ?? room.querySelector(".od-top small").appendChild(document.createElement("b"));
  let last, heard;
  function show() {
    paint(leader);
    const left = Math.max(0, Math.ceil(seconds - Math.max(0, world.time)));
    if (last !== left) {
      last = left;
      clock.textContent = (host ? "" : " · ") + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
      clock.classList.toggle("od-late", left <= 15);
    }
    if (!host || heard === world.news[2] + world.best) return;
    heard = world.news[2] + world.best;
    const [kind, what] = world.news;
    if (kind)
      status.textContent = kind === news.toy
        ? `Somebody just reached the ${toys[what]}!`
        : kind === news.player
          ? `${players[what].name} got dunked!`
          : "That was just a duck.";
    room.querySelector(".od-best p").textContent = world.best
      ? `Someone has found ${world.best} of 5 toys`
      : "Nobody has found a toy yet";
    room.querySelectorAll(".od-best i").forEach((pip, i) => pip.classList.toggle("on", i < world.best));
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
  function effect(type) {
    if (type === "toy") for (const [i, hz] of [660, 880].entries()) tone(hz, hz * 1.02, 0.18, i * 0.11);
    if (type === "duck") tone(420, 140, 0.22);
    if (type === "player") {
      tone(620, 65, 0.4);
      tone(300, 900, 0.16, 0.36);
    }
    if (type === "bread") tone(300, 380, 0.08);
  }
  stop = loop(
    (dt) => {
      const before = Math.ceil(-world.time);
      const waiting = world.time < grace;
      const playing = !world.done;
      step(world, net.read, dt, effect);
      if (before > 0 && before < 4 && Math.ceil(-world.time) !== before) tone(before === 1 ? 660 : 330, before === 1 ? 960 : 330, 0.14);
      if (waiting && world.time >= grace) tone(520, 1040, 0.3);
      if (playing && world.done) for (const [i, hz] of [523, 659, 784].entries()) tone(hz, hz, 0.22, 0.1 + i * 0.12);
      if (!reported && world.done && world.time - world.done.at >= 3) {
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
