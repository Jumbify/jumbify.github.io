import { checkpoint, loop, realtime, controller } from "./realtime.js";
import { events, rush, syncRushPlayers, tickRush, rushFrame, readRush, drawRush } from "./rush.js";
import { arena, step, snapshot, restore } from "./arena.js";
import { age, gains } from "./motion.js";
import { tone, soundButton } from "./sound.js";

const colors = [
  "#ff5979",
  "#4bdcff",
  "#ffde43",
  "#8fff86",
  "#c09aff",
  "#ff954b",
  "#ff91ed",
  "#40ffd1",
];
const tau = 2 * Math.PI;
const display = "Bangers, Impact, sans-serif";
// The bot on the cover, for everything outside the arena canvas. CSS picks the
// eyes, so a phone can knock its own bot out.
const bot = (color, out) => `<svg class="ko-bot${out ? " ko-dazed" : ""}" viewBox="-60 -60 120 120" aria-hidden="true">
  <circle r="55" fill="#121231"/><circle r="47" fill="${color}"/>
  <path d="M-46 9A47 47 0 0 0 46 9Q0 44-46 9" fill="#121231" opacity=".28"/>
  <rect x="-37" y="-24" width="74" height="38" rx="19" fill="#121231"/>
  <g class="ko-eyes" fill="#fff"><ellipse cx="-14" cy="-5" rx="6" ry="9"/><ellipse cx="14" cy="-5" rx="6" ry="9"/></g>
  <path class="ko-crosses" d="M-21-12l14 14m0-14l-14 14M7-12l14 14m0-14l-14 14" stroke="#fff" stroke-width="5" stroke-linecap="square"/>
</svg>`;

