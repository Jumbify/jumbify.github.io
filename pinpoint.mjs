import { duration } from "./pace.mjs";
const scales = [
  "Harmless|Dangerous",
  "Bargain|Rip-off",
  "Overrated|Underrated",
  "Quiet|Loud",
  "Easy to learn|Hard to learn",
  "Happens daily|Almost never happens",
  "Terrible gift|Perfect gift",
  "Totally normal|Very weird",
  "Tiny|Huge",
  "Messy|Neat",
  "Bad roommate|Great roommate",
  "Freezing|Scorching",
  "Useless|Extremely useful",
  "Boring|Thrilling",
  "Fragile|Indestructible",
  "Awful smell|Amazing smell",
  "Bad first date|Great first date",
  "Predictable|Surprising",
  "Slow|Fast",
  "Relaxing|Stressful",
  "Forgettable|Unforgettable",
  "Easy to carry|Hard to carry",
  "Flimsy|Sturdy",
  "Bad pet|Great pet",
  "Cheap|Expensive",
  "Mild|Spicy",
  "Casual|Fancy",
  "Easy to hide|Hard to hide",
  "Ugly|Beautiful",
  "Not scary at all|Terrifying",
  "Not embarrassing|Mortifying",
  "Soft|Hard",
  "Selfish|Selfless",
  "Easy to draw|Hard to draw",
  "Old-fashioned|Futuristic",
  "Dry|Wet",
  "Bad excuse|Good excuse",
  "Low energy|High energy",
  "Simple|Complicated",
  "Bad superpower|Great superpower",
  "Unlucky|Lucky",
  "Plain|Flashy",
  "Easy to fix|Hard to fix",
  "Rude|Polite",
  "Silly|Serious",
  "Worst pizza topping|Best pizza topping",
  "Obvious|Impossible to guess",
  "Terrible thing to hear from a pilot|Great thing to hear from a pilot",
  "Worst place for a first kiss|Best place for a first kiss",
  "Terrible pet for a pirate|Perfect pet for a pirate",
  "Hard to hide in a backpack|Easy to hide in a backpack",
  "Worst sound at 3 a.m.|Most comforting sound at 3 a.m.",
  "Dull|Sharp",
  "Worst alarm sound|Best alarm sound",
  "Easy to explain to aliens|Hard to explain to aliens",
  "Terrible wizard name|Perfect wizard name",
  "Gets old instantly|Never gets old",
  "Worst thing to step on|Best thing to step on",
  "Useless on a desert island|Essential on a desert island",
  "Awful ice cream flavor|Amazing ice cream flavor",
  "Easy to fake|Impossible to fake",
  "Worst animal to ride|Best animal to ride",
  "Normal to own ten|Weird to own ten",
  "Terrible mascot|Perfect mascot",
  "Worst wedding surprise|Best wedding surprise",
];

