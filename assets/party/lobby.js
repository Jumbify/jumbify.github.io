// The party before a game is picked: get everyone in, then browse together.
import * as motion from "./motion.js";
const $ = (id) => document.getElementById(id);

// Fill #qr and wire #invite wherever a lobby shows them.
export function invite() {
  const button = $("invite");
  if (button) {
    const label = navigator.share ? "Share link" : "Copy link";
    button.textContent = label;
    button.onclick = async () => {
      const url = location.href;
      if (navigator.share) {
        await navigator.share({ title: "Jumbify Party Games", url }).catch(() => {});
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        button.textContent = "Copied!";
        setTimeout(() => (button.textContent = label), 2000);
      } catch {
        prompt("Copy this room link", url);
      }
    };
  }
  if (!$("qr")) return;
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
}

const face = (i) =>
  `<span class="face" style="${motion.seat(i)}" aria-hidden="true"></span>`;

function crew(players, me, escape) {
  return players
    .map(
      (p, i) =>
        `<div class="person" style="${motion.since(p.name)}">${face(i)}<span>${escape(p.name)}${i === me ? " (you)" : ""}${p.online ? "" : " (offline)"}</span></div>`,
    )
    .join("");
}

// Two broad types to filter by. Each card also names its own kind of game.
const types = { "": "All", social: "Social", action: "Action" };
const typeOf = (id) => card(id).querySelector(".kind").dataset.type;

// Each device filters for itself. `items` maps game ids to what to show or hide.
let chosen = "";
export function filterGames(group, items) {
  // Both pickers feature released games in catalog order, independent of
  // the order the server lists player limits in.
  const released = [...document.querySelectorAll("#library article[data-game]")]
    .filter((item) => !item.querySelector(".alpha-tag"))
    .map((item) => items.get(item.dataset.game))
    .filter(Boolean);
  released[0]?.parentElement.prepend(...released);

  group.className = "types";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Type of game");
  const apply = () => {
    for (const button of group.children)
      button.setAttribute("aria-pressed", button.dataset.type === chosen);
    for (const [id, item] of items) item.hidden = !!chosen && typeOf(id) !== chosen;
  };
  for (const [type, label] of Object.entries(types)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.type = type;
    const count = [...items].filter(([id]) => !type || typeOf(id) === type).length;
    button.textContent = label + " (" + count + ")";
    button.onclick = () => {
      chosen = type;
      apply();
    };
    group.append(button);
  }
  apply();
}

const card = (id) => document.querySelector(`article[data-game="${id}"]`);
const title = (id) => card(id).querySelector("h2 a").textContent;
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

// Build each screen once and update it in place, so people joining or voting
// never swallow a tap, move focus or lose a phone's scroll position.
export function renderParty(room, game, code, send, escape) {
  if (game.browsing) browse(room, game, code, send);
  else gather(room, game, code, send, escape);
}

