import { enhanceLikely, likelyAward } from "./likely.js";
import { enhancePunch } from "./punch.js";
import { enhanceMeld, playMeld } from "./meld.js";
import { enhanceBluff } from "./bluff.js";
import { bindGuess, pinGuess, pinPoles, pinReveal, pinTimers, pinYou, playReveal } from "./pinpoint.js";
import { agentGame, enhanceAgent, playAgent, renderBrief } from "./agent.js";
import { wordKey } from "./words.js";
import { gains, seat, since } from "./motion.js";
export const games = {
  agent: agentGame,
  pinpoint: {
    name: "Pinpoint",
    rules: [
      "Take turns as the guide. Only the guide sees the target, a spot between two opposites. Say an example that belongs there, with no numbers or directions, then tap Clue given. If time runs out, the round is skipped.",
      "High on Harmless to Dangerous? Try “gas station sushi.” Everyone else locks in a guess on their phone.",
      "Land within 5, 10 or 20 of the target for 3, 2 or 1 points. The guide earns the group’s average, rounded, and a missed guess counts as zero unless that player is offline. Highest total wins.",
    ],
  },
  likely: {
    name: "Most Likely",
    rules: [
      "The host picks a pack or writes up to 12 prompts. Couples works best with multiple couples. Each turn, choose the person who best fits the question. You can pick yourself.",
      "Everyone who picks the most popular person earns a point. Tied favorites count if each gets at least two votes. Top picks win a playful award. Votes and totals stay private. Scores appear at the end.",
    ],
  },
  punch: {
    name: "Punchline",
    rules: [
      "Write two funny answers on your phone. One other player has each of your prompts. Saved drafts count at the buzzer. With four or more players, each matchup has at least two voters.",
      "Answers go head to head anonymously. Everyone except the two writers votes for the funniest. Earn one point per vote or half the available votes rounded up if your opponent misses the deadline. Highest score after two rounds wins.",
    ],
  },
  meld: {
    name: "Mind Meld",
    rules: [
      "Everyone answers the same prompt. Anything typed counts at the buzzer. Try to write exactly what your friends will write.",
      "Score a point for every other person who matches you. Everyone gets a bonus point if the whole room matches. We ignore case, accents, spaces, articles and punctuation, and match common plurals. Highest score after six rounds wins.",
    ],
  },
  bluff: {
    name: "Bluff Bowl",
    rules: [
      "Write a convincing wrong answer to a trivia question. Anything typed counts at the buzzer. Then find the truth among the bluffs. You can’t pick your own bluff.",
      "Score two points for choosing the truth or writing it yourself, plus one for each person your bluff fools. Matching bluffs share credit. Highest score after five rounds wins.",
    ],
  },
};
// Ranked scores, with ties sharing a place, plus what each player just won.
export function standings(players, escape, me = -1, won = gains(players)) {
  const rows = players
    .map((p, i) => ({
      ...p,
      i,
      rank: 1 + players.filter((o) => o.score > p.score).length,
    }))
    .sort((a, b) => a.rank - b.rank);
  return (
    '<div class="standings">' +
    rows
      .map(
        ({ name, score, i, rank }) =>
          `<div class="${rank === 1 && score ? "lead" : ""} ${i === me ? "me" : ""}" style="${seat(i)}"><i>${rank}</i><span>${escape(name)}</span>${won[i] ? `<em class="gain">+${won[i]}</em>` : ""}<b>${score}</b></div>`,
      )
      .join("") +
    "</div>"
  );
}
export function place(players, me, final) {
  const { score } = players[me];
  const rank = 1 + players.filter((p) => p.score > score).length;
  const suffix =
    rank % 10 < 4 && (rank < 11 || rank > 13)
      ? ["th", "st", "nd", "rd"][rank % 10]
      : "th";
  return `<p class="place">You ${final ? "finished" : "are"} <b>${rank}${suffix}</b> with <b>${score}</b> ${score === 1 ? "point" : "points"}</p>`;
}
// Names on the TV, ticked off as each phone locks in.
export function roster(players, done, escape, guide) {
  return (
    '<div class="roster">' +
    players
      .map(
        (p, i) => i === guide ? "" :
          `<span class="${done[i] ? "done" : ""}" style="${seat(i)}${done[i] ? ";" + since("locked" + i) : ""}">${done[i] ? '<i class="tick">✓</i> ' : ""}${escape(p.name)}${p.online ? "" : " (offline)"}</span>`,
      )
      .join("") +
    "</div>"
  );
}
export function showRules(mode) {
  const dialog = document.getElementById("roundHelp");
  dialog.querySelector("h2").textContent = games[mode].name;
  dialog.querySelector("div").replaceChildren(
    ...games[mode].rules.map((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      return p;
    }),
  );
  dialog.showModal();
}
const questionThemes = {
  Family: "Playful what-ifs for all ages",
  Friends: "Odd habits and wild adventures",
  Savage: "Bold dares and playful roasts",
  Couples: "Date nights and partner quirks",
  "After Dark": "Flirting and late-night escapades",
  Custom: "Write up to 12 questions",
};

