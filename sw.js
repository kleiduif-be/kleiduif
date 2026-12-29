// Ontvangt meldingen van Kleiduif.be en toont ze. Bewaart geen pagina's, zodat je altijd de nieuwste kalender ziet.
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
