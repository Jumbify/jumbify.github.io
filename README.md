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
