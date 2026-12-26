// Punchline's writing cards, face-off and vote reveal. Everything here comes
// from the view this screen already has, so nothing private can leak early.
let staged;

export function enhancePunch(g, content, escape) {
  if (g.mode !== "punch") return content;
  // Rooms re-render when a vote lands or a phone reconnects. Only animate a
  // matchup the first time it appears.
  const scene = [g.round, g.turn, g.phase, g.prompt].join("|");
  const fresh = scene === staged ? "" : " fresh";
  staged = scene;

  if (g.phase === "write" && g.fields && !g.host && !g.locked) {
    let n = 0;
    return content
      .replace(/<label>/g, () =>
        `<label><small>Punchline ${++n} of ${g.fields.length}</small>`)
      .replace("<button>",
        '<p class="punch-hint">Drafts save as you type and count at the buzzer.</p><button>');
  }
  if (g.phase === "vote" && g.choices)
    return `<div class="punch-stage${fresh}${size(g.choices)}">${content}<i class="punch-vs" aria-hidden="true">VS</i></div>`;
  if (g.phase === "revealPair" && g.rows?.every((row) => row[2])) return reveal(g, escape, fresh);
  return content;
}

// Short jokes can fill the TV. fit() still shrinks anything that overflows.
const size = (answers) =>
  answers.every((text) => text.length <= 45) ? " punch-short" : "";

function reveal({ rows, highlight = [], unopposed, me, players }, escape, fresh) {
  const cards = rows.map(([, text, { author, points }]) => ({
    name: players[author].name, text, points, mine: author === me,
  }));
  const total = cards[0].points + cards[1].points;
  // An unopposed answer scores without a vote, so it must not claim any.
  return `<div class="punch-stage punch-reveal${fresh}${size(cards.map((c) => c.text))}">` +
    cards.map(({ name, text, points, mine }, i) => {
      const won = highlight.includes(i);
      const tag = !won ? "" : unopposed ? "Unopposed"
        : points === total && total > 1 ? "Clean sweep!" : "Winner";
      return `<div class="punch-card${won ? " won" : ""}">
        <div class="punch-top"><b class="punch-letter">${"AB"[i]}</b>${tag ? `<b class="punch-tag">${tag}</b>` : ""}</div>
        <div class="punch-text">${escape(text)}</div>
        <div class="punch-by"><span>${escape(name)}${mine ? " (you)" : ""}</span><b>+${points}</b></div>
        ${unopposed ? "" : `<div class="punch-votes"><i aria-hidden="true"><u style="width:${total ? Math.round((points / total) * 100) : 0}%"></u></i>${points} ${points === 1 ? "vote" : "votes"}</div>`}
      </div>`;
    }).join("") + "</div>";
}
