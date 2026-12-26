import { wordKey } from "./words.js";
export const games = {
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
      "Write two funny answers on your phone. One other player has each of your prompts. You get 90 seconds. Saved drafts count at the buzzer. With four or more players, each matchup has at least two voters.",
      "Answers go head to head anonymously. Everyone except the two writers votes for the funniest. Earn one point per vote or half the available votes rounded up if your opponent misses the deadline. Highest score after two rounds wins.",
    ],
  },
  meld: {
    name: "Mind Meld",
    rules: [
      "Everyone answers the same prompt in 30 seconds. Anything typed counts at the buzzer. Try to write exactly what your friends will write.",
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
// Ranked scores, with ties sharing a place.
export function standings(players, escape, me = -1) {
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
          `<div class="${rank === 1 && score ? "lead" : ""} ${i === me ? "me" : ""}"><i>${rank}</i><span>${escape(name)}</span><b>${score}</b></div>`,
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
export function roster(players, done, escape) {
  return (
    '<div class="roster">' +
    players
      .map(
        (p, i) =>
          `<span class="${done[i] ? "done" : ""}">${done[i] ? "✓ " : ""}${escape(p.name)}${p.online ? "" : " (offline)"}</span>`,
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
  const report = phase === "report";
  const end = report && round === rounds;
  const progress = total && !report ? ready + " / " + total + " locked in" : "";
  // A teammate submitting should never dismiss a keyboard or steal focus.
  if (
    (host || !locked) &&
    room.querySelector('[data-turn="' + turn + '"]') &&
    (phase === "write" || phase === "vote")
  ) {
    room.querySelector(".progress").textContent = progress;
    const names = room.querySelector(".roster");
    if (names && g.done) names.outerHTML = roster(players, g.done, escape);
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
  if (g.done) content = roster(players, g.done, escape);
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
  if (g.rows) content += rows(g.rows, g.highlight);
  const heading =
    winners.length === 1
      ? escape(winners[0].name) + " wins!"
      : "Tie for first!";
  const outcome = g.outcome
    ? `<div class="award"><b class="outcome">🏆 ${escape(g.outcome)}</b><strong>${escape(g.award || "")}</strong></div>`
    : "";
  const lastRound = mode !== "punch";
  const result = `${outcome}<p class="note">${escape(g.note || "")}</p>${content}`;
  const table = scores
    ? `<div class="side"><h3>${end ? "Final scores" : "Standings"}</h3>${standings(players, escape, host ? -1 : g.me)}</div>`
    : "";
  const button = !host || !report
    ? ""
    : end
      ? '<button id="again">Play again</button>'
      : '<button id="next">Next round</button>';
  room.innerHTML = `<div class="panel round" data-turn="${turn}">
 <div class="row"><small>${games[mode].name} · Round ${round} of ${rounds}</small>${report ? button : '<span id="clock"></span>'}</div>
 <h2>${end ? heading : escape(g.prompt)}</h2>
 ${scores && !host ? place(players, g.me, end) : ""}
 <div class="${table && (g.rows || outcome) ? "split" : ""}">
  ${end ? table : ""}
  <div class="result">${end && lastRound ? `<h3>Last round · ${escape(g.prompt)}</h3>` : ""}${end && !lastRound ? "" : result}</div>
  ${end ? "" : table}
 </div>
 ${!host && locked && phase === "write" ? "<p>Answer saved. Watch the TV!</p>" : ""}
 <p class="progress">${progress}</p>
 ${!host && report ? "<p>Waiting for the host…</p>" : ""}
 ${host && !end ? '<button id="reset" class="quiet">Back to lobby</button>' : ""}
 </div>`;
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
  if (next) next.onclick = () => send({ type: "next" });
  const reset = room.querySelector("#reset,#again");
  if (reset)
    reset.onclick = () => {
      if (end || confirm("End this game and reset scores?"))
        send({ type: "reset" });
    };
}
