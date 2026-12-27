# Party game themes

Each game has one idea, carried from the lobby to the winner. Put the fun where the room is watching: reveals, scoring, near misses and wins. Keep reading, typing, drawing and guessing screens calm. When fun and usefulness clash, usefulness wins.

All eleven are built. Pinpoint (`assets/party/pinpoint.js` and `pinpoint.css`) is a good example of a game that draws its own screens and stages a reveal.

## The eleven worlds

| Game | World | Backdrop, light / dark | Display type | Shape and texture | Motif | Signature motion |
| --- | --- | --- | --- | --- | --- | --- |
| Odd Duck | A pool full of rubber ducks | Sunny yellow `#ffe066` / deep pool `#0d4f6e`, bubbles | Rounded (`ui-rounded`, Arial Rounded) | Round, bubbly, white tub rims | Rubber duck | The tub fills, then drains |
| Doodle Dash | A comic being drawn | Cream `#fff7db` / ink `#17152d`, ray lines | Bangers with offset ink | Halftone, thick outlines | Pencil and speech burst | Printed strip sweeps across |
| Knockout | Floodlit bumper arena | Lime `#d2f56e` / black `#0b0c14`, one slant | Bangers, very large | Hard slanted edges, no texture | Bumper bots | Slam in from the side, then recoil |
| Signal Lost | A radio picking up a spy | Steel `#b9cbd6` / midnight `#071127`, scanlines | Wide caps, monospace words | Thin lines, square corners, dark glass | Waveform and dial | Static, then tune in |
| Most Likely | A silly awards night | Bubblegum `#ffacd4` / berry `#2a0f21`, candy stripes | Lobster | Ribbons, scallops | Award sash | Sash unrolls across the name |
| Punchline | A comedy club | Velvet `#f3a596` / `#3a0617`, curtain folds | Bangers in marquee caps | Bulb borders | Curtain and microphone | Curtain parts, spotlight lands |
| Double Agent | An interrogation, typed into a spy’s case file | Manila `#e6cf9c` / olive black `#1d1f14`, folder flap. Black bars close in from the sides for the last 30 seconds | Typewriter (`ui-monospace`, Courier) | Paper, clips, black bars | Case file | Stamp thumps down, black tape peels back |
| Pinpoint | A target dial | Teal `#5ed8c0` / petrol `#08312f`, target | Italic 1000 `system-ui` | Circles only | Bullseye and scale | Guesses mark the scale, a needle sweeps, rings ripple out |
| Mind Meld | Two minds becoming one | Violet `#c4b2ff` / purple `#2a1057`, mint and pink glow | Georgia italic | Soft blobs that overlap | Two heads | Two shapes drift together and merge |
| Bluff Bowl | Trivia as a big match | Turf `#9bd67a` / `#16350f`, yard lines | Georgia caps | Double rules, pennants | Trophy in sunglasses | Scoreboard tiles flip |
| Short Fuse | A bomb in your hands | Orange `#ff9a3d` / burnt `#2b1206`, heat from below | Bangers, stenciled | Scorch marks, hazard tape | The bomb | Spark runs along a fuse, then a burst |

## Reveal and winner

| Game | Reveal | Winner |
| --- | --- | --- |
| Odd Duck | Done: every player’s duck shows its color and name in the pool | Done: the winning duck floats up in a crown |
| Doodle Dash | Done: POW burst, points stamped on, rows trade places | Done: podium and paper confetti. The only game with confetti |
| Knockout | Done: every bot knocked out is flung up at the room and off the screen, the last one over the transition | Done: the winning bot fills the screen under a floodlight |
| Signal Lost | Done: the interceptor takes over every screen. The dial seeks past names and stops, the wave spikes or flatlines, then mint (caught) or orange (escaped) floods the room | Done: every line locks to one clean wave under a huge name |
| Most Likely | Done: a sash unrolls over the pick, then the award title | Done: the sash goes on the winner’s name with a crown |
| Punchline | Done: lights drop, votes fill, the spotlight swings to the winner. A clean sweep gets the bulbs chasing | Done: curtain call, the curtain parts on the name |
| Double Agent | Done: tape peels off the word’s first letter, then off the word. A black bar slides off the Agent’s name and photo, CAUGHT or ESCAPED is stamped, and cell bars drop or the Agent slips out of the photo | Done: the file closes and the winner’s name is stamped on the cover |
| Pinpoint | Done: each guess is marked exactly on a giant dial, one at a time, with its number on the rim, a needle sweeps up, back and onto the answer, and the scoring wedge fans open. A bullseye lights the rings across the whole screen | Done: the board turns into a lit target and the winner’s color and score fill the middle. Tied winners share it |
| Mind Meld | Done: matching answers drift together and fuse. A full meld merges the backdrop too | Done: the two heads merge around the name |
| Bluff Bowl | Done: bluffs flip over one by one, the truth last | Done: the trophy drops in and its sunglasses slide on |
| Short Fuse | Done: the burst, a scorch mark, a heart going out, then the seats trade places | Done: the last fuse fizzles out beside the survivor and the page turns gold |

