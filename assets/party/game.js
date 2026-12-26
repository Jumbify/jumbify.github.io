import { gameId } from "./tutorial.js";
import { accessReady, showAccess, openPass } from "./access.js";
import { gameLink, seenGames, loadSlides, present, stopTutorial } from "./presentation.js";
import { pinSettings } from "./pinpoint.js";
import { rank, awards, artistPoints, comebackBonus, cheers } from "./doodle.js";
import { music } from "./music.js";
import * as motion from "./motion.js";
import { renderFuse, stopFuse, unlockFuse } from "./fuse.js";
import { knockout, dispose, packet, enableSound } from "./knockout.js";
import { playSignal, scope, trace, tuner } from "./signal.js";
import { wordKey } from "./words.js";
import {
  games,
  showRules,
  renderRound,
  choosePack,
  standings,
  place,
  roster,
} from "./rounds.js";
const $ = (id) => document.getElementById(id);
const home = $("home"),
  room = $("room"),
  status = $("status");
// Slot 6 is also used by saved strokes and older clients.
const eraser = 6;
const colors = [
  "#211a42",
  "#ed315c",
  "#ff9922",
  "#1eb87e",
  "#2975ed",
  "#9a4ad9",
  "#ffffff",
];
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
let socket,
  game,
  code,
  deadline,
  key,
  attempt = 0;
for (const button of document.querySelectorAll("[data-rules]"))
  button.onclick = () => showRules(button.dataset.rules);
$("cancelPrompts").onclick = () => $("prompts").close();
$("fuseRules").onclick = () => $("fuseHelp").showModal();
$("koRules").onclick = () => $("koHelp").showModal();
$("signalRules").onclick = () => $("brief").showModal();
$("help").onclick = () =>
  game?.fuse
    ? $("fuseRules").click()
    : game?.arcade
      ? $("koRules").click()
      : game?.mode
        ? showRules(game.mode)
        : game?.signal
          ? $("brief").showModal()
          : $("rules").click();
