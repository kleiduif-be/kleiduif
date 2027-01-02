// Ontvangt meldingen van Kleiduif.be en toont ze. Wie scores bijhoudt, kan de app ook zonder internet openen.
const TEL = 'kleiduif-meldingen', geheugen = () => caches.open(TEL);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function laatste() { // de melding kwam leeg aan: vraag op wat er nieuw is
  const { url } = await (await fetch('/data/formulier.json')).json();
  return (await fetch(url + '?melding=1')).json();
}
async function tel(erbij) {
  const c = await geheugen(), n = Number(await (await c.match('/aantal'))?.text() ?? 0) + erbij;
  await c.put('/aantal', new Response(String(n)));
  if (n > 0) await self.navigator.setAppBadge?.(n);
}

// ----- Zonder internet -----
// Enkel actief als js/scores.js deze bewaarplaats aanmaakte. Altijd eerst het internet, zodat je de nieuwste kalender ziet.
// Antwoordt het internet niet of te traag, dan komt de laatst bewaarde versie.
const OFFLINE = 'kleiduif-offline', TRAAG = 3000;
let traagTot = 0; // ging het net te traag, wacht dan een minuut lang niet opnieuw zo lang op elk bestand
const GEEN = `<!doctype html><html lang="nl-BE"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Geen internet</title><style>body{margin:0;min-height:100vh;box-sizing:border-box;padding:80px 24px;background:#0d2a22;color:#fff;font:18px/1.5 system-ui,sans-serif}h1{font-size:34px;line-height:1.1}a{display:inline-block;margin-top:16px;padding:14px 24px;border-radius:6px;background:#ff6a13;color:#14100d;text-decoration:none}</style><h1>Je hebt geen internet</h1><p>Deze pagina is niet bewaard op je toestel. Je scores kan je wel gewoon invullen.</p><a href="/">Naar de startpagina</a>`;
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), pagina = r.mode === 'navigate';
  if (r.method !== 'GET' || u.origin !== self.location.origin || r.headers.has('range')) return;
  if (!pagina && (!/^\/(css|js|fonts|merk|beeld|data)\//.test(u.pathname) || /^\/data\/(posters|affiches)\//.test(u.pathname))) return;
  e.respondWith(haal(e, r, u, pagina));
});
async function haal(e, r, u, pagina) {
  if (!await caches.has(OFFLINE).catch(() => false)) return fetch(r);
  const code = /^\/(css|js)\//.test(u.pathname), sleutel = u.origin + u.pathname + (code ? u.search : ''), c = await caches.open(OFFLINE), oud = await c.match(sleutel);
  if (oud && code && u.search) return oud; // een versienummer hoort altijd bij dezelfde inhoud
  // Een pagina altijd navragen, anders kan de browser nog tien minuten een oude tonen
  const net = (pagina ? fetch(r.url, { cache: 'no-cache', redirect: 'manual', credentials: 'same-origin' }) : fetch(r)).then(async a => {
    if (a.ok && a.type === 'basic' && !a.redirected) {
      await c.put(sleutel, a.clone()).catch(() => {});
      if (code) for (const k of await c.keys()) { const v = new URL(k.url); if (v.pathname === u.pathname && v.search !== u.search) await c.delete(k); }
    }
    return a;
  });
  e.waitUntil(net.catch(() => {}));
  const reserve = oud ?? (code ? await c.match(sleutel, { ignoreSearch: true }) : null);
  if (!reserve) { try { return await net; } catch { return pagina ? new Response(GEEN, { headers: { 'Content-Type': 'text/html;charset=utf-8' } }) : Response.error(); } }
  let klok;
  const a = await Promise.race([net.catch(() => null), new Promise(ok => { klok = setTimeout(() => { traagTot = Date.now() + 6e4; ok(null); }, Date.now() < traagTot ? 400 : TRAAG); })]);
  clearTimeout(klok);
  return a && a.status < 500 ? a : reserve;
}
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = null;
  try { m = e.data ? e.data.json() : await laatste(); } catch { /* dan de algemene tekst */ }
  const url = /^\/(?!\/)/.test(m?.url ?? '') ? m.url : '/#agenda', aantal = Number.isInteger(m?.aantal) ? m.aantal : 1;
  const route = /^https:\/\/www\.google\.com\/maps\/dir\/\?/.test(m?.route ?? '') ? m.route : ''; // een knop, waar het toestel dat kan tonen
  await self.registration.showNotification(m?.titel || 'Nieuw in de schietkalender', {
    body: m?.tekst || 'Tik om de kalender te bekijken.', icon: '/merk/icoon-192.png', badge: '/merk/melding-96.png', lang: 'nl-BE', tag: (m?.titel || 'nieuw') + url, data: { url, route },
    ...(route && { actions: [{ action: 'route', title: 'Route' }] })
  });
  const open = (await self.clients.matchAll({ type: 'window' })).some(c => c.visibilityState === 'visible');
  if (aantal > 0 && !open) await tel(aantal).catch(() => {});
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'route' && e.notification.data?.route) { e.waitUntil(self.clients.openWindow(e.notification.data.route)); return; }
  const url = new URL(e.notification.data?.url ?? '/#agenda', self.location.origin).href;
  e.waitUntil((async () => {
    await geheugen().then(c => c.delete('/aantal')).catch(() => {});
    await self.navigator.clearAppBadge?.().catch(() => {});
    const venster = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (!venster) return self.clients.openWindow(url);
    const w = await venster.focus().catch(() => venster);
    // Vraag de open pagina om door te gaan. Ze weigert als je net een schieting aan het invullen bent.
    const antwoord = await new Promise(ok => { const k = new MessageChannel(); k.port1.onmessage = b => ok(b.data); w.postMessage({ ga: url }, [k.port2]); setTimeout(ok, 1500, 'stil'); });
    if (antwoord === 'stil') await w.navigate(url).catch(() => self.clients.openWindow(url));
  })());
});