## Overlap check

Compared in pairs after redrawing all of them in both appearances. No two share a dominant color, motif or signature motion. These rules keep it that way:

- **Rings belong to Pinpoint.** No darts: what each player chose must be readable at a glance. Its rounds have no card: the dial’s rings carry on across the page. Signal Lost’s cover has a radar, but its screens use scanlines and a waveform.
- **Rays belong to Doodle Dash**, slanted stripes to Most Likely. Knockout uses a single slant and Short Fuse uses heat, not the rays on their covers.
- **Purple belongs to Mind Meld.** Doodle Dash’s dark page is ink navy. Knockout keeps an indigo arena floor and headings, on a lime or black page.
- **Yellow and water belong to Odd Duck.** Short Fuse only turns gold for its survivor.
- **Stamps:** Doodle Dash stamps points in ink. Double Agent’s are bordered rubber stamps, for the Handler’s answers and the verdict.
- **Bangers** is shared by Doodle Dash, Knockout, Punchline and Short Fuse, as on their covers. Tell them apart by treatment: offset ink, plain and huge, marquee caps, stencil.

## Where things go

Each game has its own stylesheet, loaded last: `doodle`, `knockout`, `signal`, `likely`, `punch`, `agent`, `pinpoint`, `meld`, `bluff`, `fuse` and `duck`. Work there and in the game’s own script. Its body hook is `[data-mode="…"]`, or `.doodle`, `.arcade`, `.signal`, `.fuse` or `.odd`. Set `--day`, `--night` and `--night-panel` for the backdrop, `--theme` and `--pop` for the two accents. `style.css`, `screens.css`, `rounds.css`, `appearance.css` and `motion.css` are shared. They are plain on purpose, so add character in the game’s file.

Only things you can press look raised. Avoid pills, badges and boxes around plain text.

## The motion kit

`motion.js` and `motion.css` already run in every game. Theme them with variables on the body hook:

| Moment | How to theme it |
| --- | --- |
| New screen | `--enter` keyframes, `--enter-time` (200 ms on phones, 320 ms on a TV) |
| Across the whole screen | Style `.wipe`. It appears on each scene change and leaves when its animation ends |
| Behind everything | Style `.backdrop`, five empty `<i>`. It replays on each scene change |
| Player joins, locks in | `--join`, `--lock` keyframes |
| Last ten seconds | `--beat` keyframes, once a second. Use `none` where time isn’t pressing |
| Points earned | `--gain` keyframes for `.gain` |
| Totals and rank changes | `tally()` counts up, then slides rows from the old order to the new |
| Winner | `--win` keyframes for `.winner`, `--win-at` for the delay |

The how-to-play demo is the exception. It keeps its own dark screen on top of the game’s backdrop, because its artwork is drawn for one.

Players have a color in `--seat` on lobby names, rosters and standings.

A room redraws whenever anything changes, so a beat must never start again. Every screen carries `--since`, a negative delay equal to its age. Write `animation: name 400ms calc(200ms + var(--since)) backwards` and redraws carry on where they were, while a reload shows the finished result.

- Animate `transform` and `opacity`. Never delay input, move focus or change a timer.
- Don’t grow past the box or slide out of the panel. The TV sizes its type by what fits.
- Nothing may hint at an answer early. That includes a backdrop that looks different before a big moment.
- Animations play in full whatever the device’s motion setting, like the rest of the site.

Check with `node tests/motion.cjs http://localhost:8787`.
