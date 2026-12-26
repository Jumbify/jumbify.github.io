import { loop, realtime, controller } from "./realtime.js";
import { arena, step } from "./arena.js";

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
function painter(canvas, world, players) {
  const c = canvas.getContext("2d");
  const sparks = [];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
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
  function text(label, x, y, size, color, max = 500) {
    c.font = "900 " + size + "px system-ui";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.strokeStyle = "#0b0d28";
    c.strokeText(label, x, y, max);
    c.fillStyle = color;
    c.fillText(label, x, y, max);
  }
  function burst(type, p) {
    for (let i = 0; i < (type === "out" ? 32 : 14); i++) {
      const a = Math.random() * tau,
        s = 55 + Math.random() * 185;
      sparks.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        born: world.time,
        color: type === "hit" ? "white" : colors[p.id],
      });
    }
  }
  function draw() {
    const r = world.radius,
      t = world.time,
      spin = calm.matches ? 0 : t;
    c.setTransform(2, 0, 0, 2, 640, 640);
    c.clearRect(-320, -320, 640, 640);
    for (let i = 0; i < 3; i++) disk(0, 0, 274 + i * 17, null, "#5362c644", 1);
    c.save();
    c.rotate(spin * 0.12);
    c.setLineDash([4, 12]);
    disk(0, 0, 292, null, "#909afe77", 5);
    c.restore();
    const rim = r < 115 ? "#ff526f" : "#a5ff54";
    disk(0, 10, r + 9, "#0a0b23", "#6e61cd", 3);
    const floor = c.createRadialGradient(0, 0, 0, 0, 0, r + 1);
    floor.addColorStop(0, "#414b99");
    floor.addColorStop(1, "#21235b");
    disk(0, 0, r + 6, floor, "#10132c", 8);
    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.clip();
    c.strokeStyle = "#8798ff28";
    c.lineWidth = 1;
    for (let i = -280; i <= 280; i += 35) {
      c.beginPath();
      c.moveTo(i, -280);
      c.lineTo(i, 280);
      c.moveTo(-280, i);
      c.lineTo(280, i);
      c.stroke();
    }
    disk(0, 0, 78, null, "#c9ceff40", 3);
    c.rotate(-0.23);
    // The countdown takes this spot first.
    if (t >= 0.65) text("KO", 0, 0, 66, "#828be2");
    c.restore();
    c.save();
    c.shadowColor = rim;
    c.shadowBlur = 18;
    disk(0, 0, r + 2, null, rim, 4);
    c.restore();
    c.save();
    c.rotate(-spin * 0.16);
    c.setLineDash([9, 10]);
    disk(0, 0, Math.max(0, r - 6), null, rim, 3);
    c.restore();
    for (const p of world.bodies) {
      if (!p.alive) continue;
      const color = colors[p.id];
      c.save();
      c.translate(p.x, p.y);
      disk(0, 7, 24, "#05072399");
      disk(0, 0, 24, color, "#090d2d", 3);
      disk(-2, -4, 18, "#ffffff30");
      c.save();
      c.rotate(p.face);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(36, 0);
      c.lineTo(27, -6);
      c.lineTo(27, 6);
      c.fill();
      c.restore();
      c.beginPath();
      c.roundRect(-18, -11, 36, 19, 10);
      c.fillStyle = "#111735";
      c.fill();
      for (const x of [-7, 7])
        disk(x + Math.cos(p.face) * 3, -2 + Math.sin(p.face) * 3, 3.6, "white");
      c.strokeStyle = "white";
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + tau * (1 - p.cool / 1.6));
      c.stroke();
      text(names[p.id], 0, p.y < -225 ? 40 : -39, 15, color, 118);
      c.restore();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const a = sparks[i],
        age = t - a.born;
      if (age > 0.4) {
        sparks.splice(i, 1);
        continue;
      }
      disk(a.x + a.vx * age, a.y + a.vy * age, 4 - 9 * age, a.color);
    }
    if (t < 0.65) text(t < 0 ? Math.ceil(-t) : "GO!", 0, 0, 112, "#fff65b");
  }
  return { draw, burst };
}

let audio,
  muted = false;
