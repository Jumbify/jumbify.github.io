# Jumbify Website

Shared pages for Jumbify, Leyline and Wordhenge live at /about, /privacy, /terms, /refunds and /contact. Edit the corresponding HTML files here. Cloudflare serves extensionless URLs. Keep the game links and legacy redirects pointed to these paths.

## Hosting

Publish directly to Cloudflare from a clean checkout of the latest origin/main.
Do not use GitHub Actions or GitHub Pages branch builds. A merge alone does not publish the site.
DNS and routes are managed separately.
Keep jumbify.com/* on jumbify-site and www.jumbify.com/* on jumbify-www.

Run `npm ci`, `node build.mjs` and `node --test tests/*.test.mjs`. For each configuration
(`wrangler.jsonc` for the site and `www.jsonc` for the redirect), run
`npx wrangler@4.162.0 deploy --dry-run -c <config>` before
`npx wrangler@4.162.0 deploy -c <config>`. Verify the www redirect, sitemap,
store, ads.txt, information pages and game redirects.
To undo a release, roll the affected Worker back to its previous version in Cloudflare.
The legacy Vercel configuration is retained for emergency fallback.

## Files

- `index.html` - the live page.
- `assets/css/jumbify.css` - all site styling.
- `images/logo.svg` - favicon/brand mark.
- `CNAME` - GitHub Pages custom domain during migration.

## Local Preview

Open `index.html` directly, or run a simple static server:

```sh
python3 -m http.server 8000
```

The short links `/leyline` and `/meadowknight` redirect to the matching games on `games.jumbify.com` with a trailing slash for relative assets. The old `/miniboss` link goes to Meadow Knight.

## Party Games

### Corporate Coup

Play at /partygames/corporate-coup with 5–10 players. The Chair nominates a
Director. Players can change their secret vote until the last ballot arrives.
A majority elects the pair. The tally and each subsequent public decision
appear briefly on all screens and remain in meeting history.
Each officer silently discards one resolution,
leaving one to pass. Three failed elections or accepted vetoes pass the top
card without its power. Terms reset on that deadlock. Players who disconnect
keep their seats. Play waits for their return or a substitute using the
same nickname. Hosts can open an idle seat with **Arrange a substitute**.
A substitute plays the seat without inheriting host controls. Reopen the
room link in the original browser to resume hosting and reclaim the seat.
Starting a match and each accepted move renew the two-hour room lifetime.

Employees need five Trust resolutions or the Mole dismissed. Infiltrators
need six Takeovers or the Mole elected Director after three Takeovers.
The starting player count determines team knowledge and executive powers.
Run `node tests/coup.cjs http://localhost:8787` with Playwright and the local
Worker running to exercise a shared screen and five phones through replay.
Run `node tests/coup-online.cjs http://localhost:8787` to test host recovery,
substitution and private controls.

### Party Rush

Choose **Main Cup** or **Encore Cup** in the host lobby. Each cup has ten
20-second events for 2–8 players. Star Scramble opens every cup. The order
mixes steering and timing games, then ends with Crown Chase, Ink Rink or
Laser Sweep for double points and a different soundtrack.

The top three positive scores earn 3, 2 and 1 cup points. Ties share a rank
and skip occupied places. Two tied leaders earn 3 each and third earns 1.
Players offline at the buzzer earn no points that event. Most points wins.
Open Party awards on the podium for steals, repaints, dropped boxes,
high-speed collisions and places gained in the finale. Awards do not affect scores.

Use the stick or arrows to steer. The button or Space performs the action shown.
Main Cup includes all ten events below.

- **Star Scramble** gives 1 per star, 3 for a rainbow star and 5 for the giant star in the last five seconds.
- **Ink Rink** rewards the most canvas covered at the buzzer. Steer to paint a trail, dash to widen it and paint over rivals once their color dries after one second.
- **Laser Sweep** starts with six hearts. The beam reverses and doubles. After losing all hearts, return with one after two seconds. Offline players still take damage.
- **Package Panic** scores deliveries to the moving truck. Dash into carriers to knock boxes loose. Heavy boxes slow you down and pay triple.
- **Crown Chase** scores possession. The closest challenger steals after the one-second lock. Long reigns slow the holder.
- **Flash Floor** shows two symbols, then three. Recall each at the beep or lock on a pad with more than a second left for double.
- **High Tide** gives one point per wave cleared and a bonus every third consecutive clear. Jump at the white crest or get swept back. Run into rivals to shove them off the shrinking dock. A fall costs one point (minimum zero) and breaks your streak. You return after one second with brief protection. The last five seconds bring two pairs of crossing waves. Clear both fronts together near the center for two points.
- **Pin Pop** rewards consecutive successful dashes up to ×3 and extra pins in a dash. A miss resets the combo.
- **Balloon Business** runs four heats. Pump repeatedly and pause for 0.8 seconds to bank. A burst loses that heat.
- **Quick Draw** has four heats. Tap on green GO for speed points. An early tap forfeits the heat.

Encore keeps the opener, Pin Pop, Balloon Business, Quick Draw and one championship
event. It adds **Spotlight Showdown** (follow splitting lights, gold pays
double), **Tower Trouble** (time
drops to keep your stack wide), **Slippery Summit** (stay on tilting ice and
dodge rocks), **Pass the Trouble** (bump to pass a hidden timer before it
explodes) and **Shortcut Sprint** (race downhill through pine trees and dodge logs).

In Shortcut Sprint the bears accelerate automatically. Steer left or right
with the stick or arrows. Hold into a bend to drift, then straighten out
for a burst of speed. Tap Boost or drive over gold chevrons for extra speed.
Scraping the rail slows you down. Phones follow behind the kart and switch
to the TV overview at the finish. Finish order wins, with unfinished karts
ranked by whole percentage of the course completed in 20 seconds.

Each event has its own WebGL 2 layout. The TV shows the whole field.
Phones follow your bear in Star Scramble, Package Panic, Crown Chase,
Pin Pop and Pass the Trouble. The mini-map marks you in white
and the current objective in gold. Colored arrows point to other players.
Orange lightning pads boost you in your direction of travel.

Spotlight Showdown, Ink Rink, Laser Sweep, Flash Floor, High Tide and
Slippery Summit keep the whole floor visible for timing and area cues.
Balloon Business, Quick Draw and Tower Trouble enlarge
your station on your phone. Browsers without WebGL 2 use a flat
view with the same controls, collision boundaries and scoring.

Run `node tests/splash.cjs` with Playwright and Chromium installed to check
phone and TV views and fallback rendering. Run
`node tests/rush-tv.cjs http://localhost:8787` on a local Worker to check
a TV and two controllers sharing the same event.
Run `node --test tests/rush.test.mjs` for mechanics and timing checks.
Run `node tests/rush.cjs http://localhost:8787 --full` on a local Worker and
append `--encore` for the second cup. Fixed inputs and emulated screens
check implementation behavior. They cannot establish how fun the games are.

For a group playtest, use four to eight people with their own phones. Play
one cup without coaching, then swap seats and replay. Record which goals
players misunderstand, when they lose track of their bot, missed inputs,
whether the memory and jump cues are visible in both orientations, and
which events people want to play again. Compare TV and phones-only play
before drawing conclusions about balance.

### Three-game trial and lifetime access

The site Worker enables the offer when all three billing settings below exist.
Without them it continues serving unrestricted games. Use separate sandbox
and production Workers and storage. Never configure test credentials on the
production Worker.

- Configure `PARTY_PRICE_ID` for a one-time USD 7.99 Stripe Price eligible for
  Managed Payments. Set the product tax category for the digital game.
- Set `STRIPE_SECRET_KEY` as a restricted Worker secret with Checkout Sessions
  read/write access. Set `STRIPE_WEBHOOK_SECRET` to the endpoint signing secret.
  Use `.dev.vars` locally. Keep secret values out of the repository.
- Send signed Stripe events to `https://jumbify.com/party/webhook` in production.
  Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `charge.refunded` and `charge.dispute.created`.
  Check successful delivery before opening sales. Full refunds and disputes
  disable access on all devices. Review resolved disputes manually.
- Before launch, test sandbox payment, cancel, delayed confirmation, reload,
  restore on a second device and refund. Verify the displayed price, tax,
  receipt and return to the original room. The buyer can save a private code
  under My purchase. Treat it like a password.

A validated match start costs one play, even if abandoned. Extra rounds,
reconnects, creating a lobby and guest seats cost nothing. A host browser
gets three starts across all games with no scheduled reset. A verified
owner joining or hosting unlocks the room through its expiry. The browser limit uses an HttpOnly
cookie. In addition, a network may start six free matches in a rolling 24 hours,
even across browsers and rooms. Each start expires independently. The room
uses its creator’s Cloudflare-provided IPv4 address or IPv6 /64 at creation,
stored as an opaque key. A missing network identity prevents a free start.
Guests and premium rooms never consume the quota. Different households sharing
a public address can share the limit. Changing both browser and network can
still start a fresh trial. No fingerprinting or login.
Trial and payment records use a separate Access Durable Object namespace.

With local test settings and Playwright available, run
`node tests/phones-only.cjs http://localhost:8787 --trial` for a four-game
phone flow. Run the unrestricted browser suites without billing settings.

### Playing and hosting

Use the moon or sun in the header to switch themes. The initial theme follows
the device preference. Each browser remembers its choice across all games.

For Xbox Edge, open /partygames and enable Game controls if prompted.
Use the D-pad or left stick to highlight a control, A to select and B to
close a dialog. Players still join by phone. The console name triggers
the hint, and standard gamepad input also works without that name.
Run `node tests/controller.cjs http://localhost:8787` with Playwright to
simulate the controller. Verify Edge input and live gameplay separately on hardware.

Every page has the same way in.

1. **Start a lobby** on /partygames, or line up a game with **Start with this game** on its card
   or **Start a lobby** on its own page.
2. Choose where you're playing.
   - **With a TV or laptop** makes that screen the display. Everyone joins from a phone.
     On a phone, this first suggests opening the site on the big screen.
   - **Phones only** asks for your nickname and counts you as a player. Your phone controls
     settings, starts the game and advances rounds while showing only your own private
     information. Keep this tab open. Reloading it restores your seat and controls, but a
     nickname alone cannot restore host access after you close it.
   - **Online** seats the host and every guest on their own phone or computer. Send the
     invite link or room code. Use a separate voice call for spoken discussion. Keep the
     host tab visible for Knockout and Odd Duck. Arrow keys steer and Space dashes in Knockout.

   All three modes use the internet and support all eleven games.
3. Friends scan the QR code, open the shared link, or enter the code under **Join a lobby**.
4. With two or more players in, **Pick a game** moves every screen to the games.
   Guests vote on their devices (votes are suggestions) and the host picks. Games that cannot fit
   the group are disabled. **Invite players** goes back to the invitation screen.
5. Adjust the settings and start. **Change game** returns to the games with the same code and players.

A lobby started for a specific game offers that game first, with **Browse all games** beside it. After a match, **Play again**
opens its setup and **Pick another game** returns to the games. Switching games clears
scores and settings. The original two-hour room expiry still applies.

Players can filter by **Social** or **Action** on the main page and while browsing. When adding a
game, set its label and type in the card's `.kind` element in `partygames.html`. The filters and
their counts follow from there. Both lists show games without an `.alpha-tag` first,
using catalog order for Doodle Dash, Pinpoint and Odd Duck.

The screens before a game is picked live in `assets/party/lobby.js` and `lobby.css`. They are
built once and updated in place, so people joining or voting never interrupt a tap.

Run `node --test tests/phones-only.test.mjs` on Node 22.15+ for room permissions.
With the local Worker running, run `node tests/phones-only.cjs http://localhost:8787`
to start each game from its own page. Use the same URL with these browser checks.

- `tests/shared-party.cjs` checks starting, joining, voting, game changes, reconnects and a full TV lobby in all three hosting modes. Other suites open a room for one game directly with `tests/lobby.cjs`.
- `tests/phone-matches.cjs` plays nine games through results and reset. Append game IDs
  to select individual games, for example `node tests/phone-matches.cjs http://localhost:8787 signal agent`.
- `tests/duck.cjs` plays Odd Duck with a TV and on phones only.
- `tests/knockout-phones.cjs` checks steering, the podium, replay and ending a match. Append `online` to test a keyboard host and touch guest.
- `tests/phone-rounds.cjs` checks custom prompts and reconnecting after a private vote.

The room tests also run all three modes at each supported pace through
timeouts, final scores and a second start. They advance server alarms directly.

The build generates
/partygames/party-rush, /partygames/knockout, /partygames/doodle-dash, /partygames/signal-lost, /partygames/most-likely,
/partygames/punchline, /partygames/double-agent, /partygames/pinpoint, /partygames/mind-meld, /partygames/bluff-bowl, /partygames/short-fuse and /partygames/odd-duck.
Both game pages and the catalog accept ?room= links.
Phones retry dropped connections with their original seat token. After
12 seconds away, a phone no longer holds up other players' submissions.
A guest who closed their tab reclaims the seat, even mid-game, by joining
with the same nickname. Seats that are still connected can't be taken.

When any connected player is new to a game, Start plays a shared 18-second
example round. The host or any player can skip it for everyone. Each phone
remembers the games it has seen (including skipped demos) in local storage.
A returning group goes straight into play. The room alarm controls playback
and the first turn keeps its full time. Reduced motion shows still scenes.
Run `node tests/tutorial.cjs http://localhost:8787` with Playwright against
the local Worker to check every game, reconnects and repeat play.

Each host lobby starts a 64-bar instrumental loop with a contrasting second
section. The full track runs for 2:00 to 2:22 before repeating. Music continues
across rounds, pauses in hidden tabs and resumes on return. If the browser
blocks autoplay, click or press a key. The Music toggle remembers the
host's choice across games. Short Fuse and Odd Duck share the Knockout music. Those three games have separate effects controls. Pinpoint uses the Mind Meld track and Double Agent uses the Signal Lost track.
Guest phones do not download or play the music.

The scores in `assets/party/music/` are original Sound-generated instrumentals
trimmed and crossfaded to the beat, mixed to about −24 LUFS. Run
`node tests/music.cjs http://localhost:8787` with Playwright and Chromium
to check all seven tracks, host-only playback and the saved preference.

Screens stay awake while in a room where the browser supports it.
Text typed but not sent is submitted just before a writing timer ends.

Hosts choose Game pace in the lobby of every game except Short Fuse,
Knockout and Odd Duck. Medium is the default. Slow gives 150% of the normal action time
and Fast gives 75%. The choice stays in the room for replay. Intros,
reveals, results and reconnect windows keep their usual durations.
Times below refer to Medium unless otherwise indicated.

On Slow and Medium, Doodle Dash word selection and Pinpoint clue giving
start untimed. Punchline and Bluff Bowl pause the writing clock when only
one writer remains. After 10 seconds on Medium or 30 seconds on Slow,
connected waiting players can vote anonymously on their phones. More than
half must vote Hurry Up to start a 20-second countdown on Medium or a
30-second countdown on Slow. Players can undo their votes until it starts.
Fast always uses the clock. Run `node tests/pace.cjs http://localhost:8787`
to test a vote and automatic submission across three phones and a TV.

Every game has its own theme and stylesheet. `docs/party-themes.md` has the
plan for each one, what is shared and how to use the motion kit in
`assets/party/motion.js` and `motion.css`. Run
`node tests/motion.cjs http://localhost:8787` to check rank changes, ties,
redraws, reloads during a reveal and full rooms.

`assets/party/screens.css` holds the shared layout. TV panels size everything
in em, and `fit()` in `game.js` picks the largest type that fits the screen,
so keep new TV styles in em. The TV ticks off names as phones lock in, except
during Punchline and Bluff Bowl votes, where it would give away an author.
Run `node tests/layout.cjs http://localhost:8787` for full rooms at 720p,
1080p and 4K, phone layouts, rejoining and the buzzer. Run `npm ci`, `node build.mjs`
after editing a page or asset, since wrangler only watches the Worker.
Run `node tests/pages.cjs http://localhost:8787` for page and reconnect checks.

### Short Fuse

Play with 3–12 phones. Each player starts with
three lives. The holder taps the ink color, sorts numbers up or down, adds two numbers, hits targets,
spots an odd emoji or repeats a pattern, then chooses another player.
Ink colors have matching symbols. A wrong tap locks input for 750 ms or
replays the memory pattern. Immediate returns are allowed in a duel.
Passing preserves the hidden 15–40 second deadline. The holder loses one
life at each blast. Challenges get harder as players drop out. The last
survivor wins. Eliminated players can predict the winner locally for fun. A disconnect lasting 12 seconds forfeits remaining lives.
Players in that grace period can still receive deliberate passes. New rounds
and forced transfers pick connected players only. A forced transfer after
a forfeit gives the new holder at least eight seconds. If every survivor
disconnects, the countdown pauses until someone returns or the last grace
period expires and the room returns to the lobby.

Run `node --test tests/fuse.test.mjs` for game rules and
`node tests/fuse.cjs http://localhost:8787` with Playwright for a three-phone
match, rejoining, passing, a timed blast, forfeits and replay.
Run `node tests/fuse-ui.cjs http://localhost:8787` for all seven puzzles,
wrong answers, interrupted taps and small phone layouts.

### Knockout

Keep the host tab visible. In Phones only, the creator’s phone runs the
simulation and sends arena snapshots to the other players up to 25 times per
second. All phones show the arena alongside their controls. Two to eight phones
steer with the stick and dash with a second touch. The ring shrinks after
four seconds. A player is out when their center crosses the rim. Last
survivor gets a point, with no point for a simultaneous wipeout. First to
three or highest score after seven rounds wins. Tied leaders play one
sudden-death round. A simultaneous wipeout there leaves a shared win.

Knockout and Odd Duck save the simulation in the host tab’s session storage
every second and on page exit. A reload in the same tab resumes the round
when storage is available. Otherwise the current round restarts. Guests
see a pause message if the host disconnects or backgrounds the game.
Keep the host tab open. Another player cannot take over the simulation.

#### Reusing the arcade engine

- Use `assets/party/realtime.js` for a fixed 120 Hz simulation loop,
  a pointer controller and per-seat input snapshots. Call `realtime` once
  per turn on each device, forward incoming packets to `receive`, and close
  the transport and stop the loop when leaving the turn.
- On phones, call `move(x, y)` with normalized axes and `press()` for
  an action. On the TV, call `read(seat)` once per simulation step. It
  rejects stale sequences, normalizes diagonals, consumes a press once
  and stops held movement after 350 ms without a packet.
- The browser attempts a direct, unordered WebRTC data channel without
  external ICE servers. If direct acknowledgments stop for 250 ms, inputs
  use the room WebSocket. Direct connections can share network address
  information between the controller and host. Use trusted rooms.
- `arcade.mjs` routes messages by authenticated seat, outside the storage
  write path. The hosting device is trusted to simulate play and report winners.
  Only the host can advance a match. Cloudflare keeps scores, membership
  and phase changes. `assets/party/arena.js` contains Knockout physics,
  and `assets/party/knockout.js` handles the display, sound and controllers.

Run `node --test tests/arcade.test.mjs` for physics, relay and scoring.
Run `node tests/knockout.cjs http://localhost:8787` with Playwright for a
mixed direct and relay match, TV and phone reloads and returning to the lobby.

### Odd Duck

Two to eight players hide among identical ducks in a pool. It runs on the arcade
engine above, with the same host rules. `assets/party/pond.js` has the rules and
the crowd, `assets/party/duck.js` the screens and `assets/party/duck-art.js` the
drawings, which the tutorial shares.

- Players and the crowd use one movement function: one speed, one turning rate.
  Keep it that way, or a player stands out.
- A round alternates between swimming and guessing, so nobody does both at once.
  Tasks use one tracker, `work`, for players and crowd. `borrow` sets how often the
  crowd copies players' tasks. The first swim starts with a toy or corner.
  The last asks for two visits to one toy or a tight spin next to it.
- After guesses lock, each display traces the accused duck’s last five seconds
  from public positions held locally. Reloading clears the trail. Reduced motion
  shows the path at once. The order of reveals is independent of identity.
  Each caller gets +2 for a player or −1 for a decoy, even on a shared pick.
- The host sends each phone a private `tell` (phase, task, progress, starting corner)
  and, at each freeze, an `ask` with the map and that player's own duck. Phones send
  back a `guess`. Pool snapshots for Phones only never say who steers which duck. The
  hosting device does know, as in Knockout.
- The host reports tasks, finds and wrong guesses. `arcade.mjs` checks them and works
  out the points. Players still away after the reconnect window keep earned task and find points but earn no hiding bonus.
- The pool is drawn in 3D with WebGL 2 and no library. `assets/party/swell.js` runs
  the wave grid and buoyancy on the CPU, `assets/party/water.js` draws it and
  `assets/party/shapes.js` builds the duck and toy meshes when a round first loads.
  It reads only what anyone at the screen can see and never feeds back into the
  rules. Slow devices get a softer picture and a lost graphics context is rebuilt.
  `duck.js` draws a flat pool only in browsers with no WebGL 2.

Run `node --test tests/duck.test.mjs tests/water.test.mjs` for rules, privacy, scoring
and the water. Run `node tests/duck.cjs http://localhost:8787` with Playwright to swim, freeze,
guess, reveal and finish a match. Set `SHOTS` to a folder for
screenshots.

### Doodle Dash
The shared catalog and room form use assets/party/hub.css and the locally
hosted Lobster wordmark font (SIL OFL 1.1). Keep artwork
inside its game listing. Doodle Dash uses the comic styling in
assets/party/style.css, assets/party/doodle.css and the locally hosted Bangers font (SIL OFL 1.1).
Room links skip the catalog and prefill the room code.

Each of the 2–10 players joins from a separate phone. The lobby shows a short
theme description and prompt count for each pack. Mix packs
or add up to 50 custom prompts per room. Select one to three rounds, with one turn
per player per round. Include two more prompts than turns so the last
artist still has three choices. Built-in words have fixed tiers. Easy uses recognizable shapes, Medium
requires distinctive details, and Hard needs precise or combined clues.
Custom-only rooms rank the available words relative to each other, using
known ratings and estimating unfamiliar words by length and word count.

An eight-second rules intro names the first artist and counts down from three.
A pencil sketches while the artist chooses a prompt and tracks live strokes
on each screen. During each six-second reveal, each player can send one reaction
from their phone, even after a timeout. Reaction counts appear on all screens
and clear with the next drawing. They never change scores or the timer. Cheers from others count toward Crowd Favorite.
The TV ranks players by score. Each reveal shows points earned and position
changes for that turn. Score rows move from their previous positions.
Word choices, guesses, the timer, correct answers and awards animate.
A seven-second standings break separates rounds.
After the last reveal, a three-second countdown leads to the podium and full
results. Tied players share ranks and awards. Best Artist uses total drawing
points, Fastest Guesser uses typed solves excluding paused time, and Biggest
Comeback uses the largest rise from an earlier low position. Awards without
qualifying results are omitted. Play again keeps connected players and clears
scores and awards.

Artists pick Easy, Medium or Hard (9 seconds on Fast). Easy is selected
automatically at timeout. Guessers have 60 seconds and get a first-letter
hint halfway through. The first correct guess earns 100, 200 or 300 points.
The artist earns 75, 150 or 225 respectively. The timer and halfway hint
never reduce either payout. Speed only affects the Fastest Guesser award.
On a solve, each scorer gets 25 extra points per full 150 points behind the
pre-turn leader, capped at 100 for the guesser and 75 for the artist.
Best Artist uses base points.
Erase removes ink with its own remembered width (initially Huge). Pick any
color to resume drawing at the previous pen width. Undo also reverses erasing.

Strokes are stored in a fixed 800 by 600 space. `fitBoard` matches the bitmap
to the pixels the board covers, and `--board` in doodle.css sets its size.
Run `node tests/doodle.cjs http://localhost:8787` for the drawing’s size,
sharpness and accuracy on TVs and phones with a full room. Add a folder path
to save screenshots.

For a spoken answer, tap
“Someone got it” and select the player within 12 seconds. During selection
typed guesses are locked. Cancelling resumes the paused drawing timer. Typed guesses accept common plurals, articles and spelling variants.

Use `npx wrangler@4.162.0 dev` for local play. The site serves static assets
first. The Worker handles /party/create and /party/{code} using one SQLite
Durable Object per room with WebSockets and alarms. Rooms expire after two
hours. Keep the migration history when updating the Worker. The QR renderer
is qr-creator 1.0.0 (MIT), served locally from assets/party.

Run `node --test tests/packs.test.mjs` to check the word pool.
With Playwright and its Chromium browser installed, run
`node tests/party.cjs http://localhost:8787` against the local Worker.
This plays a two-phone match, checks reloads, drawing and scoring, then
checks automatic selection, hints and a missed turn in a rematch.

### Signal Lost

Four to ten phones join the shared
screen. Choose three rounds or a full rotation with one interceptor turn per player. A new round needs four connected players. Missing interceptors are deferred while connected players take their turns. Tap to check your secret on your phone. The crew sees
one answer, while the interceptor sees three candidates. Everyone sends
one clue in 45 seconds. After the simultaneous reveal, the crew votes and
the interceptor guesses in parallel for up to 60 seconds. Both tap to open
their ballot, so nobody nearby can tell the two apart. The result takes over
every screen for about six seconds. Tap to skip it.

Each correct vote or decode earns one point. Players who submitted clues
earn another point if their side wins the vote. Only a unique top vote
against the interceptor counts as a catch. Ties allow escape.

Run `node --test tests/signal.test.mjs` for rules and privacy checks and
`node tests/signal.cjs http://localhost:8787` for a three-round browser match.
`node tests/signal-room.cjs http://localhost:8787` fills a room of ten and
checks that the TV type stays large.

### Shared round games

Share the room link or QR code and join with the required number of
phones. The server runs the timers, seals submissions, computes scores
and sends each device its own view. The host advances between rounds except in Pinpoint.
Play again returns to the lobby with scores cleared.

| Game | Players | Rounds | Scoring |
| --- | --- | --- | --- |
| Most Likely | 3–16 | 8 or fewer | One point for picking a top vote recipient. Ties count with at least two votes per winner. Scores stay hidden until the end. Single-question games show only the award. |
| Punchline | 3–10 | 3 | Connected players write twice in each of two rounds for one point per vote. Everyone gets the same final prompt for two points per vote. Saved drafts play at timeout. An unopposed answer earns half the available votes, rounded up. |
| Double Agent | 4–12 | 3 | Solve for two points each or the Agent gets two. A correct vote earns one point. The Agent earns one for escaping. |
| Pinpoint | 3–12 | One or two per player | Guesses within 5, 10 or 20 marks earn 3, 2 or 1 point. The guide earns the rounded average of locked guesses and connected misses. |
| Mind Meld | 3–12 | 6 | One point per matching friend and one extra for unanimous answers. Matches ignore spacing, punctuation, accents, articles, case and common plurals. Round six doubles all points. |
| Bluff Bowl | 3–12 | 5 | Two points for finding or writing the truth, one per friend fooled. Duplicate bluffs share credit. Round five doubles all points. |

Double Agent draws from the easy and medium word packs. The Handler and hidden Agent see the word. Everyone else asks questions out loud while the Handler taps Yes, No or Maybe. After six answers the first letter appears. After twelve, the remaining time drops to at most 15 seconds. The Handler taps Solved as soon as someone guesses correctly. Otherwise questioning ends when the clock runs out. Everyone then has 30 seconds to vote. A tie lets the Agent escape. Losing the Handler during questions or the Agent before scoring skips the round after the reconnect window. Four connected players are needed for each new round. Run `node tests/agent.cjs http://localhost:8787` for a full-room match and replay.

Pinpoint defaults to Classic (65 scales, including 17 playful scenarios like explaining things to aliens) and one turn each. Hosts can pick Family, Friends, Couples or After Dark (24 scales each), and one or two turns per player. Each match uses distinct scales. Keep both endpoints on the same dimension so players can give examples anywhere between them.

Pinpoint shows separate Clue and Guess timers. The guide sees a private question with both endpoints and the target, and gives an example aloud (90 seconds on Fast). Tapping Clue given starts a fresh 45-second guessing timer. A missed clue skips the round. Everyone else has 45 seconds to lock in a private guess on a 0–100 dial. Only the guide sees the target until the reveal. A locked guess still counts after a disconnect. An offline player without a guess is excluded from the average. Players drag or tap the dial, use the arrow keys, or fine-tune with the minus and plus buttons. The dial wraps a real range input (`#dial`). On the reveal, each guess is marked exactly on the scale in seat order, with its number on the rim (equal guesses share one label, a colored slice per player), a needle sweeps to the target, then the closest guess and standings appear. The standings include each guess and its distance. Nothing may hint at the target before the needle lands, including the page’s rings, which light up for a bullseye. The winner’s color and score then fill the middle. `beats()` in pinpoint.mjs times the reveal, about 4 to 6 seconds depending on the number of guesses. The next round starts 5.5 seconds after the standings appear (scaled by the game pace) or four seconds after a skipped clue. Final standings remain until the host chooses Play again. Scales and scoring live in pinpoint.mjs.

Most Likely starts on Family. The host can switch to Friends, Savage,
Couples, After Dark or a custom pack. Finish “Who’s most likely to…”
once per line. Each game draws up to eight unique prompts. Top picks share
the prompt’s award (People’s Choice for custom prompts). Reports omit
vote totals and individual ballots. The final ceremony lists the awards. Scores appear only in multi-question games.

Round handling lives in rounds.mjs. Most Likely prompts and awards are in awards.mjs, Mind Meld prompts in social.mjs,
comedy prompts in punch.mjs, and trivia with sources and answer aliases
in bluff.mjs and trivia-extra.mjs. Run `node --test tests/*.test.mjs` for rules, permissions
and privacy. Run `node tests/rounds.cjs http://localhost:8787` with
Playwright and Chromium for all five matches, phone reloads and rematches.

The build generates a same-host sitemap and robots.txt, game metadata from the public cards and a read-only catalog fallback. Run `node build.mjs && node --test tests/discovery.test.mjs` when changing public URLs.