$("rules").onclick = () => document.querySelector("dialog").showModal();
const hosts = document.querySelectorAll("#party,#create,#signal,[data-host]");
for (const button of hosts) {
  button.onclick = () => createRoom(button.id);
  const phone = document.createElement("button");
  phone.className = "phones-only";
  phone.textContent = "Phones only";
  phone.onclick = () => {
    $("hostTitle").textContent = button.closest("article")?.querySelector("h2").textContent ?? "Host a party";
    $("hostForm").dataset.game = button.id;
    $("phoneHost").showModal();
  };
  if (button.id === "party") {
    button.insertAdjacentHTML("afterbegin", '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/></svg>');
    phone.insertAdjacentHTML("afterbegin", '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>');
  }
  button.after(phone);
}
$("cancelHost").onclick = () => $("phoneHost").close();
$("hostForm").onsubmit = (event) => {
  event.preventDefault();
  $("phoneHost").close();
  createRoom(event.target.dataset.game, $("hostName").value.trim());
};
async function createRoom(id, name = "") {
  const buttons = document.querySelectorAll(".controls button, #partyHost button");
  for (const button of buttons) button.disabled = true;
  try {
    await accessReady;
    const url = new URL("/party/create", location.origin);
    if (id !== "create") url.searchParams.set("game", id);
    if (name) url.searchParams.set("phonesOnly", "1");
    const result = await fetch(url, { method: "POST" });
    if (result.status === 428) {
      status.textContent = "Allow cookies and reload to host a game.";
      return;
    }
    if (!result.ok) throw Error();
    const data = await result.json();
    enter(data.code, data.token, name);
  } catch {
    status.textContent = "Could not create a room. Try again.";
  } finally {
    for (const button of buttons) button.disabled = false;
  }
}
$("code").oninput = () => {
  const input = $("code");
  const value = input.value.toUpperCase().replace(/[^A-Z2-9]/g, "");
  if (input.value !== value) {
    const caret = input.selectionStart;
    input.value = value;
    input.setSelectionRange(caret, caret);
  }
};
$("join").onsubmit = (e) => {
  e.preventDefault();
  enter(
    $("code").value.toUpperCase(),
    crypto.randomUUID(),
    $("name").value.trim(),
  );
};
let retry;
function enter(id, token, name) {
  attempt = 0;
  clearTimeout(retry);
  const saved = JSON.parse(sessionStorage.getItem("party-" + id));
  const retryUntil = saved?.retryUntil ?? Date.now() + 2 * 60 * 60 * 1000;
  const known = () =>
    Date.now() < retryUntil && !!sessionStorage.getItem("party-" + id);
  code = id;
  const join = () => {
    status.textContent = attempt ? "Reconnecting…" : "Connecting…";
    if (socket && socket.readyState < 2) return;
    const ws = (socket = new WebSocket(
      location.origin.replace(/^http/, "ws") + "/party/" + code,
    ));
    ws.onopen = () => send({ type: "join", token, name, seen: name ? seenGames() : [] });
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.networkLimit) {
        openPass();
        return;
      }
      if (data.accessError) {
        openPass("Could not check free plays. Please try starting again.");
        return;
      }
      if (data.pad || data.rtc || data.cue || data.arena) {
        packet(data);
        return;
      }
      if (data.limit) {
        if (!$("heard")) return;
        $("heard").textContent = "Canvas full · Undo or clear";
        setTimeout(() => {
          if ($("heard")) $("heard").textContent = "Someone got it";
        }, 2000);
        return;
      }
      if (data.ink) {
        append(data.ink);
        return;
      }
      if (data.reaction != null) {
        game.cheers = data.cheers;
        renderCheers(data.reaction);
        return;
      }
      if (!data.phase) {
        game.guesses = data.guesses;
        feed();
        enterCards("#feed > :first-child");
        return;
      }
      if (!game) {
        sessionStorage.setItem(
          "party-" + code,
          JSON.stringify({ token, name, retryUntil }),
        );
      }
      if (!game || game.party !== data.party || gameId(game) !== gameId(data)) {
        window.scrollTo(0, 0);
        const path = data.party ? "/partygames" : gameLink(data).pathname;
        for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
        if (!data.party && data.phase === "lobby") loadSlides(data).catch(() => {});
        history.replaceState(null, "", path + "?room=" + code);
      }
      attempt = 0;
      status.textContent = "";
      home.hidden = true;
      room.hidden = false;
      game = data;
      showAccess(game);
      deadline = game.remaining == null ? Infinity : Date.now() + game.remaining;
      render();
      renderWait();
      music(game.party ? null : game);
      fit();
      stayAwake();
    };
    ws.onclose = (e) => {
      if (ws !== socket) return;
      if (game?.fuse) room.querySelector(".sf-grid")?.remove();
      if (e.code !== 4000 && (known() || attempt < 1)) {
        attempt++;
        status.textContent = "Connection lost. Rejoining…";
        retry = setTimeout(join, Math.min(5000, 1000 * attempt));
        return;
      }
      attempt = 0;
      sessionStorage.removeItem("party-" + code);
      history.replaceState(
        null,
        "",
        document.body.dataset.page
          ? "/partygames/" + document.body.dataset.page
          : "/partygames",
      );
      stopFuse();
      dispose();
      stopTutorial();
      game = null;
      showAccess(null);
      music(null);
      stayAwake();
      delete document.body.dataset.phase;
      delete document.body.dataset.mode;
      document.body.classList.remove("arcade", "signal", "shared", "doodle", "fuse");
      key = null;
      motion.leave();
      home.hidden = false;
      $("library").hidden = false;
      home.classList.remove("invited");
      room.hidden = true;
      status.textContent =
        e.reason || "Room unavailable. Check the code and connection.";
    };
  };
  window.ononline = document.onvisibilitychange = () => {
    stayAwake();
    if (attempt && !document.hidden) {
      clearTimeout(retry);
      join();
    }
  };
  join();
}
const initial = new URLSearchParams(location.search).get("room");
if (/^[A-Z2-9]{5}$/.test(initial)) {
  $("code").value = initial;
  const saved = JSON.parse(sessionStorage.getItem("party-" + initial));
  if (saved) accessReady.then(() => enter(initial, saved.token, saved.name));
  else {
    $("library").hidden = true;
    home.classList.add("invited");
    $("name").focus();
  }
}
function send(m) {
  if (socket?.readyState === 1)
    socket.send(JSON.stringify({ turn: game?.turn, ...m }));
}
// Phones sit idle between turns. Keep every screen in a room from sleeping.
let wake;
async function stayAwake() {
  if (!game) {
    wake?.release().catch(() => {});
    wake = null;
  } else if ((!wake || wake.released) && !document.hidden) {
    try {
      wake = await navigator.wakeLock?.request("screen");
    } catch {}
  }
}
// The TV can't scroll. Use the largest type that fits the whole panel.
function fit() {
  const panel = document.querySelector(".shared #room > .panel");
  if (!panel) return;
  panel.style.fontSize = "";
  if (innerWidth < 851) return;
  // Rows on the move can pass below the screen. They must not shrink the type.
  const list = panel.querySelector(".standings");
  if (list) list.style.overflow = "clip";
  let low = 12,
    high = innerHeight / 24;
  for (let i = 0; i < 8; i++) {
    const size = (low + high) / 2;
    panel.style.fontSize = size + "px";
    if (document.documentElement.scrollHeight <= innerHeight) low = size;
    else high = size;
  }
  panel.style.fontSize = low + "px";
  if (list) list.style.overflow = "";
}
window.addEventListener("resize", fit);
document.fonts?.addEventListener("loadingdone", fit);
// Send what is typed just before the buzzer. Punchline saves drafts instead.
let buzzed;
function buzzer() {
  if (!game || buzzed === game.turn || deadline - Date.now() > 900) return;
  const form =
    game.mode === "punch"
      ? null
      : room.querySelector("form[data-turn],#transmit");
  if (!form) return;
  buzzed = game.turn;
  if (form.querySelector("input").value.trim()) form.requestSubmit();
}
function paceSettings() {
  const group = document.createElement("div");
  group.id = "pace";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Game pace");
  group.innerHTML = "<b>Game pace</b>";
  for (const pace of ["slow", "medium", "fast"]) {
    const button = document.createElement("button");
    button.textContent = pace[0].toUpperCase() + pace.slice(1);
    button.setAttribute("aria-pressed", game.pace === pace);
    button.onclick = () => send({ type: "pace", pace });
    group.append(button);
  }
  (game.owner ? $("settings") : $("qr").parentElement).append(group);
}

let voteAt;
function renderWait() {
  $("hurry")?.remove();
  const w = game.wait;
  if (!w) return;
  const panel = document.createElement("div");
  panel.id = "hurry";
  panel.setAttribute("role", "status");
  if (game.remaining != null) {
    panel.textContent = "Hurry Up! Countdown started.";
  } else if (w.canVote) {
    voteAt = Date.now() + w.delay;
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", w.voted);
    button.onclick = () => send({ type: "hurry", opens: w.opens, vote: !w.voted });
    panel.append(button);
  } else {
    panel.textContent = game.host
      ? "Hurry Up · " + w.votes + " of " + w.needed + " votes"
      : "Take your time. A majority vote starts the clock.";
  }
  $("clock").closest(".panel").querySelector("h2").after(panel);
  tick();
}

function tick() {
  const hurry = $("hurry")?.querySelector("button");
  if (hurry && game?.wait) {
    const left = Math.ceil((voteAt - Date.now()) / 1000);
    const w = game.wait;
    hurry.disabled = left > 0;
    const label = left > 0 ? "Hurry Up in " + left + "s"
      : (w.voted ? "Undo vote" : "Hurry Up!") + " · " + w.votes + " of " + w.needed + " votes";
    if (hurry.textContent !== label) hurry.textContent = label;
  }
  buzzer();
  const count = $("dd-count");
  if (count) {
    const left = Math.ceil((deadline - Date.now()) / 1000);
    const value = left > 3 ? "Get ready!" : left > 0 ? String(left) : "Go!";
    if (count.textContent !== value) {
      count.textContent = value;
      count.animate(
        [{ transform: "scale(1.3)" }, { transform: "scale(1)" }],
        300,
      );
    }
  }
  const clock = $("clock");
  if (!clock) return;
  const left = deadline - Date.now();
  clock.textContent =
    left === Infinity ? "Untimed" : Math.max(0, Math.ceil(left / 1000)) + "s";
  const urgent = left <= 10000;
  if (urgent && !clock.classList.contains("urgent"))
    clock.style.setProperty("--tick", -((10000 - left) % 1000) + "ms");
  clock.classList.toggle("urgent", urgent);
}
setInterval(tick, 200);
function feed() {
  if ($("feed"))
    $("feed").innerHTML = game.guesses
      .map(
        (g) =>
          "<div><b>" + escape(g.name) + "</b> " + escape(g.text) + "</div>",
      )
      .join("");
}
function enterCards(selector, stagger = 0) {
  room.querySelectorAll(selector).forEach((card, i) => {
    card.animate(
      [
        { opacity: 0, transform: "translateY(10px) scale(.94)" },
        { opacity: 1, transform: "translateY(-2px) scale(1.01)", offset: 0.75 },
        { transform: "none" },
      ],
      {
        duration: 290,
        delay: stagger * i,
        fill: "backwards",
        easing: "ease-out",
      },
    );
  });
}

