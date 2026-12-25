import { wordKey as normalize } from "./assets/party/words.js";
export const packs = {
  Family: [
    "befriend a squirrel on vacation",
    "remember everyone’s birthday",
    "turn a cardboard box into a spaceship",
    "get lost following a map",
    "eat dessert before dinner",
    "win a game show",
    "know every word to a cartoon theme song",
    "start a dance party in the kitchen",
    "bring home a stray animal",
    "laugh so hard they snort",
    "fall asleep at the movies",
    "invent a holiday",
    "name every houseplant and mourn each one",
    "hide the good snacks behind the vegetables",
    "turn a board game into a courtroom drama",
    "pack three swimsuits and no underwear",
    "wave back at someone who wasn’t waving at them",
    "clap when the plane lands",
    "build a blanket fort and refuse to leave",
    "lose their glasses on top of their own head",
    "adopt a goose",
    "get stuck in a playground slide",
    "narrate the pet’s inner thoughts in a silly voice",
    "take forty photos and cut off everyone’s heads",
    "start a snowball fight and immediately regret it",
    "put up holiday decorations three months early",
    "burn cereal",
    "make friends with the entire campground",
    "cheat at mini golf",
    "tell the same story twice in one dinner",
    "teach a parrot something embarrassing",
    "spend an hour choosing a movie and sleep through it",
  ],
  Friends: [
    "accidentally join a cult",
    "become famous for a terrible idea",
    "make a friend in a bathroom line",
    "plan a trip and miss the flight",
    "be on a first-name basis with a delivery driver",
    "survive a zombie outbreak",
    "start a podcast after one good conversation",
    "take over the music at a wedding",
    "move abroad on a whim",
    "go viral without noticing",
    "organize a group trip five years in advance",
    "show up to the wrong party and stay",
    "say “I’m five minutes away” from the shower",
    "order for the table without asking the table",
    "get banned from a trampoline park",
    "cry at a commercial for paper towels",
    "bring a guitar nobody asked for",
    "adopt a new accent after one weekend abroad",
    "befriend the bouncer",
    "lose their phone while talking on it",
    "have forty-seven unread messages and be proud of it",
    "turn a camping trip into a survival documentary",
    "challenge a stranger to a dance battle",
    "buy a kayak and use it once",
    "accidentally wave down a taxi while dancing",
    "win a hot dog eating contest by surprise",
    "know the waiter’s entire life story by dessert",
    "quit everything to open a taco truck",
    "send a ten-minute voice message",
    "get a photo with a celebrity who isn’t one",
    "suggest karaoke before anyone has sat down",
    "talk their way onto a stranger’s boat",
  ],
  Savage: [
    "lose an argument with a toddler",
    "get fired on a day off",
    "become unbearable after winning ten dollars",
    "give a TED talk on something they just googled",
    "turn an apology into a speech about themselves",
    "get scammed by their own fake account",
    "call a group meeting that could have been a text",
    "buy followers for a pet account",
    "leave a one-star review for the weather",
    "blame their alarm after a noon appointment",
    "give relationship advice nobody asked for",
    "ask for a refund on a free sample",
    "like their own post and call it engagement",
    "clap back at a fortune cookie",
    "put “visionary” in their own bio",
    "lose a staring contest with a painting",
    "take credit for the sunset",
    "rehearse an argument in the shower and still lose it",
    "bring store-bought cookies and claim a family recipe",
    "get outsmarted by a child-proof cap",
    "send “per my last message” to their own mother",
    "fake a phone call and have the phone ring",
    "ask to split the bill after ordering the lobster",
    "be the reason for a new sign at the office",
    "get ghosted by a chatbot",
    "apply for a job they already have",
    "quote themselves in a birthday card",
    "get voted off an island they own",
    "correct someone’s grammar and get it wrong",
    "start a feud with a neighborhood cat",
    "peak during a middle school talent show",
    "need a tutorial for a doorknob",
  ],
  Couples: [
    "plan a surprise date and spoil it",
    "turn a quick goodbye into an hour",
    "adopt a pet after one look",
    "keep the first movie ticket",
    "say I love you first",
    "forget which side of the bed is theirs",
    "steal the covers",
    "write a love song",
    "start a matching outfit tradition",
    "propose on a mountain",
    "cry during wedding vows",
    "watch the next episode in secret",
    "say “I’m not hungry” and eat half the fries",
    "fall asleep three minutes into date night",
    "put cold feet on someone without warning",
    "get jealous of a pet",
    "win an argument and apologize anyway",
    "remember the exact outfit from the first date",
    "get lost and refuse to admit it",
    "plan the whole wedding for the cake tasting",
    "invent a truly embarrassing pet name",
    "cry at a stranger’s proposal",
    "load the dishwasher like a crime scene",
    "turn furniture assembly into couples therapy",
    "practice their signature with a new last name",
    "suggest matching tattoos",
    "write their own vows five minutes before the ceremony",
    "buy a gift they secretly want for themselves",
    "answer “what’s for dinner?” with “I don’t mind,” then mind",
    "take a hundred photos to post just one",
    "start a slow dance in a supermarket aisle",
    "talk to the dog more sweetly than to their partner",
  ],
  "After Dark": [
    "send a risky text at 2 a.m.",
    "flirt their way past a velvet rope",
    "kiss someone and forget their name",
    "invite an ex to karaoke",
    "wake up with a mystery tattoo",
    "take a date to a haunted house",
    "organize an afterparty at breakfast",
    "keep a secret dating profile",
    "meet a soulmate at last call",
    "leave a party with the DJ",
    "sneak out of a bad date through a window",
    "spill a secret during a toast",
    "start a conga line at a quiet bar",
    "fall for the bartender by the second drink",
    "text “you up?” to the family group chat",
    "order pizza to a nightclub",
    "come home with someone else’s jacket",
    "lose one shoe before midnight",
    "give life advice in a club bathroom",
    "get emotional over a kebab",
    "practice a pickup line on a statue",
    "flirt with someone through a broken translation app",
    "run into two exes in one night",
    "end up in a stranger’s wedding photos",
    "use “I’m a Scorpio” as a legal defense",
    "swear they’re leaving, then order another round",
    "dance on a table that can’t take it",
    "make out during the end credits",
    "accidentally like an ex’s photo from six years ago",
    "turn a first date into a three-day adventure",
    "wear sunglasses to breakfast and explain nothing",
    "get serenaded and join in on the chorus",
  ],
};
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
  const bank = vote
    ? s.pack === "Custom"
      ? s.custom
      : packs[s.pack]
    : prompts;
  let available = bank.filter((p) => !s.used.includes(p));
  if (!available.length) {
    // Carry this match's prompts across a deck refill.
    s.used = s.used.slice(s.used.length - (s.round - 1));
    available = bank.filter((p) => !s.used.includes(p));
  }
  const topic = available[Math.floor(Math.random() * available.length)];
  s.used.push(topic);
  s.prompt = vote
    ? "Who’s most likely to " + topic.replace(/\?+$/, "") + "?"
    : topic;
  s.entries = {};
  s.phase = vote ? "vote" : "write";
  s.until = Date.now() + 30000;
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
  const unanimous =
    best >= 2 &&
    best === s.players.filter((p, i) => !p.away || i in s.entries).length;
  s.outcome =
    vote && best >= 2
      ? ranked
          .filter((g) => g.people.length === best)
          .map((g) => g.label)
          .join(" & ")
      : "";
  s.highlight =
    best >= 2
      ? ranked.flatMap((g, i) => (g.people.length === best ? [i] : []))
      : [];
  s.rows = ranked.map(({ label, people }) => {
    const count = people.length;
    const gain = vote
      ? Number(best >= 2 && count === best)
      : count - 1 + Number(unanimous);
    for (const player of people) player.score += gain;
    return [
      label,
      vote
        ? count + (count === 1 ? " vote" : " votes")
        : people.map((p) => p.name).join(", ") + " · +" + gain,
    ];
  });
  s.note = !best
    ? "Time’s up. No entries."
    : best === 1
      ? vote
        ? "No consensus. No points this round."
        : "Nobody matched this time!"
      : vote
        ? "Top picks earn their voters a point."
        : unanimous
          ? "Everyone matched! One extra point each."
          : "One point per matching friend.";
  s.phase = "report";
  s.until = null;
}
export function view(s, me) {
  const { prompt } = s;
  if (s.phase === "report")
    return {
      prompt,
      rows: s.rows,
      note: s.note,
      outcome: s.outcome,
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
            ? "Vote locked. Watch the TV!"
            : "Pick one person, including yourself. Votes stay secret.",
      }
    : {
        ...progress,
        fields: ["Your answer"],
        note: "Think like your friends. Short answers work best.",
      };
}
