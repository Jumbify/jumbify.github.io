import { readFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const file of ['assets', 'images', 'store', 'ads.txt', 'index.html', 'about.html', 'partygames.html',
  'contact.html', 'privacy.html', 'refunds.html', 'terms.html']) {
  cpSync(file, 'dist/' + file, { recursive: true });
}
writeFileSync('dist/_redirects', `
/meadowknight https://games.jumbify.com/meadowknight/ 307
/meadowknight/ https://games.jumbify.com/meadowknight/ 307
/miniboss https://games.jumbify.com/meadowknight/ 307
/miniboss/ https://games.jumbify.com/meadowknight/ 307
/leyline https://games.jumbify.com/leyline/ 307
/leyline/ https://games.jumbify.com/leyline/ 307
/purchases /refunds 308
/privacy-policy /privacy 308
`);

// Preserve the same controls and game IDs on the catalog and individual pages.
const catalog = readFileSync('partygames.html', 'utf8');
mkdirSync('dist/partygames');
const links = [
  ...catalog.matchAll(
    /<h2>\s*<a href="\/partygames\/([a-z-]+)">([^<]+)<\/a>\s*<\/h2>/g,
  ),
];
if (
  new Set(links.map(([, slug]) => slug)).size !==
  catalog.split('<article ').length - 1
)
  throw new Error('Each party game needs a unique page link');
for (const [, slug, name] of links) {
  const page = catalog
    .replace('<body>', '<body data-page="' + slug + '">')
    .replace('<title>Party Games', '<title>' + name + ' · Party Games')
    .replace('<h1>Party Games</h1>', '<h1>' + name + '</h1>')
    .replace('Host a party game', 'Host ' + name)
    .replace(/<article data-game="[^"]+">[\s\S]*?<\/article>/g, (card) =>
      card.includes('/partygames/' + slug + '"')
        ? card
        : card.replace('<article ', '<article hidden '),
    );
  writeFileSync('dist/partygames/' + slug + '.html', page);
}
