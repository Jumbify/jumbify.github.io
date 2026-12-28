// Easy has a recognizable outline or a common visual symbol. Medium needs
// distinctive details or an action. Hard combines clues or needs a precise
// distinction. Each built-in tier covers 10 players drawing for 3 rounds.
const lists = {
  Classic: [
    "smartwatch earbuds selfie-stick game-controller anchor apple balloon banana bed boat book butterfly cactus cake camera car cat chair cheese cherry clock cloud cookie crab crown dog donut duck egg elephant eye fish flower football frog ghost giraffe glasses hamburger hat heart house ice-cream key kite ladder lightning moon mountain mug mushroom octopus owl pencil penguin pizza rabbit rainbow robot rocket sailboat sandwich shoe snail snowman spider star sun sunglasses sword tent toothbrush tree turtle umbrella watermelon whale",
    "delivery-drone ring-light robot-vacuum avocado bicycle binoculars birthday-cake campfire castle caterpillar chicken clown cupcake dinosaur diving-board dolphin dragon drum fire-hydrant guitar helicopter helicopter-pad jellyfish lighthouse lion lobster magic-wand mailbox mermaid microphone monkey paintbrush palm-tree panda parachute piano pineapple pirate popcorn pumpkin shark skateboard snowflake suitcase taco tennis-racket traffic-light train unicorn violin volcano water-bottle windmill wizard zebra zipper",
    "alarm-clock birthday-party bowling-alley broken-heart drawbridge falling-star ferris-wheel fire-engine flat-tire hatching-egg haunted-house hot-air-balloon ice-cream-truck lightning-rod lost-tooth marching-band mountain-climber paper-airplane puppet-show ringing-phone roller-coaster running-late sandcastle scuba-diver shipwreck smoke-alarm snow-globe solar-eclipse submarine traffic-jam treasure-chest treasure-map tree-house water-slide wishing-well",
  ],
  "Wild things": [
    "ant bat bear bee bird butterfly cat cow crab dog duck elephant fish frog giraffe goat horse kitten ladybug mouse octopus owl penguin pig puppy rabbit sheep snail snake spider turtle whale worm",
    "alligator camel chicken crocodile deer dinosaur dolphin donkey eagle flamingo fox gorilla hedgehog hippo jellyfish kangaroo koala lion lobster monkey panda peacock piglet polar-bear raccoon rhino rooster scorpion seahorse seal shark skunk squid squirrel stingray swan tiger toucan walrus wolf zebra",
    "alpaca anteater armadillo baby-kangaroo bald-eagle bear-catching-fish beaver bison blue-whale chameleon cheetah cobra firefly flying-squirrel hammerhead-shark hatching-egg hermit-crab hummingbird lion-tamer llama meerkat migrating-birds moose moth otter penguin-colony platypus porcupine praying-mantis pufferfish sea-lion sloth snake-charmer spider-spinning-a-web woodpecker",
  ],
  "Snack attack": [
    "apple banana bread fries cake candy-cane carrot cheese bag-of-chips cherry chocolate-bar cookie corn donut egg fish grapes hamburger hot-dog ice-cream lemon lollipop milk mushroom orange pear pizza popsicle sandwich strawberry toast tomato watermelon",
    "bacon bagel baked-potato broccoli butter cereal chopsticks chicken-leg coconut cucumber cupcake french-fries fried-egg garlic honey hot-chocolate ice-cube jelly-beans ketchup lettuce meatball milkshake muffin noodles onion pancakes peach pickle pie pineapple popcorn pretzel salad sausage shrimp soup spaghetti sushi taco waffles",
    "avocado-toast banana-split bubble-gum burnt-toast burrito pepperoni-pizza chocolate-chip-cookie chocolate-fountain cinnamon-roll cotton-candy croissant dumpling food-fight fortune-cookie fried-chicken fried-rice fruit-salad grilled-cheese ice-cream-sandwich ice-cream-truck lemon-slice lunch-box marshmallow mashed-potatoes onion-rings peanut-butter picnic-basket popcorn-machine scrambled-eggs slice-of-pie spilled-milk strawberry-milkshake taco-truck wedding-cake",
  ],
  "Out of this world": [
    "airplane alien balloon battery circle cloud computer earth fire flag helmet ice ladder lightning moon moon-and-stars mountain night planet rainbow robot rock rocket sky spaceship star sun sunglasses telescope wheel flame countdown desert starry-sky",
    "alien-egg antenna asteroid astronaut astronaut-helmet robot-head comet control-panel crater crescent-moon flying-saucer full-moon galaxy globe jetpack laser-beam mars meteor meteor-shower midnight moon-rock parachute robot-arm rocket-engines rocket-fuel rocket-launch rocket-landing satellite saturn shooting-star space-boot space-dog space-food space-helmet space-probe space-suit stargazing",
    "alien-abduction alien-invasion astronaut-playing-golf big-dipper black-hole constellation eclipse exploding-star flag-on-the-moon floating-astronaut gravity landing-on-mars launchpad lunar-rover milky-way mission-control moon-landing moonwalk north-star orbit rings-of-saturn rocket-scientist satellite-dish solar-eclipse solar-panel solar-system space-race space-shuttle space-station space-walk meteor-crater time-machine wormhole asteroid-belt",
  ],
  "Make believe": [
    "bat boat book broom candle cape cat crown diamond egg eye fire frog ghost hat horse island key mask moon rainbow ring shield skull snake spider star sword tower treasure wand wings",
    "carriage castle cave crown-jewels crystal-ball dragon dragon-horn dragon-tail dungeon elf fairy fairy-dust fairy-tale fairy-wings genie giant gold gold-coin haunted-castle haunted-tree king knight magic-beans magic-hat magic-wand mermaid monster pirate potion princess pumpkin queen royal-family skeleton unicorn vampire wishing-star witch wizard wizard-hat wizard-staff zombie",
    "castle-moat centaur dragon-egg enchanted-forest fairy-godmother fire-breathing-dragon glass-slipper goblin griffin haunted-house haunted-mansion invisible-man knight-in-armor magic-carpet magic-mirror magic-potion ogre phoenix pirate-ship poisoned-apple sea-serpent secret-door sleeping-beauty spell spell-book sword-in-the-stone talking-tree treasure-chest treasure-map troll werewolf wishing-well wizard-school",
  ],
  "Game day": [
    "arrow ball baseball baseball-bat basketball cap bowling-pin dice flag football goal golf-ball golf-club hat helmet jumping medal net ping-pong-paddle pool racket running shoe soccer-ball sock star stopwatch swimming target tennis-ball tent trophy whistle",
    "archery baseball-cap baseball-glove basketball-hoop bicycle bicycle-race bowling boxing boxing-glove diving finish-line fishing golf hockey ice-skating juggling jumping-rope racing referee roller-skates rowing running-shoe sailing skateboard skiing sledding soccer surfing swimming-goggles swimming-pool team-bus tennis trampoline volleyball water-bottle",
    "badminton baseball-umpire bowling-alley canoeing cheerleader fencing figure-skating goalkeeper gymnastics high-jump home-run ice-hockey karate marathon-runner mountain-biking obstacle-course penalty-kick ping-pong pole-vault relay-race rock-climbing ski-jump slam-dunk soccer-coach stadium synchronized-swimming trophy-ceremony tug-of-war victory-lap water-polo weight-lifting wrestling",
  ],
  "Around the house": [
    "ball bathtub bed book bowl broom bucket candle chair clock cup door flower fork key knife lamp mirror mug pan pencil pillow plant plate pot sink sofa spoon stairs table toilet toothbrush umbrella vase window",
    "apron blanket blender bookshelf carpet coffee-table armchair curtains desk doorbell flashlight fridge frying-pan hairbrush hanger headphones kitchen-knife laundry-basket light-bulb mailbox oven picture-frame rocking-chair shower slippers soap television toaster towel wall-clock washing-line washing-machine",
    "alarm-clock broken-window bunk-bed ceiling-fan clogged-toilet clothes-dryer coat-rack coffee-maker dish-soap dishwasher door-handle empty-fridge front-porch garbage-can garden-hose ironing-board keyhole kitchen-sink leaking-faucet light-switch microwave-oven paper-towel-roll remote-control rocking-horse rubber-duck shower-curtain smoke-alarm toothpaste-tube vacuum-cleaner wall-socket welcome-mat",
  ],
  "Silly scenes": [
    "baby balloon banana bear cake cat clown-nose dog duck elephant fish frog ghost hat ice-cream mouse mustache parrot penguin pig pizza robot smiley-face snowman sock toast tongue wig bow-tie clown-shoes big-ears funny-face",
    "angry-toaster banana-phone cat-in-a-box chicken clown crying-cloud dancing-banana dancing-robot dinosaur dragon flying-car flying-fish flying-pig ghost-on-a-swing giant-baby giant-cookie googly-eyes melting-snowman monkey monster moon-cheese mouse-trap penguin-in-a-hat piggy-bank pirate pirate-cat pirate-parrot robot-dog rubber-chicken runaway-train singing-frog sleeping-cat sleepy-dragon smiling-sun sneezing-elephant snowball-fight snowman-in-sunglasses space-pizza surfing-cat unicorn upside-down-house",
    "alien-riding-a-horse bear-riding-a-unicycle birthday-party cat-playing-piano chicken-crossing-the-road couch-potato cow-jumping-over-the-moon dinosaur-on-a-bike dog-chasing-its-tail dog-on-a-skateboard dragon-blowing-bubbles duck-in-a-raincoat elephant-in-a-bathtub fish-out-of-water frog-playing-guitar ghost-taking-a-selfie monkey-driving-a-car monster-under-the-bed mouse-eating-a-pizza turtle-on-a-trampoline octopus-playing-drums penguin-eating-ice-cream pig-in-a-hot-air-balloon pirate-brushing-teeth raining-cats-and-dogs robot-walking-a-dog roller-skating-bear shark-on-a-surfboard snowman-at-the-beach unicorn-eating-a-rainbow vampire-at-the-dentist",
  ],
  "On the move": [
    "bus truck tractor canoe raft oar road bridge tunnel stop-sign steering-wheel tire backpack compass map wagon scooter tricycle train-tracks ship traffic-cone gas-pump ticket jet propeller garage headlights stroller horseshoe footprint flip-flops river snowshoe sail wheelbarrow",
    "ambulance bulldozer cable-car camper-van cement-mixer double-decker-bus dump-truck elevator escalator forklift garbage-truck go-kart golf-cart gondola hang-glider jeep kayak limousine monster-truck moped motorcycle parking-meter passport pickup-truck police-car race-car rope-bridge rowboat school-bus seat-belt seaplane ski-lift snowmobile speedboat steam-train tandem-bicycle taxi tow-truck unicycle zip-line",
    "airport-security asking-for-directions backseat-driver baggage-claim boarding-pass car-wash changing-a-tire crossing-guard dead-end detour drive-through driving-test fender-bender flight-attendant hitchhiker hovercraft jet-lag lost-luggage missing-the-bus out-of-gas overpacked-suitcase parallel-parking parking-ticket pothole road-trip roundabout rush-hour seasickness speed-bump speeding-ticket subway-map toll-booth tour-guide train-conductor turbulence window-seat",
  ],
  "On the job": [
    "hammer nail saw screw wrench shovel rake bell briefcase scissors paper envelope stamp paper-clip ruler calculator crayon notebook laptop mop sponge brick rope hook pipe bandage thermometer necktie name-tag clipboard whisk comb magnet toolbox gear badge pushpin keyboard padlock",
    "artist baker barber beekeeper butcher carpenter cash-register chef computer-mouse construction-worker cowboy dentist detective doctor farmer firefighter florist gardener hard-hat judge lawn-mower lumberjack mail-carrier mechanic microscope nurse office-chair photographer plumber police-officer printer sailor scarecrow sewing-machine stapler stethoscope teacher typewriter waiter x-ray",
    "archaeologist babysitter bad-haircut coffee-break copy-machine corner-office deadline dog-walker electrician fashion-designer food-critic getting-fired job-interview librarian locksmith lunch-break movie-director news-anchor night-shift office-party paper-jam payday pet-groomer promotion real-estate-agent retirement security-guard sleeping-at-work stand-up-comedian stunt-double tattoo-artist teamwork tightrope-walker undercover-agent video-call weather-forecaster window-washer",
  ],
};

