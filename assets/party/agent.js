export const agentGame = {
  name: "Double Agent",
  rules: [
    "Check your private role. The Handler and the hidden Agent know the word. Analysts try to guess it. The Agent asks misleading questions while trying to blend in.",
    "Ask questions out loud. The Handler taps Yes, No or Maybe on their phone. You have 90 seconds. The sixth answer exposes the first letter. After 12 answers you have at most 15 seconds for final guesses. The Handler taps Solved when someone says the word.",
    "Everyone gets 30 seconds to vote for the Agent. You can’t pick yourself or the Handler. The Agent is caught only with the most votes outright.",
    "Solving earns everyone except the Agent two points. Otherwise the Agent earns two. Each correct accusation earns one point. The Agent gets one bonus point for escaping. Highest total after three rounds wins.",
  ],
};

export function renderBrief(g, escape, open) {
  const handler = g.role === "Handler";
  const last = g.answers.at(-1);
  const mission =
    g.role === "Agent"
      ? "Steer the questions away from the word. Stay undercover."
      : "Work out the word and watch for misleading questions.";
  const card = g.host
    ? ""
    : handler
      ? `<div class="dossier">Handler · ${escape(g.secret)}</div>`
      : `<details class="dossier" ${open ? "open" : ""}><summary>Private role · tap to peek</summary>
      <strong>${g.role}${g.secret ? " · " + escape(g.secret) : ""}</strong><p>${mission}</p></details>`;
  const controls = handler
    ? `<div class="replies">
    ${g.answers.length === 12 ? "" : ["Yes", "No", "Maybe"].map((v) => `<button data-reply="${v}">${v}</button>`).join("")}
    <button data-reply="solved">Solved!</button></div>`
    : "";
  return `${card}${controls}<div class="wire">
    <strong aria-live="polite">${last ? "Latest · " + last : "Ask the first question"}</strong>
    <div>${g.answers.length} / 12 answers · ${g.hint ? "Starts with " + escape(g.hint) : "First letter after 6"}</div>
    <div class="tape">${g.answers.map((v) => `<span data-reply="${v}">${v}</span>`).join("")}</div>
  </div>`;
}
