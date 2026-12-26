// Vérifie dans dist/ que chaque lien interne, image et ancre existe.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

const base = (process.env.BASE_PATH || '/').replace(/\/$/, '');
const pages = (await readdir('dist', { recursive: true })).filter((f) => f.endsWith('.html') && !f.startsWith('admin'));
const html = new Map(pages.map((p) => [join('dist', p), readFileSync(join('dist', p), 'utf8')]));
const erreurs = new Set();
for (const [page, contenu] of html) {
  for (const [, attribut] of contenu.matchAll(/\s(?:href|src|action)="([^"]+)"/g)) {
    const lien = attribut.replaceAll('&amp;', '&');
    if (/^(https?:|mailto:|tel:|data:)/.test(lien)) continue;
    const [chemin, ancre] = lien.split('#');
    if (chemin && !chemin.startsWith(`${base}/`)) { erreurs.add(`${page} : lien hors du site « ${lien} »`); continue; }
    let cible = chemin ? join('dist', decodeURI(chemin.slice(base.length)).split('?')[0]) : page;
    if (existsSync(cible) && statSync(cible).isDirectory()) cible = join(cible, 'index.html');
    if (!existsSync(cible)) erreurs.add(`${page} : cible absente « ${lien} »`);
    else if (ancre && html.has(cible) && !html.get(cible).includes(`id="${ancre}"`)) erreurs.add(`${page} : ancre absente « ${lien} »`);
  }
}
const redirections = [...readFileSync('public/.htaccess', 'utf8').matchAll(/^RewriteRule \S+ (\/[a-z0-9/-]*\/) \[/gm)].map((m) => m[1]);
for (const r of redirections) if (!existsSync(join('dist', r, 'index.html'))) erreurs.add(`.htaccess : redirection vers une page absente « ${r} »`);
if (erreurs.size) {
  console.error([...erreurs].join('\n'));
  process.exit(1);
}
console.log(`${html.size} pages et ${redirections.length} redirections vérifiées, aucun lien cassé.`);
