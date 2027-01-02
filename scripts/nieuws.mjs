// Zet content/nieuws/*.md om naar webpagina's, RSS en sitemap. Gebruik: node scripts/nieuws.mjs
import { readdir, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { paginas } from './paginas.mjs';
import { metVersie } from './versie.mjs';
import { VOET } from './voet.mjs';
const wortel = new URL('../', import.meta.url), SITE = 'https://www.kleiduif.be/';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const veilig = u => /^(https?:\/\/|\/|mailto:|\.\.\/)/i.test(u) ? u : '#';
const inl = s => esc(s)
  .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img src="${veilig(u)}" alt="${a}" loading="lazy">`)
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${veilig(u)}">${t}</a>`)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const md = t => t.trim().split(/\r?\n\s*\r?\n/).map(b => {
  const r = b.split(/\r?\n/), h = b.match(/^(#{2,3})\s+(.+)/);
  if (h) return `<h${h[1].length}>${inl(h[2])}</h${h[1].length}>`;
  if (r.every(x => /^[-*]\s/.test(x))) return `<ul>${r.map(x => `<li>${inl(x.slice(2))}</li>`).join('')}</ul>`;
  if (r.every(x => /^\d+\.\s/.test(x))) return `<ol>${r.map(x => `<li>${inl(x.replace(/^\d+\.\s/, ''))}</li>`).join('')}</ol>`;
  if (r.every(x => x.startsWith('> '))) return `<blockquote>${inl(r.map(x => x.slice(2)).join(' '))}</blockquote>`;
  return `<p>${inl(r.join(' '))}</p>`;
}).join('\n');
const datum = d => new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00'));

const map = new URL('content/nieuws/', wortel), uit = [];
for (const f of (await readdir(map)).filter(f => f.endsWith('.md'))) {
  const [, kop, tekst] = (await readFile(new URL(f, map), 'utf8')).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/) ?? [];
  if (!kop) { console.log(`::warning::${f}: het blok tussen --- ontbreekt, overgeslagen`); continue; }
  const m = Object.fromEntries(kop.split(/\r?\n/).filter(x => x.includes(':')).map(x => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]));
  if (m.concept === 'ja') continue;
  if (!m.titel || !/^\d{4}-\d\d-\d\d$/.test(m.datum ?? '')) { console.log(`::warning::${f}: titel of datum klopt niet, overgeslagen`); continue; }
  const slug = f.slice(0, -3).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  uit.push({ slug, titel: m.titel, datum: m.datum, intro: m.intro ?? '', beeld: m.beeld, html: md(tekst) });
}
uit.sort((a, b) => b.datum.localeCompare(a.datum));
await rm(new URL('nieuws/', wortel), { recursive: true, force: true }); await mkdir(new URL('nieuws/', wortel));
for (const a of uit) await writeFile(new URL(`nieuws/${a.slug}.html`, wortel), metVersie(`<!DOCTYPE html>
<html lang="nl-BE"><head><meta charset="utf-8"><title>${esc(a.titel)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' https://gateway.umami.is; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="description" content="${esc(a.intro)}"><link rel="canonical" href="${SITE}nieuws/${a.slug}.html">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(a.titel)}"><meta property="og:description" content="${esc(a.intro)}">
<meta property="og:image" content="${a.beeld ? new URL(a.beeld, SITE) : SITE + 'merk/deelbeeld.jpg'}">
<link rel="icon" href="../favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/merk/icoon-180.png"><link rel="manifest" href="/merk/app.webmanifest"><meta name="apple-mobile-web-app-title" content="Kleiduif.be"><link rel="stylesheet" href="../css/site.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.titel, description: a.intro, datePublished: a.datum, inLanguage: 'nl-BE', image: a.beeld ? String(new URL(a.beeld, SITE)) : SITE + 'merk/deelbeeld.jpg', mainEntityOfPage: `${SITE}nieuws/${a.slug}.html`, author: { '@type': 'Organization', name: 'Kleiduif.be', url: SITE }, publisher: { '@type': 'Organization', name: 'Kleiduif.be', url: SITE } }).replace(/</g, '\\u003c')}</script></head>
<body><header class="top"><a class="merk" href="../index.html"><img src="../merk/logo.svg" alt="" width="52" height="52">Kleiduif.be</a><a href="../index.html#nieuws">Al het nieuws</a></header>
<main class="band"><article class="artikel"><time datetime="${a.datum}">${datum(a.datum)}</time><h1>${esc(a.titel)}</h1><p class="intro-art">${esc(a.intro)}</p>${a.beeld ? `<img src="${esc('../' + a.beeld)}" alt="">` : ''}
${a.html}
<p class="deel"><a class="knop" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${SITE}nieuws/${a.slug}.html`)}">Deel op Facebook</a></p></article></main>${VOET}<script type="module" src="../js/meting.js"></script><script type="module" src="../js/app.js"></script><script type="module" src="../js/scores.js"></script></body></html>
`));
await writeFile(new URL('data/nieuws.json', wortel), JSON.stringify(uit.map(({ html, ...r }) => r), null, 1) + '\n');
await writeFile(new URL('nieuws.xml', wortel), `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Kleiduif.be nieuws</title><link>${SITE}</link><description>Nieuws over kleiduifschieten</description>${uit.map(a => `<item><title>${esc(a.titel)}</title><link>${SITE}nieuws/${a.slug}.html</link><guid>${SITE}nieuws/${a.slug}.html</guid><pubDate>${new Date(a.datum + 'T08:00:00Z').toUTCString()}</pubDate><description>${esc(a.intro)}</description></item>`).join('')}</channel></rss>\n`);
const extra = await paginas();
await writeFile(new URL('sitemap.xml', wortel), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}</loc></url>${extra.map(p => `<url><loc>${SITE.slice(0, -1)}${p}</loc></url>`).join('')}${uit.map(a => `<url><loc>${SITE}nieuws/${a.slug}.html</loc><lastmod>${a.datum}</lastmod></url>`).join('')}</urlset>\n`);
console.log(`${uit.length} nieuwsartikel(s)`);