export function choosePack(g, send) {
  const panel = document.getElementById("settings");
  panel.innerHTML = '<h3>Question pack</h3><div class="packlist"></div>';
  for (const pack of g.packs) {
    const button = document.createElement("button");
    const name = document.createElement("span");
    name.textContent = pack;
    const detail = document.createElement("span");
    detail.className = "pack-description";
    detail.textContent = questionThemes[pack] || "";
    button.append(name, detail);
    button.setAttribute("aria-pressed", pack === g.pack);
    button.onclick = () => {
      if (pack !== "Custom") return send({ type: "settings", pack });
      const dialog = document.getElementById("prompts");
      const field = dialog.querySelector("textarea");
      field.value = g.custom.join("\n");
      field.oninput = () => field.setCustomValidity("");
      dialog.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        const words = field.value
          .split("\n")
          .map((t) => t.trim())
          .filter(Boolean);
        if (
          !words.length ||
          words.length > 12 ||
          words.some((t) => t.length > 100)
        ) {
          field.setCustomValidity("Use 1–12 lines, up to 100 characters each.");
          field.reportValidity();
          return;
        }
        send({ type: "settings", pack, words });
        dialog.close();
      };
      dialog.showModal();
    };
    panel.querySelector(".packlist").append(button);
  }
}
function pinScale(g, escape) {
  const guessing = g.phase === "vote" && !g.host && !g.locked;
  const value = g.target ?? g.guess;
  const label = g.target != null ? "Target" : "Your guess";
  const controls = guessing
    ? '<input id="dial" type="range" aria-label="Your guess" min="0" max="100" value="50">'
    : value != null ? '<i></i>' : "";
  return `<div class="pin-scale" style="--pos:${value ?? 50}%">
    ${guessing ? pinGuess() : ""}
    ${pinPoles(g.ends, escape)}
    <div class="rail">${controls}${guessing || value == null ? "" : `<output class="pin-flag">${label} <b>${value}</b></output>`}</div>
    ${guessing ? '<button id="lockPin">Lock in</button>' : g.phase === "write" && g.me === g.guide ? '<button id="clueReady">Clue given</button>' : ""}
  </div>`;
}