const pencil = `<g transform="rotate(-35)" stroke="#211a42" stroke-width="2.2" stroke-linejoin="round">
        <path fill="#ffdb47" d="M0 0L12 -8H43Q48 -8 48 -3V3Q48 8 43 8H12Z"/>
        <path fill="#ff86ad" d="M38 -8H43Q48 -8 48 -3V3Q48 8 43 8H38Z"/>
        <path fill="#ffeacb" d="M0 0L12 -8V8Z"/><path d="M0 0L5 -3V3Z"/>
        <path d="M20 -3v2m10 -2v2m-8 3q3 5 6 0" fill="none" stroke-linecap="round"/>
      </g>`;

function waitingPencil() {
  const path =
    "M12 48 Q29 6 48 40 T84 38 C104 3 124 47 98 51 S96 7 126 32 S163 64 180 29";
  return `<svg class="dd-sketch" viewBox="0 0 225 66" aria-hidden="true">
    <path d="${path}" pathLength="1" fill="none" stroke="#7442cf" stroke-width="5" stroke-linecap="round"/>
    <g>
      <animateMotion path="${path}" dur="2s" fill="freeze"/>
      ${pencil}
    </g>
  </svg>`;
}

function renderCheers(incoming) {
  const bar = $("dd-cheers");
  if (!bar) return;
  const votes = game.cheers || {};
  if (!bar.children.length) {
    cheers.forEach(([icon], choice) => {
      const item = document.createElement(game.host ? "span" : "button");
      item.textContent = icon;
      item.append(document.createElement("b"));
      if (!game.host)
        item.onclick = () => send({ type: "cheer", round: game.round, choice });
      bar.append(item);
    });
  }
  Array.from(bar.children).forEach((item, choice) => {
    const count = Object.values(votes).filter((v) => v === choice).length;
    item.lastChild.textContent = count || "";
    item.setAttribute("aria-label", cheers[choice][1] + " · " + count);
    if (!game.host) {
      item.disabled = votes[game.me] != null;
      item.setAttribute("aria-pressed", votes[game.me] === choice);
    }
    if (incoming !== choice) return;
    const pop = document.createElement("span");
    pop.className = "dd-float";
    pop.textContent = cheers[choice][0];
    pop.setAttribute("aria-hidden", "true");
    const rect = item.getBoundingClientRect();
    pop.style.left = rect.left + rect.width / 2 + "px";
    pop.style.top = rect.top + "px";
    room.append(pop);
    pop
      .animate(
        [
          { transform: "translate(-50%,0) scale(.4)", opacity: 0 },
          {
            transform: "translate(-50%,-65%) rotate(-12deg)",
            opacity: 1,
            offset: 0.3,
          },
          { transform: "translate(-50%,-170%) rotate(12deg)", opacity: 0 },
        ],
        1050,
      )
      .finished.then(() => pop.remove());
  });
}

function partyCrew(players, me) {
  if (!players.length) return '<p>Share the code to get everyone in.</p>';
  return players.map((p, i) =>
    `<div class="person" style="${motion.seat(i)};${motion.since(p.name)}">
      <span class="face" aria-hidden="true"></span><span>${escape(p.name)}${i === me ? " (you)" : ""}${p.online ? "" : " (offline)"}</span>
    </div>`
  ).join("");
}

function scores(players, ranked = false, changes = false) {
  const order = ranked
    ? [...players].sort((a, b) => b.score - a.score)
    : players;
  return order
    .map((p) => {
      const position = ranked ? rank(players, p) : null;
      const { move, gain } = changes ? p.stats || {} : {};
      const lobby = ranked
        ? ""
        : ` style="${motion.seat(players.indexOf(p))};${motion.since(p.name)}"`;
      return `<div class="person row${ranked ? " dd-score" : ""} ${position === 1 ? "dd-lead" : ""}"${lobby}>
      ${ranked ? `<i>${position}</i>` : ""}
      <span>${escape(p.name)}${p.online ? "" : " (offline)"}</span>
      ${move ? `<em class="dd-move ${move > 0 ? "up" : "down"}">${move > 0 ? "▲" : "▼"}${Math.abs(move)}</em>` : ""}
      ${gain ? `<em class="up dd-gain">+${gain}</em>` : ""}
      <b>${p.score}</b></div>`;
    })
    .join("");
}

function podium(players) {
  return [2, 1, 3]
    .map((n) => {
      const group = players.filter((p) => rank(players, p) === n);
      return group.length
        ? `<div class="step-${n}"><strong>#${n}</strong>${group.map((p) => escape(p.name)).join(" · ")}</div>`
        : "";
    })
    .join("");
}

function prizes(players) {
  return awards(players)
    .map(
      (a) =>
        `<div><strong>${a.title}</strong>${a.names.map(escape).join(" · ")}<small>${a.detail}</small></div>`,
    )
    .join("");
}