export const levels = [
  { label: "Easy", points: 100 },
  { label: "Medium", points: 200 },
  { label: "Hard", points: 300 },
];

export const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ratings = new Map();
export const packs = Object.fromEntries(
  Object.entries(lists).map(([name, tiers]) => [
    name,
    tiers.flatMap((list, index) =>
      list.split(" ").map((slug) => {
        const word = slug.replaceAll("-", " ");
        const id = clean(word);
        if (ratings.has(id) && ratings.get(id) !== index)
          throw new Error("Conflicting difficulty for " + word);
        ratings.set(id, index);
        return word;
      }),
    ),
  ]),
);
export function pool(selected, custom) {
  const all = selected.flatMap((name) =>
    name === "Custom" ? custom : packs[name],
  );
  return [...new Map(all.map((word) => [clean(word), word])).values()];
}
export function difficulty(word) {
  return ratings.get(clean(word));
}
// Keep a rematch fresh when possible. If a tier runs low, refill it
// before play starts so it cannot run out halfway through the match.
export function prepareUsed(all, used, turns, customOnly) {
  const available = all.filter((word) => !used.includes(clean(word)));
  if (customOnly) return available.length >= turns + 2 ? used : [];
  const refill = levels.map(
    (_, i) => available.filter((word) => difficulty(word) === i).length < turns,
  );
  return used.filter((id) => !refill[difficulty(id)]);
}

export function choices(all, used, customOnly = false) {
  const remaining = all.filter((w) => !used.includes(clean(w)));
  const pick = (group) => group[Math.floor(Math.random() * group.length)];
  // A custom-only room can contain any combination of words. Use the
  // relative order there so all three choices are always available.
  if (customOnly) {
    const rank = (w) =>
      difficulty(w) ?? (w.includes(" ") ? 2 : w.length > 5 ? 1 : 0);
    remaining.sort((a, b) => rank(a) - rank(b) || a.length - b.length);
    return levels.map((_, i) =>
      pick(
        remaining.slice(
          Math.floor((i * remaining.length) / 3),
          Math.floor(((i + 1) * remaining.length) / 3),
        ),
      ),
    );
  }
  const groups = levels.map(() => []);
  for (const word of remaining) {
    const tier =
      difficulty(word) ?? (word.includes(" ") ? 2 : word.length > 5 ? 1 : 0);
    groups[tier].push(word);
  }
  return groups.map(pick);
}