function gather(room, game, code, send, escape) {
  const { players, me } = game;
  const manages = game.host || game.owner;
  const online = players.filter((p) => p.online).length;
  if (!room.querySelector(".gather")) {
    room.innerHTML = manages
      ? `<div class="lobby gather">
          <div class="panel">
            ${game.online ? `<h2>Play online</h2>
            <p>Share the link or enter this code at <b>jumbify.com/partygames</b></p>
            <strong>${code}</strong>
            <button id="invite"></button>
            <p>For games with discussion, join a voice call together.</p>` : `<h2>Scan to join</h2>
            <div id="qr"></div>
            <p>or enter this code at <b>jumbify.com/partygames</b></p>
            <strong>${code}</strong>
            <button id="invite" class="quiet"></button>`}
          </div>
          <div class="panel">
            <div class="roster-title"><h2>Who’s in?</h2>
              <p id="count" role="status"></p></div>
            <div class="crew" aria-live="polite"></div>
            <div class="next">
              <button id="browseGames"></button>
              <button id="allGames" class="quiet">Browse all games</button>
              <p id="nextHint"></p>
            </div>
          </div>
        </div>`
      : `<div class="joined gather">
          <div class="panel">
            <img class="buddy" src="/assets/party/buddy.svg" alt="">
            <h2>You’re in, ${escape(players[me].name)}!</h2>
            <p class="waiting">${game.online ? "Playing online · Join your friends’ call for discussion." : "Waiting for everyone to join…"}</p>
            <p>${game.first ? "First up: " + title(game.first) + "." : "You’ll vote on a game next."} Keep this tab open.${game.first === "coup" ? " Keep your screen private." : ""}</p>
            <p class="guest-code">Room <b>${code}</b></p>
            <p id="count"></p>
            <div class="crew" aria-live="polite"></div>
          </div>
        </div>`;
    if (manages) {
      invite();
      $("allGames").onclick = () => send({ type: "browse", open: true });
    }
  }
  const count = players.length + " of " + game.max + " players";
  if ($("count").textContent !== count) $("count").textContent = count;
  room.querySelector(".crew").innerHTML = crew(players, me, escape);
  if (!manages) return;
  const { first } = game;
  const direct = first && game.seats <= game.limits[first][1];
  const minimum = direct ? game.limits[first][0] : 2;
  const ready = online >= minimum;
  const next = $("browseGames");
  next.disabled = !ready;
  next.textContent = !ready
    ? "Waiting for players…"
    : direct
      ? "Play " + title(first)
      : "Pick a game";
  next.onclick = () =>
    send(direct ? { type: "selectGame", game: first } : { type: "browse", open: true });
  $("allGames").hidden = online < 2 || !direct;
  $("nextHint").textContent = ready && players.length >= game.max
    ? "The lobby is full."
    : ready
    ? "Friends can still join until the game starts."
    : "You need " + plural(minimum - online, online ? "more player" : "player") + " to start" + (direct ? " " + title(first) : "") + ".";
}

function browse(room, game, code, send) {
  const { players, me } = game;
  const manages = game.host || game.owner;
  const online = players.filter((p) => p.online).length;
  if (!room.querySelector(".browse")) {
    room.innerHTML = `<div class="browse">
      <div class="browse-head">
        <div><h2>${manages ? "Pick a game" : "What should we play?"}</h2>
          <p>${manages ? "Players can vote. The host decides." : "Tap a game to vote. The host decides."}</p></div>
        <div id="roomTypes"></div>
        ${manages ? `<div class="late">${game.host ? '<div id="qr"></div>' : ""}<div>Still joining?<strong>${code}</strong></div><button id="gather" class="quiet">Invite players</button></div>` : ""}
      </div>
      <div id="gameChoices"></div></div>`;
    const tiles = new Map();
    for (const id of Object.keys(game.limits)) {
      const button = document.createElement("button");
      button.dataset.pick = id;
      button.innerHTML =
        card(id).querySelector(".cover").outerHTML +
        "<b></b><small></small><p></p><span class=\"votes\"></span>";
      const heading = button.querySelector(":scope > b");
      heading.textContent = title(id);
      const tag = card(id).querySelector(".alpha-tag");
      if (tag) heading.append(" ", tag.cloneNode(true));
      button.querySelector("p").textContent = card(id).querySelector(".details p").textContent;
      button.onclick = () =>
        send({ type: manages ? "selectGame" : "pick", game: id });
      $("gameChoices").append(button);
      tiles.set(id, button);
    }
    filterGames($("roomTypes"), tiles);
    if (game.host) invite();
    if (manages) $("gather").onclick = () => send({ type: "browse", open: false });
  }
  for (const button of $("gameChoices").children) {
    const id = button.dataset.pick;
    const [min, max] = game.limits[id];
    const full = game.seats > max;
    button.disabled = full;
    button.classList.toggle("short-handed", online < min);
    const kind = card(id).querySelector(".kind").textContent;
    button.querySelector("small").textContent = kind + " · " + (full
      ? "Max " + max + " players"
      : online < min
        ? "Needs " + plural(min - online, "more player")
        : min + "–" + max + " players");
    const votes = players.flatMap((p, i) => (p.pick === id && p.online ? [i] : []));
    button.querySelector(".votes").innerHTML = votes.length
      ? votes.map(face).join("") + "<span>" + plural(votes.length, "vote") + "</span>"
      : "";
    if (!manages) button.setAttribute("aria-pressed", players[me].pick === id);
  }
}
