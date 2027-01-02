// Geeft css en js een versienummer op basis van hun inhoud, zodat bezoekers nooit oud en nieuw door elkaar krijgen.
// Na een wijziging in css/ of js/ eenmaal uitvoeren: node scripts/versie.mjs (past index.html, 404.html en privacy.html aan).
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const wortel = new URL('../', import.meta.url), v = {};
for (const n of ['css/site.css', 'js/site.js', 'js/deel.js', 'js/meting.js', 'js/app.js', 'js/scores.js'])
  v[n] = createHash('sha256').update((await readFile(new URL(n, wortel), 'utf8')).replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
export const metVersie = html => html.replace(/((?:href|src)="(?:\.\.\/|\/)?)((?:css|js)\/[a-z]+\.(?:css|js))(?:\?v=\w*)?"/g, (heel, voor, n) => v[n] ? `${voor}${n}?v=${v[n]}"` : heel);
if (process.argv[1]?.endsWith('versie.mjs')) for (const n of ['index.html', '404.html', 'privacy.html']) {
  const u = new URL(n, wortel), oud = await readFile(u, 'utf8'), nieuw = metVersie(oud);
  if (nieuw !== oud) await writeFile(u, nieuw);
}
