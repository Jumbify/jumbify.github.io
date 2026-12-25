# Jumbify Website

Shared pages for Jumbify, Leyline and Wordhenge live at /about, /privacy, /terms, /refunds and /contact. Edit the corresponding HTML files here. Cloudflare serves extensionless URLs. Keep the game links and legacy redirects pointed to these paths.

## Hosting

Merging to main publishes the allowlisted site files to Cloudflare Workers Static Assets
and updates the www redirect Worker. GitHub Actions needs a CLOUDFLARE_API_TOKEN
secret with Workers Scripts write access. DNS and routes are managed separately.
Keep jumbify.com/* on jumbify-site and www.jumbify.com/* on jumbify-www.

Run `node build.mjs` to prepare dist. For a manual release from a clean main
checkout, use `npx wrangler@4.162.0 deploy -c wrangler.jsonc` and repeat with
`-c www.jsonc`. Check /store, /ads.txt, the information pages and game redirects.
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

Open /partygames on the shared screen. Select a game title to share its
page, or choose Host game to start immediately. The build generates
/partygames/doodle-dash, /partygames/signal-lost, /partygames/most-likely,
/partygames/punchline, /partygames/mind-meld and /partygames/bluff-bowl.
Both game pages and the catalog accept ?room= links.
Phones retry dropped connections with their original seat token. After
12 seconds away, a phone no longer holds up other players' submissions.
Run `node tests/pages.cjs http://localhost:8787` for page and reconnect checks.

### Doodle Dash
The shared catalog and room form use assets/party/hub.css and the locally
hosted Lobster wordmark font (SIL OFL 1.1). Keep artwork
inside its game listing. Doodle Dash uses the comic styling in
assets/party/style.css and the locally hosted Bangers font (SIL OFL 1.1).
Room links skip the catalog and prefill the room code.

Each of the 2–10 players joins from a separate phone. Combine themed packs
or add up to 50 custom prompts per room. Select one to three rounds, with one turn
per player per round. Include two more prompts than turns so the last
artist still has three choices. Built-in words have fixed tiers. Easy uses recognizable shapes, Medium
requires distinctive details, and Hard needs precise or combined clues.
Custom-only rooms rank the available words relative to each other, using
known ratings and estimating unfamiliar words by length and word count.

Artists have 12 seconds to pick Easy, Medium or Hard. Easy is selected
automatically at timeout. Guessers have 60 seconds and get a first-letter
hint halfway through. The first correct guess earns 100, 200 or 300 points.
The artist earns 50, 100 or 150 respectively. For a spoken answer, tap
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

Select the second game on /partygames. Four to ten phones join the shared
screen. Choose three rounds or a full rotation with one interceptor turn per player. Tap to check your secret on your phone. The crew sees
one answer, while the interceptor sees three candidates. Everyone sends
one clue in 45 seconds. After the simultaneous reveal, the crew votes and
the interceptor guesses in parallel for up to 60 seconds.

Each correct vote or decode earns one point. Players who submitted clues
earn another point if their side wins the vote. Only a unique top vote
against the interceptor counts as a catch. Ties allow escape.

Run `node --test tests/signal.test.mjs` for rules and privacy checks and
`node tests/signal.cjs http://localhost:8787` for a three-round browser match.

### Shared round games

Choose a game on the TV and scan the room QR code with at least three
phones. The server runs the timers, seals submissions, computes scores
and sends each device its own view. The host advances between rounds.
Play again returns to the lobby with scores cleared.

| Game | Players | Rounds | Scoring |
| --- | --- | --- | --- |
| Most Likely | 3–16 | 8 or fewer | One point for picking a top vote recipient. Ties count with at least two votes per winner. Scores stay hidden until the end. |
| Punchline | 3–10 | 2 | Each player writes twice. Each audience vote earns one point. Saved drafts play at timeout. An unopposed answer earns half the available votes, rounded up. |
| Mind Meld | 3–12 | 6 | One point per matching friend and one extra for unanimous answers. Matches ignore spacing, punctuation, accents, articles, case and common plurals. |
| Bluff Bowl | 3–12 | 5 | Two points for finding or writing the truth, one per friend fooled. Duplicate bluffs share credit. |

Most Likely starts on Family. The host can switch to Friends, Savage,
Couples, After Dark or a custom pack. Finish “Who’s most likely to…”
once per line. Each game draws up to eight unique prompts.

Round handling lives in rounds.mjs. Social prompts are in social.mjs,
comedy prompts in punch.mjs, and trivia with sources and answer aliases
in bluff.mjs and trivia-extra.mjs. Run `node --test tests/*.test.mjs` for rules, permissions
and privacy. Run `node tests/rounds.cjs http://localhost:8787` with
Playwright and Chromium for all four matches, phone reloads and rematches.