export const packs = {
  Classic: scales,
  Family: [
    "Best chore|Worst chore",
    "Boring toy|Exciting toy",
    "Hardly filling|Very filling",
    "Easy to share|Hard to share",
    "Quiet animal|Noisy animal",
    "Easy to pack|Hard to pack",
    "Bad lunchbox food|Great lunchbox food",
    "Easy to clean|Hard to clean",
    "Better indoors|Better outdoors",
    "Worst rainy-day activity|Best rainy-day activity",
    "Awful way to wake up|Perfect way to wake up",
    "Believable|Unbelievable",
    "Tiny animal|Giant animal",
    "Easy to build|Hard to build",
    "Bad school trip|Great school trip",
    "No mess|Total mess",
    "Bad hiding place|Great hiding place",
    "Easy to spell|Hard to spell",
    "Puts you to sleep|Keeps you awake",
    "Terrible costume|Perfect costume",
    "Slow ride|Fast ride",
    "Awful nap spot|Perfect nap spot",
    "Bad pancake topping|Great pancake topping",
    "Easy to balance|Hard to balance",
  ],
  Friends: [
    "Better alone|Better with friends",
    "Kills the group chat|Gets everyone talking",
    "First to arrive|Last to arrive",
    "Bad road trip song|Great road trip song",
    "Conversation killer|Conversation starter",
    "No effort|Maximum effort",
    "Makes you leave early|Makes you stay late",
    "Terrible advice|Great advice",
    "Tell nobody|Tell everyone",
    "Worst karaoke song|Best karaoke song",
    "Forgettable night|Unforgettable night",
    "Easy to forgive|Unforgivable",
    "Cheap hangout|Expensive hangout",
    "Awful prank|Perfect prank",
    "Empty weekend|Jam-packed weekend",
    "Needs no planning|Needs lots of planning",
    "Bad party theme|Great party theme",
    "Tiny favor|Huge favor",
    "Not funny|Can’t stop laughing",
    "Safe bet|Wild gamble",
    "Skip immediately|Play on repeat",
    "Happy to lend|Would never lend",
    "Reply immediately|Never reply",
    "Small talk|Deep talk",
  ],
  Couples: [
    "Not cheesy at all|Painfully cheesy",
    "Terrible anniversary plan|Perfect anniversary plan",
    "Better at home|Better on a night out",
    "Insulting compliment|Flattering compliment",
    "Little gesture|Grand gesture",
    "Completely expected|Total surprise",
    "Green flag|Red flag",
    "Easy to agree on|Impossible to agree on",
    "Keep it private|Show it off",
    "Bad date outfit|Great date outfit",
    "Easy to split|Hard to split",
    "Unromantic gift|Romantic gift",
    "Habit you hate|Habit you love",
    "Awful pet name|Perfect pet name",
    "Better solo|Better as a couple",
    "Cold text|Affectionate text",
    "Forgotten by lunch|Remembered forever",
    "Low pressure|High pressure",
    "Relaxing date|Stressful date",
    "Bad wedding song|Great wedding song",
    "Delete the photo|Frame the photo",
    "Dinner disaster|Perfect dinner",
    "Easy to admit|Hard to admit",
    "Awful apology|Great apology",
  ],
  "After Dark": [
    "Innocent|Scandalous",
    "Graceful exit|Awkward exit",
    "Great idea at 2 AM|Terrible idea at 2 AM",
    "Strictly platonic|Clearly flirting",
    "Casual bar|Fancy bar",
    "Welcome text|Unwanted text",
    "Awful pickup line|Perfect pickup line",
    "Safe for work|Not safe for work",
    "Well-hidden crush|Obvious crush",
    "Harmless gossip|Devastating gossip",
    "Bad midnight snack|Perfect midnight snack",
    "Cheap night out|Expensive night out",
    "Easy secret to keep|Impossible secret to keep",
    "Home by nine|Home at sunrise",
    "Whisper-quiet party|Deafening party",
    "Subtle hint|Blatant hint",
    "Clears the dance floor|Packs the dance floor",
    "No regrets|Lifelong regret",
    "Do the dare gladly|Refuse the dare",
    "Party killer|Party starter",
    "Forgettable DM|Unforgettable DM",
    "Tiny confession|Huge confession",
    "Dead tired|Wide awake",
    "Disastrous toast|Perfect toast",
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
  s.used = s.used.filter((pair) => bank.includes(pair));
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
  s.until = Date.now() + duration(s, 120000);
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
    s.players.forEach((p, i) => (p.score += points[i]));
  } else s.pin.skipped = true;
  s.pin.revealedAt = Date.now();
  s.phase = "report";
  // Leave time to read the standings after the staged reveal.
  s.until =
    s.round === s.rounds
      ? null
      : Date.now() + (s.pin.skipped ? 4000 : beats(s.pin).scores + duration(s, 5500));
}

// The reveal: a guess every `step` ms, then the needle lands, then the scores.
function beats({ guesses, skipped }) {
  if (skipped) return { step: 0, land: 0, scores: 0 };
  const count = Object.keys(guesses).length;
  const step = count ? Math.min(450, 3000 / count) : 0;
  const land = 2600 + count * step;
  return { step, land, scores: land + 700 };
}

export function submit(s, me, value) {
  const { guide, guesses } = s.pin;
  if (s.phase === "write") {
    if (me !== guide || value !== "ready") return false;
    s.phase = "vote";
    s.until = Date.now() + duration(s, 45000);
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
      guesses,
      points,
      skipped,
      beats: beats(s.pin),
      elapsed: Date.now() - (s.pin.revealedAt ?? 0),
      prompt: skipped ? "Clue timed out" : name + "’s reveal",
      note: skipped ? "Round skipped. No points awarded." : "",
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
          ? "Say an example out loud. No numbers or directions."
          : "Guessing starts once it’s out.",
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