export function enableSound() {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {}
}
function tone(hz, end, duration) {
  if (muted || audio?.state !== "running") return;
  const osc = audio.createOscillator(),
    volume = audio.createGain(),
    t = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  volume.gain.setValueAtTime(0.12, t);
  volume.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(volume).connect(audio.destination);
  osc.start();
  osc.stop(t + duration);
}
let current;
export function dispose() {
  current?.close();
  current = null;
}
export function packet(data) {
  if (data.cue && current?.turn === data.turn) current.cue?.(data.cue);
  else current?.net.receive(data);
}
export function knockout(room, g, send, escape) {
  const { turn, players, host, me, round, phase } = g;
  if (current?.turn === turn) {
    if (host) current.sync();
    return;
  }
  dispose();
  const list = players.map((p, i) => [p, i]);
  // Rank between rounds. Keep seat order on the live scoreboard.
  if (phase !== "playing") list.sort(([a], [b]) => b.score - a.score);
  const top = Math.max(...players.map((p) => p.score));
  const scores = list
    .map(
      ([p, i]) =>
        '<div style="--p:' +
        colors[i] +
        '"' +
        ((phase === "podium" && p.score === top) ||
        (phase === "break" && i === g.winner)
          ? ' class="lead"'
          : "") +
        "><b>" +
        (i + 1) +
        "</b><em>" +
        (!host && i === me ? "You · " : "") +
        escape(p.name) +
        "</em><span>" +
        p.score +
        "</span></div>",
    )
    .join("");
  const reset = '<button class="quiet" id="reset">Back to lobby</button>';
  if (phase !== "playing") {
    const winners = players.filter((p) => p.score === top);
    const final = phase === "podium";
    const result = final
      ? winners.length === 1
        ? escape(winners[0].name) + " wins the match!"
        : "Match tied!"
      : g.winner < 0
        ? "Double KO!"
        : escape(players[g.winner].name) + " takes the round!";
    const mine = players[me]?.score;
    const place = players.filter((p) => p.score > mine).length + 1;
    const own = host
      ? ""
      : `<p class="ko-own">${players.filter((p) => p.score === mine).length > 1 ? "Tied for " : ""}${place}${["st", "nd", "rd"][place - 1] || "th"} place · ${mine} ${mine === 1 ? "win" : "wins"}</p>`;
    room.innerHTML = `<section class="ko-results"><small>Knockout · Round ${round}</small><h2>${result}</h2>${own}<div class="ko-scores">${scores}</div>${final ? (host ? '<button id="reset">Play again</button>' : "Waiting for the host…") : "Next round coming up…"}</section>`;
    if (host && final)
      room.querySelector("#reset").onclick = () => send({ type: "reset" });
    return;
  }
  let path,
    stop = () => {},
    world;
  const net = realtime(g, send, (value) => {
    if (path && path.textContent !== value) path.textContent = value;
  });
  const resend = () => {
    if (world && world.winner !== null)
      send({ type: "finish", winner: world.winner, turn });
  };
  current = {
    turn,
    net,
    sync() {
      resend();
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
      stop();
      net.close();
    },
  };
  if (host) {
    room.innerHTML = `<section class="ko-stage"><canvas width="1280" height="1280" aria-label="Knockout arena"></canvas><aside><small>Round ${round} / 7</small><h2>Knockout</h2><p>First to 3 wins</p><div class="ko-scores">${scores}</div><p id="tip" role="status">Dash to bump rivals over the edge.</p><button class="quiet" id="sound"></button>${reset}</aside></section>`;
    room.querySelector("#reset").onclick = () => {
      if (confirm("Leave the match and clear scores?")) send({ type: "reset" });
    };
    const sound = room.querySelector("#sound");
    const label = () =>
      (sound.textContent = muted || !audio ? "Enable effects" : "Mute effects");
    sound.onclick = () => {
      muted = audio ? !muted : false;
      if (!muted) enableSound();
      label();
    };
    label();
    world = arena(players.length, round);
    current.sync();
    const art = painter(room.querySelector("canvas"), world, players);
    const tip = room.querySelector("#tip");
    const labels = room.querySelectorAll(".ko-scores div");
    function effect(type, p) {
      art.burst(type, p);
      if (type === "dash") tone(165, 700, 0.16);
      if (type === "hit") tone(180, 45, 0.13);
      if (type === "out") {
        labels[p.id].classList.add("out");
        tone(620, 65, 0.38);
        send({ type: "cue", to: p.id, cue: "out", turn });
      }
    }
    stop = loop((dt) => {
      if (world.winner !== null) return;
      const before = Math.ceil(-world.time);
      const full = world.radius;
      step(world, net.read, dt, effect);
      if (full === 260 && world.radius < full) {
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
    }, art.draw);
  } else {
    room.innerHTML = `<section class="ko-phone" style="--p:${colors[me]}"><div><small>Round ${round} · <span id="path">Relay</span></small><h2>${me + 1} · ${escape(players[me].name)}</h2></div><p role="status"></p><div class="ko-pad"><div id="stick" aria-label="Drag to steer"><i></i></div><button id="dash">Dash</button></div></section>`;
    path = room.querySelector("#path");
    const button = room.querySelector("#dash");
    const pad = room.querySelector(".ko-phone");
    let running = false,
      charging = false;
    current.cue = (cue) => {
      running = cue === "go";
      pad.dataset.cue = cue;
      button.disabled = !running || charging;
      room.querySelector(".ko-phone p").textContent =
        cue === "out"
          ? "Knocked out! Watch the TV."
          : running
            ? "Drag to steer · Tap to dash"
            : "Get ready · Watch the TV";
    };
    current.cue("ready");
    stop = controller(room.querySelector("#stick"), button, {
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
}