const edit = $("edit").querySelector("textarea");
$("cancel").onclick = () => $("custom").close();
edit.oninput = () => edit.setCustomValidity("");
$("edit").onsubmit = (e) => {
  e.preventDefault();
  const words = edit.value
    .split(/[,\n]/)
    .map((w) => w.trim().replace(/ +/g, " "))
    .filter(Boolean);
  if (words.length > 50 || words.some((w) => !/^[a-zA-Z0-9 ]{1,30}$/.test(w))) {
    edit.setCustomValidity(
      "Use up to 50 entries with 1–30 letters, digits or spaces each.",
    );
    edit.reportValidity();
    return;
  }
  send({ type: "settings", pack: "Custom", words });
  $("custom").close();
};
const drawingThemes = {
  Classic: "Objects, animals and places",
  "Wild things": "Pets, bugs and wild animals",
  "Snack attack": "Sweet treats and savory bites",
  "Out of this world": "Planets, aliens and space travel",
  "Make believe": "Magic, monsters and fairy tales",
  "Game day": "Sports, gear and big plays",
  "Around the house": "Furniture and everyday objects",
  "Silly scenes": "Goofy objects and animal antics",
  "On the move": "Vehicles and travel mishaps",
  "On the job": "Jobs, tools and office life",
  Custom: "Your own words and phrases",
};

function settings(active) {
  const { selected, packs, count, custom } = game.settings;
  const required = Math.max(active, 2) * game.rounds + 2;
  if (custom.length) packs.Custom = custom.length;
  const panel = $("settings");
  panel.innerHTML =
    '<div class="row"><h3>Mix word packs</h3><b>' +
    count +
    ' prompts</b></div><div id="packs"></div><button class="quiet" id="add"></button><div class="row" id="rounds"><b>Rounds</b></div>';
  const option = (parent, label, on, action) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (action.pack && drawingThemes[action.pack]) {
      const detail = document.createElement("span");
      detail.className = "pack-description";
      detail.textContent = drawingThemes[action.pack];
      b.append(detail);
    }
    b.setAttribute("aria-pressed", on);
    b.onclick = () => send({ type: "settings", ...action });
    $(parent).append(b);
  };
  for (const [pack, n] of Object.entries(packs))
    option("packs", pack + " · " + n, selected.includes(pack), { pack });
  for (const rounds of [1, 2, 3])
    option("rounds", rounds, rounds === game.rounds, { rounds });
  $("add").textContent = custom.length
    ? "Edit custom pack"
    : "+ Add your own words";
  $("add").onclick = () => {
    edit.value = custom.join("\n");
    edit.setCustomValidity("");
    $("custom").showModal();
  };
  if (active >= 2)
    $("start").nextElementSibling.textContent =
      active * game.rounds +
      " turns · " + game.drawDuration / 1000 + " seconds to draw";
  if (count < required) {
    $("start").disabled = true;
    $("start").nextElementSibling.textContent =
      "Add " + (required - count) + " more to give everyone three choices.";
  }
}
function fitViewport() {
  const height = window.visualViewport?.height ?? window.innerHeight;
  document.documentElement.style.setProperty("--visible", height + "px");
  document.body.classList.toggle("short", height < 535);
}
fitViewport();
window.addEventListener("resize", fitViewport);
window.visualViewport?.addEventListener("resize", fitViewport);
function render() {
  const { phase, round, turn, players } = game;
  motion.scene(phase + round + turn, players, phase === "lobby");
  draw();
  motion.settle(room);
  // The scoreboard measures its rows, so the type must be its final size.
  fit();
  const list = room.querySelector(".standings");
  // Pinpoint waits for its target. Other games start once the result has landed,
  // and one with a longer reveal sets game.tallyAt while it draws.
  if (list && game.mode !== "pinpoint")
    motion.tally(list, players, motion.gains(players), motion.age() - (game.tallyAt ?? 500));
}
// The hub's cover art introduces each game to the room too.
const cover = () =>
  document.querySelector(
    `[data-game="${gameId(game)}"] .cover`,
  ).outerHTML;
