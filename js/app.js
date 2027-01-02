// De site als app: op het beginscherm zetten, meldingen aan of uit, en de app zelf vers houden.
const $ = i => document.getElementById(i), vak = $('app'), knop = $('appknop'), uitleg = $('appuitleg');
const ua = navigator.userAgent, app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const inFacebook = /FBAN|FBAV|FB_IAB|Instagram/.test(ua);
const zeg = (t, fout) => { uitleg.textContent = t; uitleg.className = fout ? 'fout' : ''; uitleg.hidden = !t; };
const meld = n => dispatchEvent(new CustomEvent('app-gebruikt', { detail: n }));
let bezig = false; // iets aan het invullen? Dan nooit herladen of wegspringen.
document.addEventListener('input', e => { if (e.target.closest('form')) bezig = true; });
addEventListener('schieting-doorgegeven', () => { bezig = false; });
addEventListener('scores-bezig', e => { bezig = e.detail; }); // een reeks aan het invullen

if (ios) { // op een iPhone hoort de Apple-agenda eerst
  const [g, a] = document.querySelectorAll('#abonneer a.knop');
  if (a) { g.before(a); g.classList.add('licht'); a.classList.remove('licht'); a.textContent = 'Agenda op je iPhone of iPad'; }
}
if (vak && app) meldingen();
else if (vak && (ios || android)) {
  let vraag = null;
  vak.hidden = false;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); vraag = e; });
  addEventListener('appinstalled', () => { vak.hidden = true; });
  knop.addEventListener('click', async () => {
    meld('App-knop gebruikt');
    if (vraag) {
      const v = vraag; vraag = null;
      try { await v.prompt(); await v.userChoice; return; } catch { /* lukt het venster niet, toon dan de stappen */ }
    }
    zeg(inFacebook ? `Je bekijkt de site nu binnen Facebook of Instagram. Open www.kleiduif.be eerst in ${ios ? 'Safari' : 'Chrome'} en tik daar opnieuw op deze knop.`
      : ios ? 'Tik in Safari op Deel, het vierkantje met de pijl omhoog. Zie je dat niet, tik dan eerst op de drie puntjes. Kies daarna "Zet op beginscherm" en tik op "Voeg toe".'
      : 'Open het menu van je browser, de drie puntjes of streepjes, en kies "Toevoegen aan startscherm" of "App installeren". Bevestig met "Installeren" of "Toevoegen".');
  });
}