// A bot leaves the ring towards the room. It flies over the whole page, so the
// last one out is still going as the result slams in behind it.
function fling(canvas, p) {
  const box = canvas.getBoundingClientRect();
  const scale = box.width / 640;
  const x = box.left + (320 + p.x) * scale;
  const y = box.top + (320 + p.y) * scale;
  const far = Math.hypot(p.x, p.y) || 1;
  const out = p.x / far;
  const spin = p.x < 0 ? -1 : 1;
  // Up towards the camera first, so the room sees who it was.
  const at = (dx, dy, turn, size) =>
    `translate(${x + dx}px, ${y + dy}px) translate(-50%, -50%) rotate(${turn * spin}deg) scale(${size})`;
  const flying = document.createElement("div");
  flying.className = "ko-flung";
  flying.style.width = 56 * scale + "px";
  flying.innerHTML = bot(colors[p.id], true);
  document.body.append(flying);
  const done = () => flying.remove();
  flying
    .animate(
      [
        { transform: at(0, 0, 0, 1), easing: "cubic-bezier(.1,.6,.5,1)" },
        {
          transform: at(out * innerWidth * 0.12, (innerHeight / 2 - y) * 0.5 - innerHeight * 0.12, 300, 4),
          offset: 0.5,
          easing: "cubic-bezier(.5,0,.9,.6)",
        },
        { transform: at(out * innerWidth * 0.7, innerHeight * 1.7, 800, 8) },
      ],
      { duration: 1050 },
    )
    .finished.then(done, done);
}
function painter(canvas, world, players) {
  const c = canvas.getContext("2d");
  const shards = [];
  const calls = [];
  const struck = {};
  let kick = -1;
  // Shorten very wide names so they stay legible. The scoreboard has the rest.
  c.font = "900 15px system-ui";
  const names = players.map((p, i) => {
    const full = i + 1 + " " + p.name;
    let name = full;
    while (c.measureText(name).width > 145)
      name = name.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
    return name;
  });
  function disk(x, y, r, fill, edge, width = 2) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function text(label, x, y, size, color, max = 500, face = "system-ui") {
    c.font = (face === display ? "" : "900 ") + size + "px " + face;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = face === display ? size / 9 : 5;
    c.lineJoin = "round";
    c.strokeStyle = "#0b0d28";
    c.strokeText(label, x, y, max);
    c.fillStyle = color;
    c.fillText(label, x, y, max);
  }
  // Fixed parts of the arena: four floodlights on the corners and the pools
  // they throw. Drawn once, since they never change.
  const rig = document.createElement("canvas");
  rig.width = rig.height = 1280;
  {
    const g = rig.getContext("2d");
    g.setTransform(2, 0, 0, 2, 640, 640);
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * tau) / 4 + tau / 8);
      const beam = g.createLinearGradient(400, 0, 60, 0);
      beam.addColorStop(0, "#ffffff70");
      beam.addColorStop(1, "#ffffff00");
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(398, -34);
      g.lineTo(60, -150);
      g.lineTo(60, 150);
      g.lineTo(398, 34);
      g.fill();
      g.fillStyle = "#121231";
      g.beginPath();
      g.moveTo(388, -50);
      g.lineTo(424, -38);
      g.lineTo(424, 38);
      g.lineTo(388, 50);
      g.fill();
      g.fillStyle = "#fffbd6";
      for (let y = -36; y <= 36; y += 18) g.fillRect(390, y - 6, 12, 12);
      g.restore();
    }
  }
  function burst(type, p) {
    if (type !== "dash" && type !== "prize") kick = world.time;
    if (type === "laser") struck[p.id] = world.time;
    if (type === "hit") {
      // The physics names one of the pair. The other is touching it.
      const other = world.bodies
        .filter((b) => b.alive && b !== p)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      struck[p.id] = world.time;
      if (other) struck[other.id] = world.time;
    }
    if (type === "out") calls.push({ x: p.x * 0.8, y: p.y * 0.8, born: world.time, color: colors[p.id] });
    for (let i = 0; i < (type === "out" ? 26 : 10); i++) {
      const a = Math.random() * tau,
        v = 70 + Math.random() * (type === "out" ? 330 : 190);
      shards.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: 5 + Math.random() * 7,
        born: world.time,
        color: type === "hit" ? "white" : colors[p.id],
      });
    }
  }
  // In from the left, past the mark, then back onto it.
  const slam = (t) =>
    t < 0.16 ? -520 * (1 - t / 0.16) + 26 : t < 0.32 ? 26 * (1 - (t - 0.16) / 0.16) : 0;
  function draw() {
    const r = world.radius,
      t = world.time,
      jolt = Math.max(0, 1 - (t - kick) / 0.18);
    c.setTransform(2, 0, 0, 2, 640, 640);
    c.clearRect(-320, -320, 640, 640);
    if (kick >= 0 && jolt) c.translate(Math.sin(t * 110) * 4 * jolt, 0);
    const rim = r < 115 ? "#ff526f" : "#bcff43";
    disk(0, 13, r + 11, "#07081c");
    disk(0, 0, r + 11, "#121231");
    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.clip();
    c.fillStyle = "#3a42a0";
    c.fillRect(-320, -320, 640, 640);
    c.rotate(-0.23);
    c.fillStyle = "#2c2f80";
    c.fillRect(40, -480, 480, 960);
    // The countdown takes this spot first.
    if (!world.round && t >= 0.65) {
      c.font = "190px " + display;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#ffffff1f";
      c.fillText("KO", 0, 8);
    }
    c.restore();
    disk(0, 0, r + 3, null, rim + "44", 16);
    disk(0, 0, r + 2, null, rim, 6);
    c.drawImage(rig, -320, -320, 640, 640);
    if (world.round) drawRush(world, c, disk, text, colors);
    for (const p of world.bodies) {
      if (!p.alive) continue;
      const color = colors[p.id];
      const speed = Math.hypot(p.vx, p.vy);
      c.save();
      c.translate(p.x, p.y);
      disk(5, 9, 25, "#07081c80");
      // Hard speed lines behind a dash.
      if (speed > 260) {
        c.save();
        c.rotate(Math.atan2(p.vy, p.vx));
        c.fillStyle = color + "b0";
        const tail = Math.min(70, speed / 7);
        for (const y of [-15, 0, 15]) {
          c.beginPath();
          c.moveTo(-14, y - 5);
          c.lineTo(-24 - tail * (y ? 0.7 : 1), y);
          c.lineTo(-14, y + 5);
          c.fill();
        }
        c.restore();
      }
      c.save();
      const dent = Math.max(0, 1 - (t - (struck[p.id] ?? -9)) / 0.16) * 0.2;
      c.scale(1 + dent, 1 - dent);
      disk(0, 0, 26, "#121231");
      disk(0, 0, 21.5, color);
      c.save();
      c.rotate(p.face);
      c.fillStyle = color;
      c.strokeStyle = "#121231";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(41, 0);
      c.lineTo(28, -9);
      c.lineTo(28, 9);
      c.closePath();
      c.stroke();
      c.fill();
      c.restore();
      c.beginPath();
      c.roundRect(-17, -11, 34, 18, 9);
      c.fillStyle = "#121231";
      c.fill();
      for (const x of [-7, 7])
        disk(x + Math.cos(p.face) * 3, -2 + Math.sin(p.face) * 3, 3.6, "white");
      c.restore();
      c.strokeStyle = "white";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 23.5, -Math.PI / 2, -Math.PI / 2 + tau * (1 - p.cool / 1.6));
      c.stroke();
      if (world.round) {
        const mark = world.holder === p.id ? "♛ " : world.round === 5 && p.flag ? "◆ " :
          world.round === 8 ? "→" + (p.points % 6 + 1) + " · " : "";
        text(mark + (p.id + 1) + " · " + p.points, 0, p.y < -205 ? 43 : -43, 21,
          world.holder === p.id ? "#ffde43" : color, 130);
      } else text(names[p.id], 0, p.y < -225 ? 42 : -41, 15, color, 118);
      c.restore();
    }
    for (let i = shards.length - 1; i >= 0; i--) {
      const a = shards[i],
        age = t - a.born;
      if (age > 0.45) {
        shards.splice(i, 1);
        continue;
      }
      const size = a.size * (1 - age / 0.45);
      c.save();
      c.translate(a.x + a.vx * age, a.y + a.vy * age);
      c.transform(1, 0, -0.6, 1, 0, 0);
      c.fillStyle = a.color;
      c.fillRect(-size, -size / 2, size * 2, size);
      c.restore();
    }
    for (const a of calls) {
      const age = t - a.born;
      if (age < 0.8) text("KO!", a.x + slam(age), a.y, 64, a.color, 500, display);
    }
    if (t < 0.65) {
      const count = Math.ceil(-t);
      text(t < 0 ? count : "GO!", slam(t < 0 ? count + t : t), 6, 190, "#fff65b", 500, display);
    }
  }
  return { draw, burst };
}

