import { duration, paceView } from "./pace.mjs";
import { wordKey } from "./assets/party/words.js";
const channels = {
  "After dark": "Moon Stars Owl Candle Fireworks Vampire Bat Dream Midnight",
  "Road trip": "Map Radio Motel Snacks Traffic Bridge Tunnel Gasoline Suitcase",
  "At the fair":
    "Popcorn Tickets Carousel Clown Balloon Prize Coaster Parade Tent",
  "Ocean life": "Shark Dolphin Whale Crab Octopus Jellyfish Turtle Coral Seal",
  Breakfast: "Toast Coffee Pancakes Eggs Waffles Cereal Bacon Juice Yogurt",
  "At school": "Locker Recess Homework Lunch Bell Pencil Bus Teacher Gym",
  "On stage":
    "Spotlight Guitar Drums Singer Curtain Audience Microphone Piano Costume",
  Winter: "Snowman Cocoa Mittens Skates Fireplace Sled Scarf Blizzard Skiing",
  "Movie night":
    "Comedy Horror Romance Western Mystery Adventure Musical Fantasy Action",
  Backyard: "Hammock Grill Pool Fence Sprinkler Swing Grass Flowers Patio",
  "In space":
    "Rocket Planet Comet Alien Orbit Satellite Astronaut Galaxy Meteor",
  Rainforest: "Jaguar Monkey Snake Frog Parrot Sloth Butterfly Toucan Spider",
  "Sweet tooth":
    "Donut Cake Pie Cookie Brownie Pudding Candy Chocolate Cupcake",
  "Game day":
    "Soccer Tennis Baseball Hockey Golf Rugby Cricket Basketball Bowling",
  "On vacation":
    "Beach Museum Cruise Hotel Passport Airport Camera Island Resort",
  "In the city":
    "Subway Taxi Park Tower Bakery Theater Traffic Fountain Statue",
  Superpowers:
    "Flight Speed Strength Invisibility Telepathy Healing Teleportation Fire Ice",
  "Dress up": "Pirate Ninja Knight Wizard Robot Zombie Cowboy Ghost Detective",
  "Pizza toppings":
    "Pepperoni Cheese Olives Pineapple Ham Mushrooms Peppers Onion Sausage",
  "Pet shop": "Dog Cat Hamster Fish Rabbit Lizard Parrot Snake Turtle",
  "In the kitchen": "Oven Fridge Blender Toaster Stove Sink Spoon Knife Pan",
  Camping: "Tent Lake Canoe Mosquito Bear Fire Marshmallow Flashlight Compass",
  Sounds: "Thunder Whisper Siren Applause Laughter Echo Sneeze Alarm Whistle",
  "At a wedding": "Ring Cake Dance Bouquet Toast Bride Groom Veil Photos",
  Desert:
    "Cactus Camel Scorpion Oasis Dune Vulture Mirage Sandstorm Tumbleweed",
  Farmyard: "Barn Tractor Cow Rooster Haystack Scarecrow Pig Orchard Sheepdog",
  "Haunted house":
    "Ghost Cobweb Skeleton Attic Creak Portrait Candelabra Basement Bat",
  "Pirate ship": "Treasure Cannon Parrot Anchor Hook Plank Rum Mutiny Compass",
  "Castle life":
    "Moat Throne Dungeon Knight Jester Banquet Drawbridge Catapult Queen",
  "At the airport":
    "Runway Pilot Luggage Gate Security Delay Turbulence Passport Window",
  "At the hospital":
    "Doctor Needle Crutches Ambulance Bandage Surgery Nurse Stretcher Pill",
  Circus:
    "Acrobat Juggler Trapeze Lion Stilts Cannonball Ringmaster Unicycle Tightrope",
  "Birthday party":
    "Cake Candles Piñata Balloons Presents Confetti Invitation Clown Games",
  "Laundry day":
    "Sock Detergent Iron Stain Hanger Dryer Wrinkle Basket Bubbles",
  "In the toolbox":
    "Hammer Screwdriver Wrench Nail Saw Drill Pliers Tape Level",
  "Office life":
    "Stapler Meeting Printer Deadline Coffee Cubicle Boss Email Payday",
  "Detective story":
    "Clue Fingerprint Alibi Suspect Butler Witness Disguise Motive Magnifier",
  "Dinosaur park":
    "Raptor Fossil Egg Volcano Fence Footprint Roar Extinction Jeep",
  "At the gym":
    "Treadmill Dumbbell Sweat Mirror Towel Yoga Locker Squat Trainer",
  "Weather report":
    "Rainbow Tornado Lightning Fog Hail Sunshine Drizzle Hurricane Snowflake",
  "Fairy tales":
    "Wolf Slipper Beanstalk Princess Witch Apple Dragon Frog Gingerbread",
  "At the salon":
    "Scissors Shampoo Curls Bleach Razor Perm Comb Ponytail Gossip",
  "On the menu": "Burger Sushi Tacos Lasagna Curry Salad Steak Soup Dumplings",
  "Art studio":
    "Easel Clay Canvas Palette Sculpture Sketch Glitter Portrait Crayon",
  Treehouse:
    "Ladder Rope Password Branch Squirrel Secret Telescope Hideout Acorn",
  Bathroom:
    "Toothbrush Shower Soap Mirror Plunger Bathtub Scale Shampoo Mouthwash",
  "Wild West":
    "Saloon Sheriff Lasso Stagecoach Bandit Horseshoe Duel Boots Gold",
  "Video games": "Boss Joystick Level Pixel Castle Coin Racing Cheat Respawn",
};
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function deal(s, connected) {
  // Keep missing seats in the rotation in case they rejoin.
  let at = s.roles.findLastIndex(i => connected(s.players[i]));
  if (at < 0) {
    s.roles = shuffle(s.players.flatMap((p, i) => connected(p) ? [i] : []));
    at = s.roles.length - 1;
  }
  if (!s.deck?.length) s.deck = shuffle(Object.keys(channels));
  const channel = s.deck.pop();
  const board = shuffle(channels[channel].split(" "));
  const options = shuffle([...board]).slice(0, 3);
  const spy = s.roles.splice(at, 1)[0];
  Object.assign(s, {
    channel,
    board,
    options,
    spy,
    answer: options[Math.floor(Math.random() * 3)],
    phase: "clues",
    until: Date.now() + duration(s, 45000),
    clues: {},
    ballots: {},
    turn: s.turn + 1,
  });
}
export function advance(s) {
  if (s.phase === "clues") {
    s.phase = "vote";
    s.until = Date.now() + duration(s, 60000);
    return;
  }
  if (s.phase !== "vote") return;
  const counts = s.players.map(() => 0);
  for (const [id, pick] of Object.entries(s.ballots))
    if (+id !== s.spy) counts[pick]++;
  const caught =
    counts[s.spy] > 0 &&
    counts.every((n, i) => i === s.spy || n < counts[s.spy]);
  const decoded = s.ballots[s.spy] === s.answer;
  const gains = s.players.map((p, i) =>
    i === s.spy
      ? Number(decoded) + Number(!caught && !!s.clues[i])
      : Number(s.ballots[i] === s.spy) + Number(caught && !!s.clues[i]),
  );
  gains.forEach((n, i) => (s.players[i].score += n));
  Object.assign(s, {
    phase: "report",
    until: null,
    result: {
      caught,
      decoded,
      counts,
      gains,
      spy: s.spy,
      answer: s.answer,
      guess: s.ballots[s.spy],
    },
  });
}
export function signalAction(s, me, m, connected) {
  if (m.turn !== s.turn) return false;
  if (me === -1) {
    if (m.type === "rotation" && s.phase === "lobby") {
      s.rotation = !s.rotation;
      return true;
    }
    if (m.type === "reset" && s.phase !== "lobby") {
      Object.assign(s, {
        phase: "lobby",
        until: null,
        round: 1,
        players: s.players.filter(connected),
        turn: s.turn + 1,
      });
      for (const p of s.players) p.score = 0;
    } else if (m.type === "start" && s.phase === "lobby") {
      const active = s.players.filter(connected);
      if (active.length < 4) return false;
      s.players = active;
      s.signalRounds = s.rotation ? active.length : 3;
      s.roles = shuffle(active.map((_, i) => i));
      deal(s, connected);
    } else if (
      m.type === "next" &&
      s.phase === "report" &&
      s.round < (s.signalRounds ?? 3)
    ) {
      if (s.players.filter(connected).length < 4) return false;
      s.round++;
      deal(s, connected);
    } else return false;
    return true;
  }
  if (Date.now() >= s.until) return false;
  if (s.phase === "clues" && m.type === "clue" && !s.clues[me]) {
    if (
      typeof m.text !== "string" ||
      !/^\p{L}{1,20}$/u.test(m.text) ||
      s.board.some((w) => wordKey(w) === wordKey(m.text))
    )
      return false;
    s.clues[me] = m.text;
    if (Object.keys(s.clues).length === s.players.length) advance(s);
  } else if (s.phase === "vote" && m.type === "vote" && !(me in s.ballots)) {
    if (
      me === s.spy
        ? !s.options.includes(m.pick)
        : !Number.isInteger(m.pick) || !s.players[m.pick] || me === m.pick
    )
      return false;
    s.ballots[me] = m.pick;
    if (Object.keys(s.ballots).length === s.players.length) advance(s);
  } else return false;
  return true;
}
export function signalView(s, players, me) {
  const { phase, round, turn } = s;
  const view = {
    signal: true,
    rotation: s.rotation,
    rounds: s.signalRounds ?? 3,
    players,
    me,
    host: me === -1,
    phase,
    round,
    turn,
    ...paceView(s, me),
  };
  if (phase === "lobby") return view;
  Object.assign(view, { channel: s.channel, board: s.board });
  if (phase !== "clues") view.clues = s.clues;
  if (phase === "report") return { ...view, result: s.result };
  const entries = phase === "clues" ? s.clues : s.ballots;
  view.ready = Object.keys(entries).length;
  if (me === -1) view.done = players.map((_, i) => i in entries);
  else {
    view.mine = entries[me];
    if (me === s.spy) view.options = s.options;
    else view.answer = s.answer;
  }
  return view;
}
