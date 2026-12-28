import { duration } from "./pace.mjs";
import { wordKey as normalize } from "./assets/party/words.js";
import { packs } from "./awards.mjs";
export { packs };

const prompts = [
  "Something you should never microwave",
  "A food you eat straight from the jar",
  "An animal that would make a lousy roommate",
  "A fruit you would put in a smoothie",
  "A superhero power worth having",
  "A color for a getaway car",
  "Something you lose in the couch",
  "A topping that divides pizza lovers",
  "A movie snack",
  "Something you find in every party bag",
  "A word a parrot might say",
  "An animal you would ride into battle",
  "An instrument that annoys the neighbors",
  "A smell that reminds you of summer",
  "The first thing you pack for a beach day",
  "A job a robot could do",
  "A food you can eat with one hand",
  "A noisy thing next door on a Saturday morning",
  "A place where everyone has to whisper",
  "A flavor of birthday cake",
  "An animal with a great mustache",
  "A country famous for its food",
  "Something you would bring to a desert island",
  "A food that tastes better cold",
  "A famous fictional detective",
  "Something that glows in the dark",
  "A drink served with ice",
  "A word that rhymes with blue",
  "A sport played on grass",
  "A reason your phone might die",
  "Something you keep under your bed",
  "A name for a golden retriever",
  "A sound that wakes you up",
  "A city everyone recognizes from its skyline",
  "A vegetable kids refuse to eat",
  "Something you would buy after winning the lottery",
  "A thing that comes in pairs",
  "A word you shout on a roller coaster",
  "A food that makes a mess",
  "Something you would hate to step on",
  "A classic pizza topping",
  "Something you put on a hot dog",
  "An animal in every zoo",
  "A bird that can’t fly",
  "A planet other than Earth",
  "A shape with straight sides",
  "Something in every pencil case",
  "A pet that isn’t a cat or a dog",
  "Something a pirate always has",
  "A monster from an old scary movie",
  "Something you find in a magician’s hat or sleeve",
  "A holiday with its own candy or treats",
  "Something you wear when it’s freezing",
  "Something that sounds expensive but is free",
  "A smell that takes you straight back to school",
  "Something you would hide before a video call",
  "A job a time traveler would be good at",
  "A breakfast food",
  "A chess piece",
  "A farm animal",
  "A kitchen appliance",
  "Something you bring on a camping trip",
  "A card game or casino game",
  "A dance move everyone knows",
  "An animal with stripes",
  "Something you hang on a Christmas tree",
  "A tool in every toolbox",
  "A character in Little Red Riding Hood",
  "Something with wheels but no engine",
  "A swimming stroke or pool trick",
  "A dog breed everyone can name",
  "Something you say to a dog",
  "A musical instrument in a rock band",
  "A room in the house where people hide from guests",
  "A yellow food",
  "Something a snowman is wearing",
];
export function start(s) {
  const vote = s.mode === "likely";
  if (vote && s.round === 1) s.honors = [];
  const bank = vote
    ? s.pack === "Custom"
      ? s.custom
      : Object.keys(packs[s.pack])
    : prompts;
  let available = bank.filter((p) => !s.used.includes(p));
  if (!available.length) {
    // Carry this match's prompts across a deck refill.
    s.used = s.used.slice(s.used.length - (s.round - 1));
    available = bank.filter((p) => !s.used.includes(p));
  }
  const topic = available[Math.floor(Math.random() * available.length)];
  s.used.push(topic);
  if (vote)
    s.award = s.pack === "Custom" ? "People’s Choice" : packs[s.pack][topic];
  s.prompt = vote
    ? "Who’s most likely to " + topic.replace(/\?+$/, "") + "?"
    : topic;
  s.entries = {};
  s.phase = vote ? "vote" : "write";
  s.until = Date.now() + duration(s, 30000);
}
export function submit(s, me, value) {
  if (me in s.entries) return false;
  if (s.mode === "likely") {
    if (!Number.isInteger(value) || !s.players[value]) return false;
    s.entries[me] = value;
  } else {
    if (
      !Array.isArray(value) ||
      value.length !== 1 ||
      typeof value[0] !== "string"
    )
      return false;
    const text = value[0].trim();
    if (!text || text.length > 100 || !normalize(text)) return false;
    s.entries[me] = text;
  }
  if (Object.keys(s.entries).length === s.players.length) advance(s);
  return true;
}
export function advance(s) {
  const vote = s.mode === "likely";
  const double = !vote && s.round === 6;
  const groups = new Map();
  for (const [id, value] of Object.entries(s.entries)) {
    const key = vote ? value : normalize(value);
    if (!groups.has(key))
      groups.set(key, {
        label: vote ? s.players[key].name : value,
        people: [],
      });
    groups.get(key).people.push(s.players[id]);
  }
  const ranked = [...groups.values()].sort(
    (a, b) =>
      b.people.length - a.people.length || a.label.localeCompare(b.label),
  );
  const best = ranked[0]?.people.length;
  if (vote) {
    const winners = ranked.filter((g) => best >= 2 && g.people.length === best);
    for (const group of winners)
      for (const player of group.people) player.score++;
    for (const group of winners) (s.honors ??= []).push([group.label, s.pack === "Custom" ? s.prompt : s.award]);
    s.outcome = winners.map((g) => g.label).join(" & ");
    s.note = !best
      ? "Time’s up. No entries."
      : !winners.length
        ? "Split decision! No points this round."
        : winners.length > 1
          ? "Shared award! Picked a favorite? You earned a point."
          : "Picked the winner? You earned a point.";
  } else {
    const unanimous =
      best >= 2 &&
      best === s.players.filter((p, i) => !p.away || i in s.entries).length;
    s.highlight = ranked.flatMap((g, i) =>
      best >= 2 && g.people.length === best ? [i] : [],
    );
    s.rows = ranked.map(({ label, people }) => {
      const gain = (people.length - 1 + Number(unanimous)) * (double ? 2 : 1);
      for (const player of people) player.score += gain;
      return [
        label,
        people.map((p) => p.name).join(", ") + " · +" + gain,
        { seats: people.map((p) => s.players.indexOf(p)), gain },
      ];
    });
    s.note = !best
      ? "Time’s up. No entries."
      : best === 1
        ? "Nobody matched this time!"
        : unanimous
          ? double ? "Everyone matched! Two extra points each." : "Everyone matched! One extra point each."
          : double ? "Two points per matching friend." : "One point per matching friend.";
  }
  s.phase = "report";
  s.until = null;
}
export function view(s, me) {
  const { prompt } = s;
  if (s.phase === "report" && s.mode === "likely")
    return {
      prompt,
      outcome: s.outcome,
      honors: s.round === s.rounds && s.rounds > 1 ? s.honors : undefined,
      award: s.outcome ? s.award : "",
      note: s.note,
    };
  if (s.phase === "report")
    return {
      prompt,
      rows: s.rows,
      note: s.note,
      highlight: s.highlight,
    };
  const progress = {
    prompt,
    ready: Object.keys(s.entries).length,
    total: s.players.length,
    locked: me in s.entries,
  };
  return s.mode === "likely"
    ? {
        ...progress,
        choices: s.players.map((p) => p.name),
        note:
          me in s.entries
            ? "Vote locked. Waiting for the reveal."
            : "Pick one person, including yourself. Votes stay secret.",
      }
    : {
        ...progress,
        fields: ["Your answer"],
        note: s.round === 6 ? "Final sync! All matches and bonuses count double." : "Think like your friends. Short answers work best.",
      };
}