let current;
export function dispose() {
  current?.close();
  current = null;
}
export function packet(data) {
  if (data.arena && current?.turn === data.turn) current.display?.(data.arena);
  else if (data.cue && current?.turn === data.turn) current.cue?.(data.cue);
  else current?.net.receive(data);
}
export function knockout(room, g, send, escape) {
  const { turn, players, host, me, round, phase } = g;
  const leader = host || g.owner;
  const [title, goal] = g.rush ? events[round - 1] : ["Knockout", "Dash to bump rivals over the edge."];
  const roundLabel = g.rush ? round + "/10" : round;
  if (current?.turn === turn) {
    if (leader) current.sync(players);
    return;
  }
  dispose();
  // The scoreboard is up during play too, so points count from there.
  const won = gains(players);
  const top = Math.max(...players.map((p) => p.score));
  const reset = '<button class="quiet" id="reset">Back to lobby</button>';
  const you = (i) => (!host && i === me ? "You · " : "");
  if (phase !== "playing") {
    const final = phase === "podium";
    const seats = players.map((p, i) => i);
    const stars = final
      ? seats.filter((i) => players[i].score === top)
      : g.rush ? g.recap.winners : seats.filter((i) => i === g.winner);
    const [star] = stars;
    const mineAlone = stars.length === 1 && star === me && !host;
    const headline =
      stars.length === 1
        ? `<b>${mineAlone ? "You" : escape(players[star].name)}</b> <span>${
            final
              ? (mineAlone ? "win" : "wins") + " the match!"
              : (mineAlone ? "take" : "takes") + " the round!"
          }</span>`
        : `<b>${final ? "Match tied!" : g.rush ? (stars.length ? "Shared win!" : "No points!") : "Double KO!"}</b>`;
    const rank = (i) => 1 + players.filter((p) => p.score > players[i].score).length;
    const rows = seats
      .sort((a, b) => players[b].score - players[a].score)
      .map(
        (i) =>
          `<div class="${stars.includes(i) ? "lead" : ""}"><i>${rank(i)}</i>${bot(colors[i])}<span>${you(i)}${escape(players[i].name)}${g.rush ? " · " + g.recap.scores[i] : ""}</span>${won[i] ? `<em class="gain">+${won[i]}</em>` : ""}<b>${players[i].score}</b></div>`,
      )
      .join("");
    const mine = players[me]?.score;
    const place = host ? 0 : rank(me);
    const own = host
      ? ""
      : `<p class="ko-own">${players.filter((p) => p.score === mine).length > 1 ? "Tied for " : ""}${place}${["st", "nd", "rd"][place - 1] || "th"} place · ${mine} ${mine === 1 ? "win" : "wins"}</p>`;
    // Nobody won a double knockout, so its two bots are nobody's color.
    const bots = stars.length
      ? stars.map((i) => bot(colors[i])).join("")
      : bot("#a9adc4", true) + bot("#a9adc4", true);
    room.innerHTML = `<section class="ko-results${final ? " ko-final" : ""}" >
      <div class="ko-spot${stars.length ? "" : " ko-double"}" style="--bots:${stars.length || 2}"><i class="ko-lamps"></i><i class="ko-beam"></i><div>${bots}</div></div>
      <div class="ko-verdict"><small>${title} · Round ${roundLabel}</small><h2>${headline}</h2>${own}<div class="standings">${rows}</div>${final ? (leader ? '<button id="reset">Play again</button>' : "<p>Waiting for the host…</p>") : g.tiebreak ? "<p>Sudden death for tied leaders!</p>" : g.rush ? `<p>Next up · ${events[round][0]}</p>` : "<p>Next round coming up…</p>"}</div></section>`;
    // The name fills its line, however long it is.
    const lead = room.querySelector("h2 b");
    const ruler = document.createElement("canvas").getContext("2d");
    ruler.font = "100px " + display;
    lead.parentNode.style.setProperty(
      "--ems",
      Math.max(3.4, ruler.measureText(lead.textContent.toUpperCase()).width / 100 + lead.textContent.length * 0.03),
    );
    if (leader && final)
      room.querySelector("#reset").onclick = () => send({ type: "reset" });
    return;
  }
  const scores = players
    .map(
      (p, i) =>
        `<div style="--p:${colors[i]}"><b>${i + 1}</b><em>${escape(p.name)}</em><span>${p.score}</span></div>`,
    )
    .join("");
  let path,
    stop = () => {},
    unbind = () => {},
    world;
  const net = realtime(g, send, (value) => {
    if (path && path.textContent !== value) path.textContent = value;
  });
  const resend = () => {
    if (world && world.winner !== null)
      send(g.rush ? { type: "finish", scores: world.bodies.map(p => p.points), turn }
        : { type: "finish", winner: world.winner, turn });
  };
  let saveWorld;
  current = {
    turn,
    net,
    sync(roster) {
      if (g.rush && roster) syncRushPlayers(world, roster);
      resend();
      if (g.phonesOnly) return;
      world.bodies.forEach((p) =>
        send({
          type: "cue",
          to: p.id,
          cue: !p.alive ? "out" : world.time < 0 ? "ready" : "go",
          turn,
        }),
      );
    },
    close() {
      saveWorld?.close();
      stop();
      unbind();
      net.close();
    },
  };
  if (host) {
    room.innerHTML = `<section class="ko-stage"><canvas width="1280" height="1280" aria-label="${title} arena"></canvas><aside><small>${title}</small><h2>Round ${roundLabel}</h2><p>${g.rush ? "Most round wins takes the cup" : g.tiebreak ? "Sudden death · tied leaders only" : "First to 3 · Ties after 7 go to sudden death"}</p><div class="ko-scores">${scores}</div><p id="tip" role="status">${goal}</p><button class="quiet" id="sound"></button>${reset}</aside></section>`;
  } else {
    room.innerHTML = `<section class="ko-phone${g.phonesOnly ? " ko-handheld" : ""}" style="--p:${colors[me]}"><div><small>${g.tiebreak ? "Sudden death" : "Round " + roundLabel} · <span id="path">${g.owner ? "Host" : "Relay"}</span></small><h2>${me + 1} · ${escape(players[me].name)}</h2></div>${g.phonesOnly ? `<canvas width="1280" height="1280" aria-label="${title} arena"></canvas>` : `<div class="ko-me">${bot(colors[me])}</div>`}<p role="status"></p><div class="ko-pad"><div id="stick" aria-label="Drag to steer"><i></i></div><button id="dash">Dash</button></div></section>`;
    path = room.querySelector("#path");
    const button = room.querySelector("#dash");
    const pad = room.querySelector(".ko-phone");
    let running = false,
      charging = false,
      known = age() < 60000;
    current.cue = (cue) => {
      // A phone that reloads after being knocked out doesn't replay it.
      pad.classList.toggle("ko-settled", cue === "out" && !known);
      running = cue === "go";
      known ||= running;
      pad.dataset.cue = cue;
      button.disabled = !running || charging;
      room.querySelector(".ko-phone p").textContent =
        g.rush ? goal : cue === "out"
          ? g.phonesOnly ? "Knocked out!" : "Knocked out! Watch the TV."
          : running
            ? "Drag to steer · Tap to dash"
            : g.phonesOnly ? "Get ready" : "Get ready · Watch the TV";
    };
    current.cue("ready");
    unbind = controller(room.querySelector("#stick"), button, {
      move: net.move,
      press() {
        if (button.disabled) return;
        net.press();
        button.disabled = true;
        charging = true;
        button.classList.add("charging");
        setTimeout(() => {
          charging = false;
          button.disabled = !running;
          button.classList.remove("charging");
        }, 1600);
      },
    });
  }
  if (g.owner) {
    path.insertAdjacentHTML("afterend",
      ' · <button class="quiet" id="sound"></button> · <button class="quiet" id="reset">End match</button>');
  }
  if (leader) {
    room.querySelector("#reset").onclick = () => {
      if (confirm("Leave the match and clear scores?")) send({ type: "reset" });
    };
    soundButton(room.querySelector("#sound"));
  }
  if (!host && !g.phonesOnly) return;
  world = g.rush ? rush(players.length, round) : arena(players.length, round);
  if (g.tiebreak) for (const body of world.bodies) body.alive = g.tiebreak.includes(body.id);
  if (leader) saveWorld = checkpoint(world, g);
  const stage = room.querySelector("canvas");
  const art = painter(stage, world, players);
  const updatePad = () => {
    const cue = !world.bodies[me].alive ? "out" : world.time < 0 ? "ready" : "go";
    if (stage.parentElement.dataset.cue !== cue) current.cue(cue);
  };
  if (!leader) {
    current.display = (frame) => {
      (g.rush ? readRush : restore)(world, frame);
      updatePad();
      art.draw();
    };
    art.draw();
    return;
  }
  current.sync(players);
  let published = -Infinity;
  const tip = room.querySelector("#tip");
  const labels = room.querySelectorAll(".ko-scores div");
  function effect(type, p) {
    art.burst(type, p);
    if (type === "prize") tone(600, 1150, 0.1);
    if (type === "dash") tone(165, 700, 0.16);
    if (type === "hit" || type === "laser") tone(180, 45, 0.13);
    if (type === "out") {
      labels[p.id]?.classList.add("out");
      fling(stage, p);
      tone(620, 65, 0.38);
      if (host) send({ type: "cue", to: p.id, cue: "out", turn });
    }
  }
  stop = loop((dt) => {
    if (world.winner !== null) return;
    const before = Math.ceil(-world.time);
    const full = world.radius;
    (g.rush ? tickRush : step)(world, net.read, dt, effect);
    saveWorld.tick();
    if (tip && full === 260 && world.radius < full) {
      tip.textContent = "The ring is shrinking!";
      tip.className = "alert";
    }
    if (before > 0 && Math.ceil(-world.time) !== before) {
      if (before === 1) {
        tone(660, 960, 0.28);
        current.sync();
      } else tone(330, 330, 0.12);
    }
    resend();
  }, () => {
    art.draw();
    if (g.phonesOnly) {
      updatePad();
      // Cap relay traffic independently of the phone's refresh rate.
      if (world.time - published >= 1 / 25) {
        send({ type: "arena", arena: g.rush ? rushFrame(world) : snapshot(world), turn });
        published = world.time;
      }
    }
  });
}
