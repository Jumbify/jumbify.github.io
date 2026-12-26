const scales = [
  "Harmless|Dangerous",
  "Bargain|Rip-off",
  "Overrated|Underrated",
  "Quiet|Loud",
  "Easy to learn|Hard to learn",
  "Everyday|Once in a lifetime",
  "Terrible gift|Perfect gift",
  "Totally normal|Very weird",
  "Tiny|Huge",
  "Messy|Neat",
  "Bad roommate|Great roommate",
  "Freezing|Scorching",
  "Useless|Essential",
  "Boring|Thrilling",
  "Fragile|Indestructible",
  "Awful smell|Amazing smell",
  "Bad first date|Great first date",
  "Predictable|Surprising",
  "Slow|Fast",
  "Relaxing|Stressful",
  "Forgettable|Iconic",
  "Easy to carry|Hard to carry",
  "Flimsy|Sturdy",
  "Bad pet|Great pet",
  "Cheap|Expensive",
  "Mild|Spicy",
  "Casual|Fancy",
  "Easy to hide|Hard to hide",
  "Ugly|Beautiful",
  "Creepy|Cute",
  "Embarrassing|Impressive",
  "Soft|Crunchy",
  "Selfish|Generous",
  "Easy to draw|Hard to draw",
  "Old-fashioned|Futuristic",
  "Dry|Wet",
  "Bad excuse|Good excuse",
  "Sleepy|Energetic",
  "Simple|Complicated",
  "Bad superpower|Great superpower",
  "Unlucky|Lucky",
  "Plain|Flashy",
  "Easy to break|Hard to break",
  "Rude|Polite",
  "Silly|Serious",
  "Worst pizza topping|Best pizza topping",
  "Obvious|Mysterious",
  "Dull|Sharp",
];

export function start(s) {
  if (s.round === 1) s.rounds = s.players.length;
  if (s.used.length === scales.length)
    s.used = s.used.slice(scales.length - s.round + 1);
  const pool = scales.filter((pair) => !s.used.includes(pair));
  const pair = pool[Math.floor(Math.random() * pool.length)];
  s.used.push(pair);
  s.pin = {
    ends: pair.split("|"),
    target: Math.floor(Math.random() * 101),
    guide: s.round - 1,
    guesses: {},
    points: s.players.map(() => 0),
  };
  s.phase = "write";
  s.until = Date.now() + 45000;
}

export function advance(s) {
  const { guesses, guide, target, points } = s.pin;
  if (s.phase === "vote") {
    for (const [seat, guess] of Object.entries(guesses)) {
      const distance = Math.abs(guess - target);
      points[seat] =
        distance <= 5 ? 3 : distance <= 10 ? 2 : distance <= 20 ? 1 : 0;
    }
    // Use the whole group as the denominator so missing guesses cannot help.
    points[guide] = Math.round(
      points.reduce((a, b) => a + b, 0) / (points.length - 1),
    );
    s.players.forEach((p, i) => (p.score += points[i]));
  } else s.pin.skipped = true;
  s.phase = "report";
  s.until = null;
}

export function submit(s, me, value) {
  const { guide, guesses } = s.pin;
  if (s.phase === "write") {
    if (me !== guide || value !== "ready") return false;
    s.phase = "vote";
    s.until = Date.now() + 25000;
  } else {
    if (
      me === guide ||
      me in guesses ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 100
    )
      return false;
    guesses[me] = value;
    if (Object.keys(guesses).length === s.players.length - 1) advance(s);
  }
  return true;
}

export function view(s, me) {
  const { guide, ends, target, guesses, points, skipped } = s.pin;
  const name = s.players[guide].name;
  const common = { ends, guide };
  if (s.phase === "report")
    return {
      ...common,
      target,
      marks: Object.values(guesses),
      prompt: skipped ? "Clue timed out" : name + "’s reveal",
      note: skipped ? "Round skipped. No points awarded." : "",
      rows: skipped
        ? []
        : s.players.map((p, i) => [
            p.name,
            (i === guide
              ? "Guide"
              : i in guesses
                ? guesses[i] + "%"
                : "Missed") +
              " · +" +
              points[i],
          ]),
    };
  if (me === guide) common.target = target;
  if (s.phase === "write")
    return {
      ...common,
      locked: me !== guide,
      prompt:
        me === guide ? "Give a clue out loud" : name + " is giving a clue",
      note:
        me === guide
          ? "Describe something at your target. No numbers or directions!"
          : "Listen for the clue, then guess on your phone.",
    };
  return {
    ...common,
    locked: me === guide || me in guesses,
    guess: guesses[me],
    ready: Object.keys(guesses).length,
    total: s.players.length - 1,
    prompt:
      me === guide ? "Keep the target secret" : "Where does the clue land?",
  };
}
