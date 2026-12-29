// Telt bezoeken bij Umami, zonder cookies en zonder vreemd script. Zolang data/statistiek.json leeg is, gebeurt er niets.
// Verstuurt enkel: welke pagina, van welke site je komt en welke knop je gebruikt. Nooit wat iemand invult.
const ADRES = 'https://gateway.umami.is/api/send';
const lees = k => { try { return localStorage.getItem(k); } catch { return null; } };
const hash = location.hash;
if (hash === '#niet-tellen' || hash === '#wel-tellen') { // jezelf of dit toestel uitsluiten
  const uit = hash === '#niet-tellen';
  try { uit ? localStorage.setItem('niet-tellen', '1') : localStorage.removeItem('niet-tellen'); } catch { /* geen opslag */ }
  const p = document.createElement('p'); p.className = 'telmelding'; p.setAttribute('role', 'status');
  p.textContent = uit ? 'Dit toestel wordt niet meer meegeteld.' : 'Dit toestel wordt weer meegeteld.';
  document.body.append(p); setTimeout(() => p.remove(), 7000); history.replaceState(null, '', location.pathname);
}
// Kwam je via een gedeelde schieting? Onthoud hoe, en maak het adres weer schoon.
const via = { whatsapp: 'WhatsApp', facebook: 'Facebook', link: 'Gekopieerde link', gsm: 'Deelmenu gsm', affiche: 'QR-code op affiche' }[new URLSearchParams(location.search).get('via')];
if (via) history.replaceState(null, '', location.pathname + location.hash);
const stil = lees('niet-tellen') || navigator.globalPrivacyControl || navigator.doNotTrack === '1' || /^#(goedkeuren|bevestigen)/.test(hash) || !/(^|\.)kleiduif\.be$/.test(location.hostname);
if (!stil) fetch(new URL('../data/statistiek.json', import.meta.url)).then(r => r.json()).then(({ umami }) => {
  if (!/^[0-9a-f-]{36}$/.test(umami ?? '')) return;
  let van = ''; try { const u = new URL(document.referrer); if (u.host !== location.host) van = u.origin + '/'; } catch { /* rechtstreeks */ }
  const meld = (name, data) => fetch(ADRES, { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'event', payload: { website: umami, hostname: location.hostname, url: location.pathname, title: document.title, referrer: van, ...(name && { name }), ...(data && { data }) } }) }).catch(() => {});
  const gehad = new Set(), eens = (n, d) => { const k = n + JSON.stringify(d ?? ''); if (!gehad.has(k)) { gehad.add(k); meld(n, d); } };
  meld(); if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) eens('Geopend als app'); if (via) meld('Bezoek via gedeelde link', { via, pagina: document.title.replace(/ \| Kleiduif\.be$/, '').slice(0, 100) });
  // Kalender bekeken: minstens 3 seconden in beeld
  const kal = document.getElementById('agenda');
  if (kal) { let t; new IntersectionObserver(([x]) => { clearTimeout(t); if (x.isIntersecting) t = setTimeout(() => { if (!document.hidden) eens('Kalender bekeken'); }, 3000); }, { rootMargin: '-35% 0px -35% 0px' }).observe(kal); }
  document.addEventListener('toggle', e => { if (e.target.matches?.('details.ev') && e.target.open) eens('Schieting geopend', { schieting: e.target.querySelector('strong').textContent.slice(0, 100) }); }, true);
  document.addEventListener('focusin', e => { if (e.target.closest('#formulier')) eens('Formulier begonnen'); });
  addEventListener('schieting-gedeeld', e => eens('Schieting gedeeld', e.detail));
  addEventListener('op-afstand-gezocht', () => eens('Op afstand gezocht'));
  addEventListener('app-gebruikt', e => eens(e.detail));
  addEventListener('schieting-doorgegeven', () => meld('Schieting doorgegeven'));
  document.addEventListener('click', e => {
    const s = e.target.closest('.standlijst button, .speld'); if (s) eens('Stand bekeken', { stand: s.querySelector('b')?.textContent ?? s.getAttribute('aria-label') });
    const a = e.target.closest('a, #kopie'); if (!a) return;
    if (/google\.[^/]+\/maps\/dir/.test(a.href ?? '')) eens('Navigeer');
    else if (a.closest('#abonneer')) eens('Kalender abonneren', { manier: a.id === 'kopie' ? 'Adres gekopieerd' : /google/.test(a.href) ? 'Google Agenda' : 'Apple of Outlook' });
    else if (/facebook\.com/.test(a.href ?? '')) eens('Naar Facebook');
  }, true);
}).catch(() => {});
