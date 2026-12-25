import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Run after node build.mjs to check the files Cloudflare serves.
const read = path => readFileSync('dist/' + path, 'utf8');
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('sitemap lists canonical public pages and every party game once', () => {
  assert.equal(read('robots.txt').trim(), 'Sitemap: https://jumbify.com/sitemap.xml');
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.equal(new Set(urls).size, urls.length);
  const cards = read('partygames.html').match(/<article data-game=/g);
  assert.equal(urls.length, 8 + cards.length);
  for (const url of urls) {
    const { pathname } = new URL(url);
    const file = pathname === '/' ? 'index' : pathname === '/store' ? 'store/index' : pathname.slice(1);
    const html = read(file + '.html');
    assert.equal(html.match(/rel="canonical"/g).length, 1);
    assert.ok(html.includes('rel="canonical" href="' + url + '"'));
    if (pathname.startsWith('/partygames/')) {
      const game = schema(html);
      assert.equal(game.url, url);
      assert.ok(html.includes('<h1>' + game.name + '</h1>'));
      assert.ok(html.includes('content="' + game.description + '"'));
    }
  }
});

test('publisher identity and catalog fallback match the public content', () => {
  const [publisher, site] = schema(read('index.html'))['@graph'];
  assert.equal(publisher['@id'], site.publisher['@id']);
  const fallback = read('store/index.html').split('<noscript>')[1].split('</noscript>')[0];
  for (const p of JSON.parse(read('store/products.json')).products) {
    assert.ok(fallback.replaceAll('&amp;', '&').includes(p.name));
  }
});
