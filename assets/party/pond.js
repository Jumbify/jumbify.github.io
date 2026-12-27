// Odd Duck's rules, with no drawing. Players and the crowd share one set of
// movement rules, so nothing but judgment tells them apart.
export const toys = ["boat", "ball", "octopus", "sponge", "whale"];
export const seconds = 90;
export const grace = 8; // Time to find yourself before anyone can dunk.
export const dunks = 3;
const pace = 74,
  turning = 7,
  reach = 58,
  touch = 46,
  rest = 1.2,
  edge = 34;

export const size = (players, small) => ({
  width: small ? 640 : 1040,
  height: small ? 640 : 800,
  ducks: (small ? 14 : 28) + 2 * players,
});

const shuffle = (list, random) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

export function pond(players, small, random = Math.random) {
  const { width, height, ducks: count } = size(players, small);
  // Toys sit near the corners and the middle, a little different each round.
  const spots = shuffle([[0.17, 0.2], [0.83, 0.2], [0.5, 0.5], [0.17, 0.8], [0.83, 0.8]], random);
  const wobble = () => (random() - 0.5) * 0.1;
  const places = spots.map(([x, y]) => ({ x: (x + wobble()) * width, y: (y + wobble()) * height }));
  // One duck per cell, so nobody starts in a pile or already on a toy.
  const columns = Math.ceil(Math.sqrt((count * width) / height));
  const rows = Math.ceil(count / columns);
  const cells = shuffle(Array.from({ length: columns * rows }, (_, i) => i), random);
  const ducks = cells.slice(0, count).map((cell, id) => {
    const place = {
      x: edge + (((cell % columns) + 0.25 + random() * 0.5) / columns) * (width - 2 * edge),
      y: edge + ((Math.floor(cell / columns) + 0.25 + random() * 0.5) / rows) * (height - 2 * edge),
    };
    for (const toy of places) {
      const away = Math.hypot(place.x - toy.x, place.y - toy.y);
      if (away < touch + 8) {
        place.x = toy.x + ((place.x - toy.x) / (away || 1)) * (touch + 8) + (away ? 0 : touch + 8);
        place.y = toy.y + ((place.y - toy.y) / (away || 1)) * (touch + 8);
      }
    }
    return {
      id,
      ...place,
      face: random() * Math.PI * 2 - Math.PI,
      moving: false,
      lunge: -9,
      sunk: -9,
      who: -1,
      wait: random() * 2.2,
      goal: null,
      left: 0,
    };
  });
  const order = shuffle(ducks.map((d) => d.id), random);
  return {
    width,
    height,
    toys: places,
    ducks,
    time: -4,
    // The last thing everyone could see happen: what it was, who or which toy, when.
    news: [0, 0, -9],
    best: 0,
    hands: Array.from({ length: players }, () => ({ x: width / 2, y: height / 2, crumb: [0, 0, -9] })),
    // Private. Which duck each player steers, what they've done, who got them.
    seats: Array.from({ length: players }, (_, i) => ({
      duck: order[i],
      found: 0,
      dunks,
      cool: 0,
      by: -1,
      zone:
        (ducks[order[i]].x > width / 2 ? 1 : 0) + (ducks[order[i]].y > height / 2 ? 2 : 0),
    })),
    done: null,
    random,
  };
}

export const news = { toy: 1, player: 2, duck: 3 };
export const found = (mask) => toys.filter((_, i) => mask & (1 << i)).length;
const afloat = (world) => world.seats.flatMap((s, i) => (s.by < 0 ? [i] : []));

// What one player's phone may know: stage, toys found, dunks left, start corner.
export function tell(world, i) {
  const { by, found, dunks, zone } = world.seats[i];
  const stage = world.time < 0 ? 0 : by >= 0 ? 3 : world.time < grace ? 1 : 2;
  return [stage, found, dunks, zone];
}

function swim(world, duck, heading, dt) {
  duck.moving = heading !== null;
  if (heading === null) return;
  const turn = Math.atan2(Math.sin(heading - duck.face), Math.cos(heading - duck.face));
  duck.face += Math.max(-turning * dt, Math.min(turning * dt, turn));
  const x = duck.x + Math.cos(duck.face) * pace * dt;
  const y = duck.y + Math.sin(duck.face) * pace * dt;
  duck.x = Math.max(edge, Math.min(world.width - edge, x));
  duck.y = Math.max(edge, Math.min(world.height - edge, y));
  duck.moving = duck.x === x || duck.y === y;
}

// The crowd wanders the way a person does: straight runs, pauses, and stops
// at the toys, so visiting one proves nothing.
function wander(world, duck, dt) {
  const { random, width, height } = world;
  if (duck.wait > 0) {
    duck.wait -= dt;
    return null;
  }
  if (!duck.goal) {
    const pick = random();
    if (pick < 0.42) {
      const toy = world.toys[Math.floor(random() * world.toys.length)];
      const a = random() * Math.PI * 2;
      const r = random() * touch;
      duck.goal = { x: toy.x + Math.cos(a) * r, y: toy.y + Math.sin(a) * r };
    } else
      duck.goal = {
        x: edge + random() * (width - 2 * edge),
        y: edge + random() * (height - 2 * edge),
      };
    // Plenty of trips are cut short or change direction on the way.
    duck.left = random() < 0.45 ? 0.6 + random() * 2.6 : 20;
  }
  duck.left -= dt;
  const dx = duck.goal.x - duck.x,
    dy = duck.goal.y - duck.y;
  if (duck.left <= 0 || Math.hypot(dx, dy) < 12) {
    duck.goal = null;
    duck.wait = random() < 0.35 ? 0 : 0.2 + random() * random() * 3.4;
    return null;
  }
  return Math.atan2(dy, dx);
}