function draw() {
  const { players, phase, host, turn, me, word, winner, lines } = game;
  const artist = me === turn;
  const active = players.filter((p) => p.online).length;
  const manages = host || game.owner;
  const reset = manages
    ? '<button id="reset" class="quiet">Back to lobby</button>'
    : "";
  const body = document.body;
  const scene = phase + game.round + turn;
  const changed = body.dataset.scene !== scene;
  const previousPhase = body.dataset.phase;
  if (changed) window.scrollTo(0, 0);
  body.dataset.scene = scene;
  body.dataset.phase = phase;
  body.classList.toggle(
    "doodle",
    !(game.party || game.mode || game.signal || game.arcade || game.fuse),
  );
  body.classList.toggle("shared", host);
  room.className = host ? "" : "compact";
  room.classList.toggle("party-room", !!game.party);
  body.classList.toggle("signal", !!game.signal);
  body.classList.toggle("arcade", !!game.arcade);
  body.classList.toggle("fuse", !!game.fuse);
  if (game.mode) body.dataset.mode = game.mode;
  else delete body.dataset.mode;
  $("help").hidden = !!game.party;
  if (changed && previousPhase && !body.classList.contains("doodle"))
    motion.change();
  if (phase === "tutorial") {
    room.className = "";
    for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
    present(room, game, send, deadline);
    return;
  }
  stopTutorial();
  if (game.arcade && phase !== "lobby") {
    room.className = "";
    knockout(room, game, send, escape);
    return;
  }
  dispose();
  if (game.fuse && phase !== "lobby") {
    renderFuse(room, game, send, escape);
    return;
  }
  stopFuse();
  const minimum = game.min ?? (game.fuse ? 3 : game.signal ? 4 : 2);
  if (game.mode && phase !== "lobby") {
    renderRound(room, game, send, escape);
    tick();
    return;
  }
  if (game.signal && phase !== "lobby") {
    renderSignal(game, reset, changed);
    tick();
    return;
  }
  if (phase === "lobby") {
    const focusedPick = document.activeElement?.dataset.pick;
    const name = game.party ? "Party lobby" : game.fuse
      ? "Short Fuse"
      : game.arcade
        ? "Knockout"
        : game.mode
          ? games[game.mode].name
          : game.signal
            ? "Signal Lost"
            : '<span class="dd-logo">Doodle <em>Dash!</em></span>';
    room.innerHTML =
      '<div class="' +
      (host ? "lobby" : "joined") +
      '">' +
      (game.owner
        ? `<div class="panel phone-invite">
            <div id="qr"></div><div>Room code<strong>${code}</strong>
            <button id="invite" class="quiet">Copy link</button></div>
          </div>
          ${game.arcade ? "<p>Keep this game visible on your phone so the arena keeps moving for everyone.</p>" : ""}`
        : "") +
      (host
        ? '<div class="panel"><h2>Scan to join</h2><div id="qr"></div>jumbify.com/partygames<strong>' +
          code + "</strong>" +
          (game.party ? '<button id="invite" class="quiet">Copy link</button>' : "") + "</div>"
        : "") +
      '<div class="panel"><div class="lobby-head">' +
      (game.party && !manages ? '<img class="buddy" src="/assets/party/buddy.svg" alt="">' : "") +
      (game.owner || game.party ? "" : cover()) +
      "<div>" +
      (manages
        ? "<h2>" + name + "</h2>" + (game.owner ? "<small>Hosting as " + escape(players[me].name) + "</small>" : "")
        : "<small>" +
          name +
          " · " +
          code +
          "</small><h2>You’re in, " +
          escape(players[me].name) +
          (game.party ? '!</h2><p class="waiting">Your host is picking a game…</p><p>Keep this tab open. You’ll join automatically.</p>' : game.mode === "pinpoint"
            ? "!</h2><p>Everyone takes a turn as the guide. When it’s yours, don’t show anyone your number.</p>"
            : "!</h2><p>Waiting for the host to start.</p>")) +
      (manages && !game.party ? '<button id="changeGame" class="quiet">Change game</button>' : "") +
      "<h3>" +
      active +
      " of " +
      (game.max ?? 10) +
      ' players</h3><div class="crew" aria-live="polite">' +
      (game.party ? partyCrew(players, me) : scores(players)) +
      "</div></div></div>" +
      (manages
        ? game.party ? '<h3>Choose a game</h3><div id="gameChoices"></div>' :
          '<div id="settings"></div><button id="start" ' +
          (active < minimum ? "disabled" : "") +
          ">Start game</button><p>" +
          (active < minimum
            ? "Waiting for " + (minimum - active) + (minimum - active === 1 ? " more player." : " more players.")
            : game.fuse
              ? "Beat the challenge, pass the bomb."
              : game.arcade
                ? "Drag to steer. Tap Dash to bump rivals."
                : game.mode === "pinpoint"
                  ? "One player gives a clue. Everyone else guesses the number."
                : game.mode
                  ? "Keep your phone private."
                  : game.signal
                    ? "Keep your role secret. Tap the format to change it."
                    : "Everyone draws once per round.") +
          "</p>"
        : "") +
      "</div></div>";
    if (manages) {
      if ($("invite")) {
        $("invite").onclick = async (event) => {
          const button = event.currentTarget;
          try {
            await navigator.clipboard.writeText(location.href);
            button.textContent = "Copied!";
          } catch {
            prompt("Copy this room link", location.href);
          }
        };
      }
      QrCreator.render(
        {
          text: location.href,
          size: 640,
          fill: "#211a42",
          background: "#fff",
          radius: 0,
          ecLevel: "M",
        },
        $("qr"),
      );
      if (game.party) {
        for (const card of document.querySelectorAll("article[data-game]")) {
          const id = card.dataset.game;
          const [min, max] = game.limits[id];
          const button = document.createElement("button");
          button.dataset.pick = id;
          button.disabled = game.seats > max;
          const label = document.createElement("span");
          label.textContent = card.querySelector("h2 a").textContent;
          button.append(label);
          const count = document.createElement("small");
          count.textContent = button.disabled ? "Max " + max + " players"
            : min + "–" + max + " players" + (active >= min ? " · Ready" : "");
          label.append(count);
          button.onclick = () => send({ type: "selectGame", game: id });
          $("gameChoices").append(button);
          if (focusedPick === id) button.focus({ preventScroll: true });
        }
        return;
      }
      $("changeGame").onclick = () => send({ type: "selectGame", game: "party" });
      if (game.signal) {
        $("settings").innerHTML =
          '<button id="rotation" class="quiet">' +
          (game.rotation
            ? "Full rotation · " + active + " rounds"
            : "Quick match · 3 rounds") +
          " ↻</button>";
        $("rotation").onclick = () => send({ type: "rotation" });
      } else if (game.mode === "likely") choosePack(game, send);
      else if (game.mode === "pinpoint") pinSettings(game, send);
      else if (!game.fuse && !game.arcade && !game.signal && !game.mode)
        settings(active);
      if (game.pace) paceSettings();
      if (game.owner) $("start").nextElementSibling.after($("settings"));
      if (game.access?.remaining === 0 && !game.access.premium)
        $("start").textContent = "Unlock to play";
      $("start").onclick = () => {
        if (game.access?.remaining === 0 && !game.access.premium) return openPass();
        if (game.fuse) unlockFuse();
        if (game.arcade) enableSound();
        send({ type: "start" });
      };
    }
  } else if (phase === "intro" || phase === "countdown") {
    key = null;
    room.innerHTML = `<div class="panel compact dd-show">
      ${
        phase === "intro"
          ? `<small>Doodle Dash · How to play</small>
        <h2>${escape(players[0].name)} draws first!</h2>
        <p>You have ${game.drawDuration / 1000} seconds to draw your word.</p>
        <p>Type your guess or call it out. The first correct guess earns 100–300 points. The artist gets 75% of that.</p>`
          : "<small>Game over</small><h2>Final scores in…</h2>"
      }
      <strong id="dd-count" aria-live="polite"></strong>${reset}</div>`;
    tick();
  } else if (phase === "standings") {
    key = null;
    room.innerHTML = `<div class="panel compact dd-show"><small>Round ${game.round} complete</small>
      <h2>Standings <b id="clock"></b></h2>
      ${scores(players, true, true)}
      <p>Up next · ${escape(players[0].name)}</p>${reset}</div>`;
    tick();
  } else if (phase === "pick") {
    key = null;
    const bonus = host ? 0 : comebackBonus(players, players[me], artist);
    room.innerHTML =
      '<div class="panel compact"><small>Round ' +
      game.round +
      " / " +
      game.rounds +
      " · Turn " +
      (turn + 1) +
      " / " +
      players.length +
      '</small><h2 class="row">' +
      (artist
        ? "Pick a word"
        : escape(players[turn].name) + " is choosing") +
      '<b id="clock"></b></h2><div id="options"></div><p>' +
      (artist
        ? "Out of time? You’ll draw the easy word."
        : "Type your guess or call it out.") +
      (bonus ? ` Comeback bonus if solved: +${bonus}` : "") +
      "</p>" +
      scores(players, true) +
      reset +
      "</div>";
    if (!artist) $("options").innerHTML = waitingPencil();
    game.choices?.forEach((word, index) => {
      const b = document.createElement("button");
      const { label, points } = game.levels[index];
      const info = document.createElement("span");
      info.textContent = label;
      const score = document.createElement("div");
      score.textContent =
        "Guesser +" + points + " · Artist +" + (artistPoints(points) + bonus);
      const prompt = document.createElement("b");
      prompt.textContent = word;
      b.append(info, prompt, score);
      b.onclick = () => send({ type: "pick", index });
      $("options").append(b);
    });
    tick();
  } else if (phase === "judge") {
    key = null;
    room.innerHTML =
      '<div class="panel compact"><small>Spoken answer</small><h2 class="row">' +
      (artist
        ? "Who guessed first?"
        : escape(players[turn].name) + " is confirming the answer") +
      '<b id="clock"></b></h2><div id="winners"></div>' +
      reset +
      "</div>";
    if (artist) {
      players.forEach((p, i) => {
        if (i === me) return;
        const button = document.createElement("button");
        button.textContent = p.name;
        button.onclick = () => send({ type: "award", player: i });
        $("winners").append(button);
      });
      const cancel = document.createElement("button");
      cancel.className = "quiet";
      cancel.textContent = "Keep drawing";
      cancel.onclick = () => send({ type: "cancel" });
      $("winners").after(cancel);
    }
    tick();
  } else if (phase === "final") {
    const ranked = [...players].sort((a, b) => b.score - a.score);
    const winners = ranked.filter((p) => p.score === ranked[0].score);
    room.innerHTML =
      `<div class="panel dd-show dd-final"><div class="dd-confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="left:${i * 2.8}%;animation-delay:${((i * 7) % 19) / 10}s"></i>`).join("")}</div><small>Final scores</small><h2>` +
      (winners.length > 1
        ? "It’s a tie!"
        : escape(winners[0].name) + " wins!") +
      "</h2>" +
      (host ? "" : place(players, me, true)) +
      `<div class="dd-results"><div><div class="dd-podium">${podium(ranked)}</div>
      <div class="dd-prizes">${prizes(ranked)}</div></div>
      <div>${scores(ranked, true)}</div></div>` +
      (manages
        ? '<button id="reset">Play again</button>'
        : "<p>Waiting for the host…</p>") +
      "</div>";
  } else {
    const drawing = phase === "draw";
    const { label, points } = game.level ?? { label: "Easy", points: 100 };
    const title = drawing
      ? artist
        ? "Draw " + escape(word)
        : escape(players[turn].name) + " is drawing"
      : escape(word) +
        " · " +
        (winner ? escape(winner) + " got it!" : "Time’s up!");
    const next = phase + turn + "-" + game.round;
    if (key !== next) {
      room.innerHTML =
        "<small>Round " +
        game.round +
        " / " +
        game.rounds +
        " · Turn " +
        (turn + 1) +
        " / " +
        players.length +
        " · " +
        label +
        '</small><h2 class="row">' +
        title +
        '<b id="clock"></b></h2><div id="hint"></div><div class="' +
        (host ? "stage" : "") +
        '"><div class="play"><canvas id="board" width="800" height="600"></canvas>' +
        (drawing && artist
          ? '<div id="tools"><button id="heard">Someone got it</button></div>'
          : drawing && !host
            ? '<form class="row" id="guess"><input aria-label="Guess" enterkeyhint="send" placeholder="Your guess" autocomplete="off" maxlength="48" required><button>Guess</button></form>'
            : "") +
        '</div><div class="' +
        (host ? "panel" : "") +
        '">' +
        (host ? "<h3>Guesses</h3>" : "") +
        '<div id="feed"></div><div id="scores"></div>' +
        reset +
        "</div></div>";
      if (!drawing) {
        const bar = document.createElement("div");
        bar.id = "dd-cheers";
        bar.setAttribute("role", "group");
        bar.setAttribute(
          "aria-label",
          host ? "Reactions" : "React to this drawing",
        );
        if (host) $("feed").parentNode.prepend(bar);
        else $("hint").after(bar);
      }
      if ($("tools")) tools();
      if ($("guess"))
        $("guess").onsubmit = (e) => {
          e.preventDefault();
          const input = e.target.elements[0];
          send({ type: "guess", text: input.value });
          input.value = "";
          input.focus();
        };
    }
    key = next;
    if (!drawing && winner) {
      const earned = (p, base) => {
        const { gain = base, bonus } = p.stats || {};
        return (
          p.name + " +" + gain + (bonus ? ` (includes +${bonus} comeback)` : "")
        );
      };
      $("hint").textContent =
        earned(
          players.find((p) => p.name === winner),
          points,
        ) +
        " · " +
        earned(players[turn], artistPoints(points));
    } else {
      $("hint").textContent =
        drawing && !artist && game.hint ? "Hint  " + game.hint : "";
    }
    tick();
    feed();
    $("scores").innerHTML =
      host || !drawing ? scores(players, true, !drawing) : "";
    const ctx = $("board").getContext("2d");
    ctx.clearRect(0, 0, 800, 600);
    lines.forEach((l) => paint(l));
    if (drawing && !$("clock").classList.contains("dd-timer")) {
      $("clock").style.setProperty("--duration", game.drawDuration + "ms");
      $("clock").classList.add("dd-timer");
      $("clock").style.setProperty("--elapsed", game.remaining - game.drawDuration + "ms");
    }
    room.classList.toggle("dd-solved", !!winner);
    if (!drawing) renderCheers();
    if (winner)
      motion.tally($("scores"), players, players.map((p) => p.stats?.gain || 0));
  }
  if (changed) {
    // Keep the drawing surface still through judging and the answer reveal.
    if (
      previousPhase &&
      body.classList.contains("doodle") &&
      (["intro", "pick", "standings", "countdown", "final", "lobby"].includes(phase) ||
        (phase === "draw" && previousPhase === "pick"))
    )
      motion.change();
    if (phase === "pick") enterCards("#options button", 65);
    if (phase === "standings") enterCards(".dd-score", 45);
    if (phase === "final") enterCards(".dd-prizes > div", 150);
    if (phase === "reveal" || phase === "intro" || phase === "final")
      enterCards("h2");
  }
  if (phase === "lobby" || phase === "final") key = null;
  if ($("feed")) $("feed").setAttribute("aria-live", "polite");
  if ($("reset"))
    $("reset").onclick = () => {
      if (phase === "final" || confirm("End this game and reset scores?"))
        send({ type: "reset" });
    };
}
function paint({ color, size, points }) {
  const c = $("board").getContext("2d");
  c.globalCompositeOperation =
    color === eraser ? "destination-out" : "source-over";
  c.strokeStyle = colors[color];
  c.lineWidth = size;
  c.lineCap = c.lineJoin = "round";
  if (points.length === 2) {
    c.fillStyle = colors[color];
    c.beginPath();
    c.arc(points[0], points[1], size / 2, 0, 2 * Math.PI);
    c.fill();
    return;
  }
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.stroke();
}
function followStroke({ points, color, begin }) {
  const board = $("board");
  let pen = $("dd-pen");
  if (color === eraser) {
    pen?.remove();
    return;
  }
  if (!pen) {
    board.insertAdjacentHTML(
      "afterend",
      `<svg id="dd-pen" viewBox="0 -36 50 44" aria-hidden="true">${pencil}</svg>`,
    );
    pen = $("dd-pen");
    pen.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }],
      { id: "dd-rest", duration: 550, fill: "both" },
    );
  }
  const x =
    board.offsetLeft +
    board.clientLeft +
    (board.clientWidth * points.at(-2)) / board.width;
  const y =
    board.offsetTop +
    board.clientTop +
    (board.clientHeight * points.at(-1)) / board.height;
  pen.style.transition = begin ? "none" : "transform 35ms linear";
  pen.style.transform = `translate(${x}px, ${y}px) translateY(-81.82%)`;
  const fade = pen.getAnimations().find((a) => a.id === "dd-rest");
  if (fade) {
    fade.currentTime = 0;
    fade.play();
  }
}
function append(line) {
  if (game.host && game.phase === "draw") followStroke(line);
  const prev = game.lines.at(-1);
  if (!prev || line.begin) {
    game.lines.push(line);
    paint(line);
  } else {
    paint({ ...line, points: [...prev.points.slice(-2), ...line.points] });
    prev.points.push(...line.points);
  }
}
function tools() {
  $("board").classList.add("draw");
  let last;
  const canvas = $("board"),
    bar = $("tools");
  let color = 0,
    penSize = 6,
    eraserSize = 30,
    pointer,
    points = [],
    begin;
  const width = () => (color === eraser ? eraserSize : penSize);
  const labels = ["Ink", "Red", "Orange", "Green", "Blue", "Purple", "Eraser"];
  const heard = $("heard");
  heard.onclick = () => send({ type: "heard" });
  function palette() {
    bar.replaceChildren();
    function button(text, label, action, selected, bg) {
      const b = document.createElement("button");
      b.textContent = text;
      b.setAttribute("aria-label", label);
      b.onclick = () => {
        if (pointer == null) action();
      };
      if (bg) b.style.background = bg;
      if (selected !== undefined) b.setAttribute("aria-pressed", selected);
      if (selected) b.className = "selected";
      bar.append(b);
      return b;
    }
    colors.forEach((bg, i) =>
      button(
        i === eraser ? "Erase" : color === i ? "✓" : "",
        labels[i],
        () => {
          color = i;
          palette();
        },
        color === i,
        bg,
      ),
    );
    [6, 14, 30].forEach((n) => {
      const brush = button(
        "",
        n + " px",
        () => {
          if (color === eraser) eraserSize = n;
          else penSize = n;
          palette();
        },
        width() === n,
      );
      brush.title = n + " px";
      brush.style.setProperty("--diameter", n * 0.7 + "px");
      brush.classList.add("brush");
    });
    for (const type of ["undo", "clear"])
      button(type, type, () => send({ type }));
    bar.append(heard);
  }
  palette();
  function flush() {
    if (points.length) {
      send({ type: "ink", color, size: width(), points, begin });
      begin = false;
      points = [];
    }
  }
  function move(e) {
    if (pointer !== e.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    const coord = (v, max) => Math.round(Math.max(0, Math.min(max, v * max)));
    points.push(
      coord((e.clientX - rect.left - 3) / (rect.width - 6), 800),
      coord((e.clientY - rect.top - 3) / (rect.height - 6), 600),
    );
    const point = points.slice(-2);
    paint({ color, size: width(), points: last ? [...last, ...point] : point });
    last = point;
    if (points.length === 2) setTimeout(flush, 35);
    if (points.length >= 100) flush();
  }
  // Keep long presses and drags on the drawing surface in the game.
  for (const type of ["selectstart", "dragstart", "contextmenu"])
    canvas.addEventListener(type, (e) => e.preventDefault());
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    if (e.button !== 0 || pointer != null) return;
    window.getSelection()?.removeAllRanges();
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    last = null;
    begin = true;
    move(e);
  };
  canvas.onpointermove = (e) => {
    move(e);
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (e.pointerId === pointer) {
          flush();
          pointer = null;
        }
      };
}

function renderSignal(g, reset, changed) {
  const { players, me, host, round, phase, options, answer, mine, result } = g;
  const title =
    "<small>Signal Lost &nbsp; / &nbsp; Round " +
    round +
    " of " +
    g.rounds +
    "</small>";
  const clue = (i) =>
    g.clues?.[i]
      ? `<span>${escape(g.clues[i])}</span>`
      : '<span class="none">No clue</span>';
  if (result) {
    // Nothing changes until the host moves on, so keep focus and scrolling.
    if (!changed && room.querySelector(".report")) return;
    const best = Math.max(...players.map((p) => p.score));
    const leaders = players.filter((p) => p.score === best);
    const end = round === g.rounds;
    const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
    const spy = escape(players[result.spy].name);
    // One size for the whole room, so the static says nothing about the name.
    const longest = Math.max(...players.map((p) => p.name.length));
    const tag = end ? "h3" : "h2";
    const outcome = result.caught ? "caught" : "escaped";
    const reveal = `<${tag} class="unmasked" style="--longest:${longest}"><small>The interceptor</small> <span class="tuned"><b>${spy}</b></span> <strong class="${outcome}">${result.caught ? "was caught" : "escaped"}</strong></${tag}>${scope(outcome)}`;
    const story = `<div class="facts"><p>Secret word <b>${result.answer}</b></p><p class="${result.decoded ? "" : "miss"}">Interceptor’s pick <b>${result.guess ? (result.decoded ? "✓ " : "✗ ") + result.guess : "No guess"}</b></p></div>`;
    const table = `<div class="side"><h3>${end ? "Final scores" : "Standings"}</h3>${standings(players, escape, me)}</div>`;
    room.innerHTML = `<div class="panel report"><div class="row">${title}${host || g.owner ? (end ? '<button id="again">Play again</button>' : '<button id="next">Next round</button>') : ""}</div>
   ${end ? `<h2 class="winner">${leaders.length === 1 ? escape(leaders[0].name) + " wins!" : "Tie for first!"}</h2>${scope("lock")}` : ""}
   ${host ? "" : `<div class="mine"><b>+${result.gains[me]}</b> this round${place(players, me, end)}</div>`}
   <div class="split">${end ? table : ""}<div class="result">${reveal}${story}
   <div class="readout">${players.map(({ name }, i) => `<div class="${i === result.spy ? "spy" : ""}"><b>${escape(name)}${i === me ? " (you)" : ""}</b>${clue(i)}<em>${i === result.spy ? "Interceptor · " : ""}${plural(result.counts[i], "vote")} · <i class="${result.gains[i] ? "gain" : ""}">+${result.gains[i]}</i></em></div>`).join("")}</div></div>${end ? "" : table}</div>
   ${host || g.owner ? (end ? "" : reset) : "<p>Waiting for the host…</p>"}</div>`;
    if ($("next")) $("next").onclick = () => send({ type: "next" });
    playSignal(room, g);
  } else {
    const writing = phase === "clues";
    // Preserve focus, the onscreen keyboard and an open secret as other
    // players lock in. A new phase or round always draws a new screen.
    if (
      !changed &&
      (mine === undefined
        ? writing
          ? $("transmit")
          : room.querySelector(".ballot")
        : $("locked"))
    ) {
      $("progress").textContent = g.ready;
      return;
    }
    const board = `<div class="frequencies">${g.board.map((w) => `<div>${w}</div>`).join("")}</div>`;
    const clues = `<div class="readout">${players.map((p, i) => `<div class="${g.done?.[i] ? "done" : ""}"><b>${g.done?.[i] ? "✓ " : ""}${escape(p.name)}</b>${clue(i)}${trace(i)}</div>`).join("")}</div>`;
    const crew = !writing && !options;
    let action = "";
    if (!host) {
      action = options
        ? `<p>Interceptor · One of these is real</p><h2>${options.map((w) => `<span>${w}</span>`).join(" ")}</h2>`
        : `<p>Crew · Your word</p><h2>${answer}</h2>`;
      if (writing)
        action += `<p>${options ? "Blend in with a clue that could fit." : "Hint at it without giving it away."}</p>`;
      action =
        '<details class="secret"><summary><span>Tap to check your secret</span><span>Tap to hide your secret</span></summary>' +
        action +
        "</details>";
      if (mine !== undefined)
        action +=
          '<p id="locked" tabindex="-1">✓ Locked in · <b>' +
          escape(!writing && !options ? players[mine].name : mine) +
          "</b></p>";
      else if (writing)
        action +=
          '<form id="transmit"><label>Give one clue outside the board<input aria-label="Clue" aria-describedby="clueRule" required maxlength="20" autocomplete="off" enterkeyhint="send"/><span id="clueRule">One word, letters only</span></label><button>Send clue</button></form>';
      else
        action += `<p>${options ? "Decode the word" : "Vote for the interceptor"} · Tap to lock</p><div class="ballot">${(options || players.map((p) => p.name)).map((name, i) => (!options && i === me ? "" : `<button data-pick="${i}"><b>${escape(name)}</b>${options ? "" : clue(i)}</button>`)).join("")}</div>`;
    }
    const focused = room.contains(document.activeElement);
    room.innerHTML = `<div class="panel ${writing ? "" : "debate"}"><div class="row">${title}<b id="timer"><span id="clock"></span></b></div>
     ${tuner(g.channel)}
     <h2>${g.channel}</h2>
     <p>${writing ? "Send a clue" : "Discuss and vote"} · <span id="progress">${g.ready}</span>/${players.length} locked</p>
     ${host ? (writing ? scope() + board + roster(players, g.done, escape) + "<p>Crew, hint at your word. Interceptor, blend in. Clues appear together.</p>" : clues + board) : action + (writing ? board : crew && mine === undefined ? "" : clues)}
     ${reset}</div>`;
    // The control that was just used is gone. Keep keyboard and screen reader
    // users on the confirmation that replaced it.
    if (!changed && focused) $("locked")?.focus({ preventScroll: true });
    if (changed) enterCards(writing ? ".frequencies > div" : ".readout > div", 45);
    if ($("transmit")) {
      const input = $("transmit").querySelector("input");
      input.oninput = () => input.setCustomValidity("");
      $("transmit").onsubmit = (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (
          !/^\p{L}{1,20}$/u.test(text) ||
          g.board.some((w) => wordKey(w) === wordKey(text))
        ) {
          input.setCustomValidity(
            "Use one word, letters only, outside the board.",
          );
          input.reportValidity();
        } else send({ type: "clue", text });
      };
    }
    for (const b of room.querySelectorAll("[data-pick]"))
      b.onclick = () =>
        send({
          type: "vote",
          pick: options ? options[b.dataset.pick] : Number(b.dataset.pick),
        });
  }
  if ($("again")) $("again").onclick = () => send({ type: "reset" });
  if ($("reset"))
    $("reset").onclick = () => {
      if (confirm("End this game and reset scores?")) send({ type: "reset" });
    };
}