export function renderRound(room, g, send, escape) {
  const {
    players,
    phase,
    mode,
    round,
    rounds,
    host,
    locked,
    ready,
    total,
    turn,
  } = g;
  const managesRoom = host || g.owner;
  const report = phase === "report";
  const end = report && round === rounds;
  const reveal = report && mode === "pinpoint" && g.guesses && !g.skipped;
  if (reveal && room.querySelector(`.pin-stage[data-turn="${turn}"]`)) return;
  // The TV ticks off names instead.
  const progress = total && !report && !g.done ? ready + " / " + total + " locked in" : "";
  // A teammate submitting should never dismiss a keyboard or steal focus.
  if (
    (host || !locked) &&
    room.querySelector('[data-turn="' + turn + '"]') &&
    (phase === "write" || phase === "vote")
  ) {
    room.querySelector(".progress").textContent = progress;
    const names = room.querySelector(".roster");
    if (names && g.done) names.outerHTML = roster(players, g.done, escape, mode === "pinpoint" ? g.guide : undefined);
    return;
  }
  const best = Math.max(...players.map((p) => p.score));
  const winners = players.filter((p) => p.score === best);
  const scores = report && (mode !== "likely" || end);
  const rows = (items, highlight = []) =>
    '<div class="answers">' +
    items
      .map(
        ([key, value], i) =>
          (highlight.includes(i) ? '<div class="winning"><b>' : "<div><b>") +
          escape(key) +
          "</b><span>" +
          escape(value) +
          "</span></div>",
      )
      .join("") +
    "</div>";
  let content = "";
  if (g.done) content = roster(players, g.done, escape, mode === "pinpoint" ? g.guide : undefined);
  else if (g.choices) {
    const canVote = !host && !locked;
    content =
      '<div class="picks">' +
      g.choices
        .map((choice, i) => {
          const label =
            "<b>" + String.fromCharCode(65 + i) + "</b>" + escape(choice);
          return canVote
            ? '<button data-index="' +
                i +
                '" ' +
                (g.disabled?.includes(i) ? "disabled" : "") +
                ">" +
                label +
                "</button>"
            : "<div>" + label + "</div>";
        })
        .join("") +
      "</div>";
  }
  if (g.fields && !host && !locked) {
    content =
      '<form data-turn="' +
      turn +
      '">' +
      g.fields
        .map(
          (prompt) =>
            "<label>" +
            escape(prompt) +
            '<input maxlength="100" autocomplete="off" required></label>',
        )
        .join("") +
      "<button>Lock in</button></form>";
  }
  if (mode === "agent" && phase === "write")
    content = renderBrief(g, escape, room.querySelector(".dossier[open]"));
  if (reveal) content = pinReveal(g, escape);
  else {
    if (mode === "pinpoint") content = pinScale(g, escape) + content;
    if (g.rows) content += rows(g.rows, g.highlight);
  }
  if (mode === "likely") content = enhanceLikely(g, content, escape);
  if (mode === "punch") content = enhancePunch(g, content, escape);
  if (mode === "meld") content = enhanceMeld(g, content, escape);
  if (mode === "agent") content = enhanceAgent(g, content, escape);
  if (mode === "bluff") content = enhanceBluff(g, content, escape);
  const heading =
    winners.length === 1
      ? escape(winners[0].name) + " wins!"
      : "Tie for first!";
  const outcome = g.outcome ? likelyAward(g, escape) : "";
  const lastRound = mode !== "punch";
  const pin = mode === "pinpoint";
  const title = end ? heading : pin && g.guess != null ? "You’re locked in" : escape(g.prompt);
  const pinNote = !pin || phase !== "vote" ? "" : g.host
    ? "Lock in a guess on your phone."
    : g.guess != null ? "Waiting for the other guesses…" : "";
  const nextGuide = g.autoNext ? players[round % players.length] : null;
  const matchup = mode === "punch" && g.matchup
    ? `Matchup ${g.matchup} of ${g.matchups} · ${g.pick == null ? "" : "You chose " + "AB"[g.pick] + ". "}`
    : "";
  const result = `${outcome}<p class="note">${matchup}${escape(g.note || pinNote)}</p>${content}`;
  const table = scores
    ? `<div class="side"><h3>${end ? "Final scores" : "Standings"}</h3>${standings(players, escape, host ? -1 : g.me, mode === "pinpoint" ? g.points : mode === "likely" ? [] : undefined)}</div>`
    : "";
  const button = !managesRoom || !report
    ? ""
    : end
      ? '<button id="again">Play again</button>'
      : '<button id="next">Next round</button>';
  const resultControl = g.autoNext
    ? `<span class="pin-next">${nextGuide === players[g.me] ? "You give the next clue" : "Up next · " + escape(nextGuide.name)} <span id="clock" role="timer"></span></span>`
    : button;
  const timer = mode === "pinpoint" ? pinTimers(phase) : '<span id="clock"></span>';
  const reply = mode === "agent" && phase === "write" &&
    document.activeElement?.closest(".replies button")?.dataset.reply;
  room.innerHTML = `<div class="panel round" data-turn="${turn}">
 <div class="row"><small>${games[mode].name} · Round ${round} of ${rounds}</small>${report ? resultControl : timer}</div>
 <h2 class="${end ? "winner" : ""}">${end && pin ? `<i class="pin-target" style="${winners.length === 1 ? seat(players.indexOf(winners[0])) : ""}" aria-hidden="true"></i>` : ""}${title}</h2>
 ${reveal && !host ? pinYou(g) : ""}
 ${scores && !host ? place(players, g.me, end) : ""}
 <div class="${table && (g.rows || outcome) ? "split" : ""}">
  ${end && !reveal ? table : ""}
  <div class="result">${end && lastRound ? `<h3>Last round · ${escape(g.prompt)}</h3>` : ""}${end && !lastRound ? "" : result}</div>
  ${end && !reveal ? "" : table}
  ${reveal && host ? '<div class="pin-suspense" aria-hidden="true">Who’s closest?</div>' : ""}
 </div>
 ${mode !== "agent" && mode !== "pinpoint" && !host && locked && phase === "write" ? "<p>Answer saved. Waiting for the others…</p>" : ""}
 <p class="progress">${progress}</p>
 ${!managesRoom && report && !g.autoNext ? "<p>Waiting for the host…</p>" : ""}
 ${managesRoom && !end ? '<button id="reset" class="quiet">Back to lobby</button>' : ""}
 </div>`;
  if (reveal) playReveal(room, g);
  if (mode === "agent") playAgent(room, g);
  if (mode === "meld") playMeld(room, g);
  if (reply)
    room.querySelector(`button[data-reply="${reply}"]`)?.focus({ preventScroll: true });
  for (const b of room.querySelectorAll("button[data-reply]"))
    b.onclick = () => {
      send({ type: "submit", value: b.dataset.reply, turn });
    };
  const readyButton = room.querySelector("#clueReady");
  if (readyButton) readyButton.onclick = () => send({ type: "submit", value: "ready" });
  if (room.querySelector("#dial")) bindGuess(room, send);
  const form = room.querySelector("form");
  if (form && mode === "punch") {
    const inputs = [...form.querySelectorAll("input")];
    inputs.forEach((input, i) => (input.value = g.draft?.[i] ?? ""));
    let pending;
    const save = () => {
      clearTimeout(pending);
      if (form.isConnected)
        send({
          type: "draft",
          value: inputs.map((input) => input.value),
          turn,
        });
    };
    form.oninput = () => {
      clearTimeout(pending);
      pending = setTimeout(save, 350);
    };
    form.onchange = save;
  }
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault();
      const inputs = [...form.querySelectorAll("input")];
      for (const input of inputs) {
        if (!input.value.trim() || (mode === "meld" && !wordKey(input.value))) {
          input.setCustomValidity("Enter an answer.");
          input.oninput = () => input.setCustomValidity("");
          input.reportValidity();
          return;
        }
      }
      send({ type: "submit", value: inputs.map((i) => i.value.trim()) });
    };
  for (const b of room.querySelectorAll("[data-index]"))
    b.onclick = () => send({ type: "submit", value: Number(b.dataset.index) });
  const next = room.querySelector("#next");
  if (next && mode === "agent" && players.filter(p => p.online).length < g.min) {
    next.disabled = true;
    next.textContent = "Waiting for 4 players";
  }
  if (next) next.onclick = () => send({ type: "next" });
  const reset = room.querySelector("#reset,#again");
  if (reset)
    reset.onclick = () => {
      if (end || confirm("End this game and reset scores?"))
        send({ type: "reset" });
    };
}