export function step(world, inputs, dt, fx = () => {}) {
  world.time += dt;
  if (world.time < 0) {
    // Taps during the countdown don't carry into the round.
    world.seats.forEach((_, i) => inputs(i));
    return;
  }
  if (world.done) return;
  const { ducks, seats, time, random } = world;
  const players = new Map(seats.map((s, i) => [s.duck, i]));
  const strikes = [];
  seats.forEach((seat, i) => {
    const { x, y, pressed } = inputs(i);
    const push = Math.hypot(x, y) > 0.35;
    if (seat.by >= 0) {
      // Out of the round, but still able to throw bread and stir up the crowd.
      const hand = world.hands[i];
      if (push) {
        hand.x = Math.max(edge, Math.min(world.width - edge, hand.x + x * 330 * dt));
        hand.y = Math.max(edge, Math.min(world.height - edge, hand.y + y * 330 * dt));
      }
      if (pressed && time - hand.crumb[2] > 4) {
        hand.crumb = [hand.x, hand.y, time];
        fx("bread", i);
        for (const duck of ducks) {
          if (duck.sunk > -9 || players.has(duck.id)) continue;
          if (Math.hypot(duck.x - hand.x, duck.y - hand.y) > 230) continue;
          const a = random() * Math.PI * 2;
          duck.goal = { x: hand.x + Math.cos(a) * 26, y: hand.y + Math.sin(a) * 26 };
          duck.left = 3;
          duck.wait = random() * 0.5;
        }
      }
      return;
    }
    const duck = ducks[seat.duck];
    swim(world, duck, push ? Math.atan2(y, x) : null, dt);
    seat.cool = Math.max(0, seat.cool - dt);
    if (pressed && time >= grace && !seat.cool && seat.dunks) strikes.push(i);
  });
  for (const duck of ducks)
    if (duck.sunk === -9 && !players.has(duck.id)) swim(world, duck, wander(world, duck, dt), dt);

  // Strikes on the same tick all land, so two players can dunk each other.
  const hits = [];
  for (const i of strikes) {
    const seat = seats[i],
      me = ducks[seat.duck];
    let target,
      near = reach;
    for (const duck of ducks) {
      if (duck === me || duck.sunk > -9) continue;
      const dx = duck.x - me.x,
        dy = duck.y - me.y,
        away = Math.hypot(dx, dy);
      if (away > reach) continue;
      // Ducks ahead of you win over ones the same distance behind.
      const score = away - (dx * Math.cos(me.face) + dy * Math.sin(me.face)) * 0.3;
      if (score < near) [target, near] = [duck, score];
    }
    if (!target) continue; // Nobody there, so nothing is spent or shown.
    seat.dunks--;
    seat.cool = rest;
    me.lunge = time;
    hits.push([i, target]);
  }
  for (const [i, duck] of hits) {
    const victim = players.get(duck.id);
    if (duck.sunk === -9) duck.sunk = time;
    if (victim === undefined) {
      world.news = [news.duck, 0, time];
      fx("duck", duck);
    } else if (seats[victim].by < 0) {
      seats[victim].by = i;
      duck.who = victim;
      // Bread starts beside them, clear of the splash.
      Object.assign(world.hands[victim], { x: duck.x, y: duck.y + (duck.y > world.height / 2 ? -70 : 70) });
      world.news = [news.player, victim, time];
      fx("player", duck);
    }
  }

  for (const i of afloat(world)) {
    const seat = seats[i],
      duck = ducks[seat.duck];
    world.toys.forEach((toy, t) => {
      if (seat.found & (1 << t) || Math.hypot(duck.x - toy.x, duck.y - toy.y) > touch) return;
      seat.found |= 1 << t;
      world.best = Math.max(world.best, found(seat.found));
      world.news = [news.toy, t, time];
      fx("toy", toy);
    });
  }
  const left = afloat(world);
  const full = left.filter((i) => found(seats[i].found) === toys.length);
  if (full.length) finish(world, "toys", full[Math.floor(random() * full.length)]);
  else if (left.length <= 1) finish(world, left.length ? "last" : "none", left[0] ?? -1);
  else if (time >= seconds) finish(world, "time", -1);
}

// Everyone's color comes out for a moment before the scores.
function finish(world, how, winner) {
  world.done = { how, winner, at: world.time, out: world.seats.map((s) => s.by) };
  world.seats.forEach((s, i) => (world.ducks[s.duck].who = i));
}

// Only what anyone looking at the water can see. Seats never leave the host.
const each = 7,
  head = 6,
  hand = 5;
export const frameLength = (players) =>
  head + size(players, true).ducks * each + players * hand + toys.length * 2;
export function snapshot(world) {
  return [
    world.time,
    world.best,
    ...world.news,
    world.done ? world.done.at : -9,
    ...world.toys.flatMap((t) => [t.x, t.y]),
    ...world.ducks.flatMap((d) => [d.x, d.y, d.face, +d.moving, d.lunge, d.sunk, d.who]),
    ...world.hands.flatMap((h) => [h.x, h.y, ...h.crumb]),
  ].map((n) => Math.round(n * 100) / 100);
}
export function restore(world, frame) {
  let at = 0;
  const next = () => frame[at++];
  world.time = next();
  world.best = next();
  world.news = [next(), next(), next()];
  const ended = next();
  world.done = ended === -9 ? null : { at: ended };
  for (const t of world.toys) [t.x, t.y] = [next(), next()];
  for (const d of world.ducks) {
    [d.x, d.y, d.face, d.moving, d.lunge, d.sunk, d.who] = Array.from({ length: each }, next);
    d.moving = !!d.moving;
  }
  for (const h of world.hands) [h.x, h.y, ...h.crumb] = Array.from({ length: hand }, next);
}
