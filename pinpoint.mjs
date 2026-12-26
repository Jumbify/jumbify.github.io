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

export const packs = {
  Classic: scales,
  Family: [
    "Best chore|Worst chore",
    "Boring toy|Amazing toy",
    "Tiny snack|Huge feast",
    "Easy to share|Hard to share",
    "Quiet animal|Noisy animal",
    "Easy to pack|Hard to pack",
    "Bad lunchbox food|Great lunchbox food",
    "Easy to clean|Hard to clean",
    "Indoor fun|Outdoor fun",
    "Good for a rainy day|Good for a sunny day",
    "Early bird|Night owl",
    "Realistic|Magical",
    "Baby animal|Grown-up animal",
    "Easy to build|Hard to build",
    "Bad school trip|Great school trip",
    "No mess|Total mess",
    "Bad hiding place|Great hiding place",
    "Easy to spell|Hard to spell",
    "Calm bedtime story|Wild adventure",
    "Dull costume|Amazing costume",
    "Slow ride|Fast ride",
    "Noisy nap spot|Peaceful nap spot",
    "Bad pancake topping|Great pancake topping",
    "Easy to balance|Hard to balance",
  ],
  Friends: [
    "Solo activity|Group activity",
    "Group chat killer|Group chat gold",
    "On time|Always late",
    "Bad road trip song|Great road trip song",
    "Awkward silence|Instant conversation",
    "Low effort|Trying too hard",
    "Leave early|Stay all night",
    "Terrible advice|Great advice",
    "Shareable|Keep it private",
    "Bad karaoke pick|Crowd favorite",
    "Forgettable night|Legendary night",
    "Easy to forgive|Deal breaker",
    "Cheap hangout|Big splurge",
    "Awful prank|Perfect prank",
    "Quiet weekend|Packed weekend",
    "Needs no planning|Needs a spreadsheet",
    "Bad party theme|Great party theme",
    "Easy favor|Huge favor",
    "Polite laugh|Can’t stop laughing",
    "Safe bet|Wild gamble",
    "Pass the aux|Take the aux away",
    "Easy to borrow|Hard to lend",
    "Instant reply|Left on read",
    "Small talk|Deep talk",
  ],
  Couples: [
    "Sweet|Cheesy",
    "First date|Tenth anniversary",
    "Stay in|Go out",
    "Awkward compliment|Perfect compliment",
    "Little gesture|Grand gesture",
    "Plan together|Surprise me",
    "Green flag|Red flag",
    "Easy compromise|Long discussion",
    "Private moment|Public display",
    "Bad date outfit|Great date outfit",
    "Easy to split|Hard to split",
    "Practical gift|Romantic gift",
    "Annoying habit|Adorable habit",
    "Bad pet name|Cute pet name",
    "Separate hobbies|Shared hobby",
    "Casual text|Love letter",
    "Forgotten by lunch|Remembered forever",
    "Low pressure|High pressure",
    "Lazy Sunday|Big adventure",
    "Bad wedding song|Great wedding song",
    "Cute photo|Frame it forever",
    "Dinner disaster|Perfect dinner",
    "Easy to admit|Hard to admit",
    "Awful apology|Great apology",
  ],
  "After Dark": [
    "Innocent|Scandalous",
    "Smooth exit|Walk of shame",
    "Sober decision|Midnight mistake",
    "Friendly|Flirty",
    "Dive bar|Rooftop lounge",
    "Text back|Block immediately",
    "Bad pickup line|Irresistible opener",
    "Safe for work|HR meeting",
    "Secret crush|Obvious crush",
    "Mild gossip|Friendship grenade",
    "Bad midnight snack|Perfect midnight snack",
    "Cheap thrill|Expensive mistake",
    "Keep it quiet|Tell the group chat",
    "Early night|Sunrise homecoming",
    "Chill party|Neighbors complain",
    "Subtle hint|Bold move",
    "Background music|Dance floor anthem",
    "Small regret|Change your name",
    "Easy dare|Absolutely not",
    "Close the tab|One more round",
    "Harmless DM|Screenshot material",
    "Quiet confession|Public spectacle",
    "Ready for bed|Second wind",
    "Classy toast|Mic confiscated",
  ],
};

export function settings(s, m) {
  if (
    typeof m.pack !== "string" ||
    !Object.hasOwn(packs, m.pack) ||
    ![1, 2].includes(m.cycles)
  )
    return false;
  if (s.pinPack !== m.pack) s.used = [];
  s.pinPack = m.pack;
  s.cycles = m.cycles;
  return true;
}

export function start(s) {
  if (s.round === 1) s.rounds = s.players.length * (s.cycles ?? 1);
  const bank = packs[s.pinPack ?? "Classic"];
  if (s.used.length >= bank.length)
    s.used = s.used.slice(s.used.length - s.round + 1);
  const pool = bank.filter((pair) => !s.used.includes(pair));
  const pair = pool[Math.floor(Math.random() * pool.length)];
  s.used.push(pair);
  s.pin = {
    ends: pair.split("|"),
    target: Math.floor(Math.random() * 101),
    guide: (s.round - 1) % s.players.length,
    guesses: {},
    points: s.players.map(() => 0),
  };
  s.phase = "write";
  s.until = Date.now() + 120000;
}

export function advance(s) {
  if (s.phase === "report") {
    if (s.round < s.rounds) {
      s.round++;
      start(s);
    }
    return;
  }
  const { guesses, guide, target, points } = s.pin;
  if (s.phase === "vote") {
    for (const [seat, guess] of Object.entries(guesses)) {
      const distance = Math.abs(guess - target);
      points[seat] =
        distance <= 5 ? 3 : distance <= 10 ? 2 : distance <= 20 ? 1 : 0;
    }
    // Keep locked guesses, even if the player disconnected after submitting.
    const eligible = s.players.filter(
      (p, i) => i !== guide && (i in guesses || !(p.away || p.checkAt)),
    ).length;
    points[guide] = Math.round(
      points.reduce((a, b) => a + b, 0) / Math.max(1, eligible),
    );
    s.pin.revealedAt = Date.now();
    s.players.forEach((p, i) => (p.score += points[i]));
  } else s.pin.skipped = true;
  s.phase = "report";
  // Allow the staged reveal to finish before moving on. Skips have no animation.
  s.until = s.round === s.rounds ? null : Date.now() + (s.pin.skipped ? 4000 : 9000);
}

export function submit(s, me, value) {
  const { guide, guesses } = s.pin;
  if (s.phase === "write") {
    if (me !== guide || value !== "ready") return false;
    s.phase = "vote";
    s.until = Date.now() + 45000;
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
      autoNext: s.until != null,
      marks: Object.values(guesses),
      guesses,
      points,
      skipped,
      elapsed: Date.now() - (s.pin.revealedAt ?? 0),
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
        me === guide
          ? `If “${ends[0]}” is 0 and “${ends[1]}” is 100, what gets a score of ${target}?`
          : name + " is giving a clue",
      note:
        me === guide
          ? "Say your example out loud without numbers or directions. Then tap Clue given."
          : "Listen for the clue. Your 45 seconds start when the guide taps Clue given.",
    };
  return {
    ...common,
    locked: me === guide || me in guesses,
    guess: guesses[me],
    ready: Object.keys(guesses).length,
    total: s.players.filter((p, i) => i !== guide && (!p.away || i in guesses))
      .length,
    prompt:
      me === guide ? "Keep the target secret" : "Where does the clue land?",
  };
}