// ----- Meldingen, enkel in de app -----
async function meldingen() {
  const onthoud = { lees: () => { try { return JSON.parse(localStorage.getItem('meldingen')); } catch { return null; } }, zet: v => { try { v ? localStorage.setItem('meldingen', JSON.stringify(v)) : localStorage.removeItem('meldingen'); } catch { /* geen opslag */ } } };
  const kan = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const kop = vak.querySelector('h3'), tekst = vak.querySelector('p');
  const adres = fetch('/data/formulier.json').then(r => r.json()).then(r => r.url);
  const dienst = async o => (await fetch(await adres, { method: 'POST', body: JSON.stringify(o) })).json();
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const toon = aan => {
    kop.textContent = aan ? 'Je meldingen staan aan' : 'Mis geen enkele schieting';
    tekst.textContent = aan ? 'Komt er een schieting bij of gaat er een niet door, dan krijg je een melding. De avond voor een schieting sturen we een herinnering.' : 'Krijg een melding zodra er een schieting bijkomt of er een niet doorgaat, en een herinnering de avond ervoor.';
    knop.textContent = aan ? 'Zet uit' : 'Zet meldingen aan'; knop.className = aan ? 'knop lijn' : 'knop'; knop.dataset.aan = aan ? '1' : '';
  };
  const meldAan = async () => {
    const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
    const { ok, sleutel } = await dienst({ actie: 'meld-sleutel' }); if (!ok) throw 0;
    let sub = await reg.pushManager.getSubscription();
    if (sub && b64(sub.options.applicationServerKey) !== sleutel) { await sub.unsubscribe(); sub = null; }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: sleutel });
    const r = await dienst({ actie: 'meld-aan', e: sub.endpoint, p: b64(sub.getKey('p256dh')), a: b64(sub.getKey('auth')) });
    if (!r.ok) { await sub.unsubscribe().catch(() => {}); throw r.vol ? 'vol' : 0; }
    onthoud.zet({ op: Date.now() });
  };
  const aan = kan && Notification.permission === 'granted' && !!onthoud.lees();
  toon(aan); vak.hidden = false;
  if (!aan) $('agenda').querySelector('.kop').after(vak); // nog niet aan: bovenaan bij de kalender
  if (!kan) { knop.hidden = true; zeg(ios ? 'Meldingen werken vanaf iOS 16.4. Werk je toestel bij en open de app opnieuw.' : 'Deze browser kan geen meldingen tonen.'); return; }
  if (aan && Date.now() - onthoud.lees().op > 7 * 864e5) meldAan().catch(() => {}); // af en toe nakijken of alles nog klopt
  let kaart = null; // de vraag onderaan het scherm, zie verder
  const zegt = (t, fout) => {
    zeg(t, fout); if (!kaart) return;
    const p = kaart.querySelector('[role=status]'); p.textContent = t; p.className = fout ? 'fout' : ''; p.hidden = false;
  };
  const wissel = async () => {
    if (knop.disabled) return;
    const uit = !!knop.dataset.aan;
    // De vraag om toestemming moet meteen na de tik komen, anders weigert de iPhone ze.
    const mag = uit ? 'granted' : await Notification.requestPermission();
    if (mag !== 'granted') { zegt(ios ? 'Je toestel blokkeert meldingen. Zet ze aan bij Instellingen > Meldingen > Kleiduif.be en probeer opnieuw.' : 'Je toestel blokkeert meldingen. Hou het icoon van Kleiduif.be ingedrukt, kies App-info en zet daar meldingen aan.', true); return; }
    knop.disabled = true; zegt('Even geduld…');
    try {
      if (uit) {
        const sub = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
        if (sub) { const r = await dienst({ actie: 'meld-uit', e: sub.endpoint }); if (!r.ok) throw 0; await sub.unsubscribe(); }
        onthoud.zet(null); toon(false); zeg('Je krijgt geen meldingen meer.'); meld('Meldingen uit');
      } else { await meldAan(); toon(true); zegt('Gelukt. Je krijgt nu meteen een eerste melding.'); meld('Meldingen aan'); }
    } catch (f) { zegt(f === 'vol' ? 'Er zijn nu te veel toestellen aangemeld. Laat het ons weten via info@kleiduif.be.' : 'Dat lukte niet. Kijk je internet na en probeer het opnieuw.', true); }
    knop.disabled = false;
  };
  knop.addEventListener('click', wissel);

  // Opent iemand een schieting en staan de meldingen nog niet aan, dan vragen we het een keer. Daarna nooit meer.
  if (aan || Notification.permission === 'denied') return;
  const gevraagd = { lees: () => { try { return localStorage.getItem('meldvraag'); } catch { return '1'; } }, zet: () => { try { localStorage.setItem('meldvraag', '1'); } catch { /* geen opslag */ } } };
  let wacht = 0;
  const vraag = () => {
    wacht = 0;
    if (kaart || knop.dataset.aan || bezig || document.hidden || document.querySelector('dialog[open]') || gevraagd.lees()) return;
    gevraagd.zet();
    kaart = document.createElement('section'); kaart.className = 'meldvraag'; kaart.setAttribute('aria-labelledby', 'meldvraagkop');
    kaart.innerHTML = '<h2 id="meldvraagkop">Een seintje bij een nieuwe schieting?</h2><p>Dan mis je er geen. Je kan het altijd weer uitzetten.</p><p role="status" hidden></p><div class="acties"><button class="knop" type="button">Zet meldingen aan</button><button class="knop lijn" type="button">Nee, bedankt</button></div>';
    const [ja, nee] = kaart.querySelectorAll('button'), sluit = () => { kaart?.remove(); kaart = null; };
    nee.addEventListener('click', sluit);
    kaart.addEventListener('keydown', e => { if (e.key === 'Escape') sluit(); });
    ja.addEventListener('click', async () => {
      ja.hidden = true; nee.hidden = true; kaart.querySelector('p').remove();
      await wissel();
      nee.textContent = 'Sluiten'; nee.hidden = false; nee.focus();
      if (knop.dataset.aan) setTimeout(sluit, 6000);
    });
    document.body.append(kaart); meld('Meldingen gevraagd');
  };
  // "toggle" borrelt niet op, daarom luisteren we in de vangfase. Eerst even tijd om te lezen.
  $('lijst').addEventListener('toggle', e => { if (e.target.open && !wacht) wacht = setTimeout(vraag, 2500); }, true);
}

// ----- Cijfer op het icoon wissen, meldingen openen, en vers blijven -----
if (app) {
  const wis = () => { if (document.hidden) return; navigator.clearAppBadge?.().catch(() => {}); if ('caches' in window) caches.open('kleiduif-meldingen').then(c => c.delete('/aantal')).catch(() => {}); };
  wis();
  // Een app blijft lang open staan op de achtergrond. Kom je na een half uur terug, haal dan de nieuwste kalender op.
  let weg = 0;
  document.addEventListener('visibilitychange', () => {
    wis();
    if (document.hidden) weg = Date.now();
    else if (weg && Date.now() - weg > 30 * 60000 && !bezig && !document.querySelector('dialog[open]') && navigator.onLine) location.reload();
  });
}
navigator.serviceWorker?.addEventListener('message', e => {
  if (!e.data?.ga) return;
  e.ports[0]?.postMessage(bezig ? 'bezig' : 'ok'); if (bezig) return;
  const u = new URL(e.data.ga, location.href); if (u.origin !== location.origin) return;
  const zelfde = u.pathname === location.pathname; location.href = u.href; if (zelfde) location.reload(); // ook dan de nieuwste gegevens
});
navigator.serviceWorker?.startMessages?.();
