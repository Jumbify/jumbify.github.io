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

Open /partygames on the shared screen and host Doodle Dash. Each of the
2–10 players joins from a separate phone. Combine themed packs or add up
to 50 custom prompts per room. Select one to three rounds, with one turn
per player per round. The pool must have a distinct prompt for every turn.
Artists have 12 seconds to pick from up to three prompts before the first
is selected automatically. Each player draws for up to 60 seconds, and
guessers get a first-letter hint halfway through. First correct guess earns 100 points and the artist gets 50.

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
