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
writeFileSync('dist/partygames.html', catalog.replace('</head>',
  '<link rel="canonical" href="https://jumbify.com/partygames" /></head>'));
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
  const path = '/partygames/' + slug;
  const card = catalog.slice(catalog.indexOf('href="' + path + '"')).split('</article>')[0];
  const description = card.match(/<p>([\s\S]*?)<\/p>/)[1].trim().replace(/\s+/g, ' ');
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'VideoGame', name, description,
    url: 'https://jumbify.com' + path, gamePlatform: 'Web browser',
    publisher: { '@type': 'Organization', name: 'Jumbify', url: 'https://jumbify.com/' },
  }).replaceAll('<', '\\u003c');
  const page = catalog
    .replace('</head>', `<link rel="canonical" href="https://jumbify.com${path}" />
    <script type="application/ld+json">${schema}</script></head>`)
    .replace('Play together with a TV, on phones only, or online from any phone or computer.', () => description.replaceAll('"', '&quot;'))
    .replace('<body>', '<body data-page="' + slug + '">')
    .replace('<title>Party Games', '<title>' + name + ' · Party Games')
    .replace('<h1>Party Games</h1>', '<h1>' + name + '</h1>')
    .replace('<li>Pick a game together</li>', '<li>Play ' + name + '</li>')
    .replace(/<article data-game="[^"]+">[\s\S]*?<\/article>/g, (card) =>
      card.includes('/partygames/' + slug + '"')
        ? card
        : card.replace('<article ', '<article hidden '),
    );
  writeFileSync('dist/partygames/' + slug + '.html', page);
}

// Render the same product text for visitors without JavaScript. Keep ordering,
// live availability and purchase controls in the existing catalog client.
const store = readFileSync('store/index.html', 'utf8');
const { products } = JSON.parse(readFileSync('store/products.json', 'utf8'));
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const preview = products.map(product =>
  `<article><h2>${escape(product.name)}</h2><p>${escape(product.description)}</p></article>`).join('');
writeFileSync('dist/store/index.html', store
  .replace('<noscript>', () => '<noscript><style>#catalog {display:none}</style>' + preview)
  .replace('see the collection and purchase options', 'see interactive previews and purchase options')
  .replace('</head>', '<link rel="preload" as="fetch" href="/store/products.json" crossorigin /></head>'));

const paths = ['/', '/about', '/contact', '/store', '/privacy', '/refunds', '/terms', '/partygames',
  ...links.map(([, slug]) => '/partygames/' + slug)];
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => '  <url><loc>https://jumbify.com' + path + '</loc></url>').join('\n')}
</urlset>
`);
writeFileSync('dist/robots.txt', 'Sitemap: https://jumbify.com/sitemap.xml\n');
