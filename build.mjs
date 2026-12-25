import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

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
