const lists = {
  Classic:
    "avocado balloon banana bed bicycle birthday-cake boat book butterfly cactus camera campfire castle cat caterpillar chair cheese cherry chicken clock cloud clown cookie crab crown cupcake dinosaur dog dolphin donut dragon drum duck elephant eye fish flower football frog ghost giraffe glasses guitar hamburger helicopter house ice-cream jellyfish key kite ladder lighthouse lightning lion lobster magic-wand mermaid microphone monkey moon mountain mushroom octopus owl paintbrush palm-tree panda parachute penguin piano pineapple pirate pizza popcorn pumpkin rabbit rainbow robot rocket roller-coaster sailboat sandwich shark skateboard snail snowman spider star submarine sun sunglasses sword taco tent toothbrush train treasure-chest turtle umbrella unicorn volcano watermelon whale windmill wizard zebra zipper",
  "Wild things":
    "alligator alpaca ant anteater armadillo bat beaver bee bison camel chameleon cheetah cobra cow crocodile deer donkey eagle flamingo fox goat gorilla hedgehog hippo hummingbird kangaroo koala ladybug llama meerkat moose moth otter peacock polar-bear raccoon rhino scorpion seahorse seal skunk sloth squid squirrel stingray tiger toucan walrus wolf worm",
  "Snack attack":
    "apple bacon bagel bread broccoli burrito butter candy-cane carrot cereal cherries cinnamon-roll coconut corn croissant cucumber cupcake dumpling egg french-fries fried-chicken grapes honey hot-dog hot-chocolate ketchup lemon lettuce lollipop marshmallow meatball milk milkshake muffin noodles onion pancakes peach pear pickle pie popsicle pretzel salad sausage shrimp soup spaghetti strawberry sushi toast waffles",
  "Out of this world":
    "alien asteroid astronaut black-hole comet constellation crater eclipse earth flying-saucer galaxy jetpack launchpad lunar-rover mars meteor moon-landing orbit planet satellite saturn solar-system space-station spaceship telescope wormhole laser-beam robot-arm time-machine space-helmet shooting-star sun moon rocket",
  "Make believe":
    "castle centaur crown crystal-ball dragon egg fairy genie giant goblin griffin haunted-house knight magic-carpet magic-wand mermaid monster ogre phoenix pirate princess potion rainbow sea-serpent skeleton spell-book sword treasure-map troll unicorn vampire werewolf witch wizard zombie",
  "Game day":
    "archery badminton baseball basketball bowling boxing canoeing cheerleader diving fencing finish-line fishing football goal golf gymnastics hockey ice-skating juggling karate medal ping-pong pool racing rowing running sailing skateboard skiing sledding soccer stadium surfing swimming tennis trampoline trophy volleyball wrestling",
  "Around the house":
    "alarm-clock apron bathtub blanket blender bookshelf broom bucket candle carpet ceiling-fan couch curtains desk doorbell flashlight fork fridge frying-pan hairbrush hanger headphones key lamp mirror mug oven pillow plant remote-control rocking-chair shower sink slippers soap sofa spoon stairs table toaster toilet towel vacuum-cleaner washing-machine window",
  "Silly scenes":
    "dancing-robot flying-pig surfing-cat moon-cheese sleepy-dragon giant-baby singing-frog roller-skating-bear melting-snowman space-pizza upside-down-house pirate-parrot dog-on-a-skateboard mouse-trap banana-phone chicken-crossing-the-road fish-out-of-water flying-car raining-cats-and-dogs monster-under-the-bed birthday-party runaway-train snowball-fight octopus-playing-drums cat-in-a-box penguin-in-a-hat piggy-bank couch-potato ninja-turtle angry-toaster sneezing-elephant dinosaur-on-a-bike",
};
export const packs = Object.fromEntries(
  Object.entries(lists).map(([key, list]) => [
    key,
    list.split(" ").map((w) => w.replaceAll("-", " ")),
  ]),
);
export const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export function pool(selected, custom) {
  const all = selected.flatMap((name) =>
    name === "Custom" ? custom : packs[name],
  );
  return [...new Map(all.map((word) => [clean(word), word])).values()];
}

// Rank within the remaining pool so even a single themed pack offers three
// distinct choices. Use visual complexity for familiar words and length as
// a tiebreaker and fallback for room-specific phrases.
const easy = new Set(
  "balloon banana bed boat book cat chair cheese cherry clock cloud cookie crown dog egg eye fish flower ghost heart house key kite ladder moon mountain pizza rainbow snowman star sun tent tree apple ant bat bee cow duck worm bread candy-cane carrot corn grapes lemon pear pie toast alien earth planet rocket saturn sword giant football baseball medal pool golf goal ball running fork lamp mug pillow spoon table window soap stairs bucket candle desk bed flying-pig giant-baby banana-phone angry-toaster melting-snowman".split(
    " ",
  ),
);
const hard = new Set(
  "avocado caterpillar helicopter lighthouse jellyfish microphone parachute roller-coaster submarine treasure-chest wizard zipper anteater armadillo chameleon hedgehog meerkat hummingbird raccoon stingray platypus walrus alpaca cinnamon-roll dumpling croissant marshmallow milkshake burrito ketchup spaghetti shrimp eclipse constellation orbit wormhole time-machine satellite moon-landing launchpad space-station griffin centaur goblin phoenix ogre sea-serpent troll werewolf badminton gymnastics fencing karate cheerleader wrestling archery diving ceiling-fan doorbell rocking-chair vacuum-cleaner washing-machine remote-control chicken-crossing-the-road fish-out-of-water raining-cats-and-dogs octopus-playing-drums dinosaur-on-a-bike monster-under-the-bed".split(
    " ",
  ),
);
function complexity(word) {
  const slug = word.replaceAll(" ", "-");
  const rank = easy.has(slug)
    ? 0
    : hard.has(slug)
      ? 3
      : word.includes(" ")
        ? 2
        : 1;
  return rank * 40 + word.length;
}
export const levels = [
  { label: "Easy", points: 100 },
  { label: "Medium", points: 200 },
  { label: "Hard", points: 300 },
];
export function choices(all, used) {
  const remaining = all
    .filter((w) => !used.includes(clean(w)))
    .sort((a, b) => complexity(a) - complexity(b));
  return levels.map((level, i) => {
    const start = Math.floor((i * remaining.length) / 3);
    const end = Math.floor(((i + 1) * remaining.length) / 3);
    return remaining[start + Math.floor(Math.random() * (end - start))];
  });
}
