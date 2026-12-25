const $ = (id) => document.getElementById(id);
const home = $("home"),
  room = $("room"),
  status = $("status");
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
$("help").onclick = () => document.querySelector("dialog").showModal();
$("create").onclick = async () => {
  $("create").disabled = true;
  try {
    const result = await fetch("/party/create", { method: "POST" });
    if (!result.ok) throw Error();
    const data = await result.json();
    enter(data.code, data.token, "");
  } catch {
    status.textContent = "Could not create a room. Try again.";
  }
  $("create").disabled = false;
};
$("join").onsubmit = (e) => {
  e.preventDefault();
  enter(
    $("code").value.toUpperCase(),
    crypto.randomUUID(),
    $("name").value.trim(),
  );
};
function enter(id, token, name) {
  code = id;
  const join = () => {
    status.textContent = attempt ? "Reconnecting…" : "Connecting…";
    const ws = (socket = new WebSocket(
      location.origin.replace(/^http/, "ws") + "/party/" + code,
    ));
    ws.onopen = () => send({ type: "join", token, name });
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.ink) {
        append(data.ink);
        return;
      }
      if (!data.phase) {
        game.guesses = data.guesses;
        feed();
        return;
      }
      if (!game) {
        sessionStorage.setItem(
          "party-" + code,
          JSON.stringify({ token, name }),
        );
        history.replaceState(null, "", "?room=" + code);
      }
      attempt = 0;
      status.textContent = "";
      home.hidden = true;
      room.hidden = false;
      game = data;
      deadline = Date.now() + game.remaining;
      render();
    };
    ws.onclose = (e) => {
      if (e.code !== 4000 && attempt++ < 5) {
        setTimeout(join, 1000 * attempt);
        return;
      }
      sessionStorage.removeItem("party-" + code);
      history.replaceState(null, "", location.pathname);
      game = null;
      delete document.body.dataset.phase;
      document.body.classList.remove("shared");
      key = null;
      home.hidden = false;
      room.hidden = true;
      status.textContent =
        e.reason || "Room unavailable. Check the code and connection.";
    };
  };
  join();
}
const initial = new URLSearchParams(location.search).get("room");
if (/^[A-Z2-9]{5}$/.test(initial)) {
  $("code").value = initial;
  const saved = JSON.parse(sessionStorage.getItem("party-" + initial));
  if (saved) enter(initial, saved.token, saved.name);
  else {
    document.querySelector("article").hidden = true;
    $("name").focus();
  }
}
function send(m) {
  if (socket?.readyState === 1)
    socket.send(JSON.stringify({ turn: game?.turn, ...m }));
}
function tick() {
  if ($("clock"))
    $("clock").textContent =
      Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + "s";
  if ($("clock"))
    $("clock").classList.toggle("urgent", deadline - Date.now() <= 10000);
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
function scores(players) {
  return players
    .map(
      (p) =>
        '<div class="person row">' +
        escape(p.name) +
        (p.online ? "" : " (offline)") +
        "<b>" +
        p.score +
        "</b></div>",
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
function settings(active) {
  const { selected, packs, count, custom } = game.settings;
  const required = Math.max(active, 2) * game.rounds;
  if (custom.length) packs.Custom = custom.length;
  const panel = $("settings");
  panel.innerHTML =
    '<div class="row"><h3>Word packs</h3><b>' +
    count +
    ' prompts</b></div><div id="packs"></div><button class="quiet" id="add"></button><div class="row" id="rounds"><b>Rounds</b></div>';
  const option = (parent, label, on, action) => {
    const b = document.createElement("button");
    b.textContent = label;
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
  if (count < required) {
    $("start").disabled = true;
    $("start").nextElementSibling.textContent =
      "Select at least " + required + " prompts for this game.";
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
  const { players, phase, host, turn, me, word, winner, lines } = game;
  const artist = me === turn;
  const active = players.filter((p) => p.online).length;
  const reset = host
    ? '<button id="reset" class="quiet">Back to lobby</button>'
    : "";
  const body = document.body;
  const scene = phase + game.round + turn;
  if (body.dataset.scene !== scene) window.scrollTo(0, 0);
  body.dataset.scene = scene;
  body.dataset.phase = phase;
  body.classList.toggle("shared", host);
  room.className = host ? "" : "compact";
  if (phase === "lobby") {
    room.innerHTML =
      '<div class="' +
      (host ? "lobby" : "") +
      '">' +
      (host
        ? '<div class="panel"><h2>Scan to join</h2><div id="qr"></div>jumbify.com/partygames<strong>' +
          code +
          "</strong></div>"
        : "") +
      '<div class="panel"><small>Doodle Dash · ' +
      code +
      "</small><h2>" +
      active +
      " of 10 players</h2>" +
      scores(players) +
      (host
        ? '<div id="settings"></div><button id="start" ' +
          (active < 2 ? "disabled" : "") +
          ">Start game →</button><p>" +
          (active < 2
            ? "Join with at least two phones."
            : "Ready when everyone is in!") +
          "</p>"
        : "<p>You’re in, " +
          escape(players[me].name) +
          "! Waiting for the host to start.</p>") +
      "</div></div>";
    if (host) {
      settings(active);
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
      $("start").onclick = () => send({ type: "start" });
    }
  } else if (phase === "pick") {
    key = null;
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
        ? "Pick your prompt"
        : escape(players[turn].name) + " is choosing") +
      '<b id="clock"></b></h2><div id="options"></div><p>' +
      (artist
        ? "The first choice locks in when time runs out."
        : "Get ready to guess!") +
      "</p>" +
      scores(players) +
      reset +
      "</div>";
    game.choices?.forEach((word, index) => {
      const b = document.createElement("button");
      b.textContent = word;
      b.onclick = () => send({ type: "pick", index });
      $("options").append(b);
    });
    tick();
  } else if (phase === "final") {
    const ranked = [...players].sort((a, b) => b.score - a.score);
    const winners = ranked.filter((p) => p.score === ranked[0].score);
    room.innerHTML =
      '<div class="panel compact"><small>Final scores</small><h2>' +
      (winners.length > 1
        ? "It’s a tie!"
        : escape(winners[0].name) + " wins!") +
      "</h2>" +
      scores(ranked) +
      (host
        ? '<br><button id="reset">Play again →</button>'
        : "Waiting for the host…") +
      "</div>";
  } else {
    const drawing = phase === "draw";
    const title = drawing
      ? artist
        ? "Draw " + escape(word)
        : escape(players[turn].name) + " is drawing"
      : escape(word) +
        " · " +
        (winner ? escape(winner) + " got it!" : "Time’s up!");
    const next = phase + turn;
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
        '</small><h2 class="row">' +
        title +
        '<b id="clock"></b></h2><div id="hint"></div><div class="' +
        (host ? "stage" : "") +
        '"><div class="play"><canvas id="board" width="800" height="600"></canvas>' +
        (drawing && artist
          ? '<div id="tools"></div>'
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
    $("hint").textContent =
      drawing && !artist && game.hint
        ? "Hint  " + game.hint
        : !drawing && winner
          ? winner + " +100  ·  " + players[turn].name + " +50"
          : "";
    tick();
    feed();
    $("scores").innerHTML = host || !drawing ? scores(players) : "";
    const ctx = $("board").getContext("2d");
    ctx.clearRect(0, 0, 800, 600);
    lines.forEach((l) => paint(l));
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
function append(line) {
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
    size = 6,
    pointer,
    points = [],
    begin;
  const labels = ["Ink", "Red", "Orange", "Green", "Blue", "Purple", "Eraser"];
  function palette() {
    bar.replaceChildren();
    function button(text, label, action, selected, bg) {
      const b = document.createElement("button");
      b.textContent = text;
      b.setAttribute("aria-label", label);
      b.onclick = action;
      if (bg) b.style.background = bg;
      if (selected !== undefined) b.setAttribute("aria-pressed", selected);
      if (selected) b.className = "selected";
      bar.append(b);
    }
    colors.forEach((bg, i) =>
      button(
        i === 6 ? "Erase" : color === i ? "✓" : "",
        labels[i],
        () => {
          color = i;
          palette();
        },
        color === i,
        bg,
      ),
    );
    [6, 14, 30].forEach((n, i) =>
      button(
        ["Fine", "Bold", "Huge"][i],
        n + " px",
        () => {
          size = n;
          palette();
        },
        size === n,
      ),
    );
    for (const type of ["undo", "clear"])
      button(type, type, () => send({ type }));
  }
  palette();
  function flush() {
    if (points.length) {
      send({ type: "ink", color, size, points, begin });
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
    paint({ color, size, points: last ? [...last, ...point] : point });
    last = point;
    if (points.length === 2) setTimeout(flush, 35);
    if (points.length >= 100) flush();
  }
  canvas.onpointerdown = (e) => {
    if (pointer != null) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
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
