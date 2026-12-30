const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const link = u => /^https?:\/\//i.test(u ?? '') ? esc(u) : '';
const json = n => fetch(`data/${n}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(n); return r.json(); });
const d = s => new Date(s + 'T12:00:00');
const fmt = (s, o) => new Intl.DateTimeFormat('nl-BE', o).format(typeof s === 'string' ? d(s) : s);
const lang = s => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
const kaal = s => s.replaceAll('-', '');
const nu = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date());
const plus = (s, n) => { const x = d(s); x.setDate(x.getDate() + n); return new Intl.DateTimeFormat('sv-SE').format(x); };
const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fout = (id, wat) => { $(id).innerHTML = `<p class="leeg">${wat} kon niet geladen worden. Vernieuw de pagina om het opnieuw te proberen.</p>`; };

function googleLink(e) {
  const uur = e.uur && !e.eind;
  const na = uur && String(Math.min(23, +e.uur.slice(0, 2) + 3)).padStart(2, '0') + e.uur.slice(3);
  const datums = uur ? `${kaal(e.start)}T${e.uur.replace(':', '')}00/${kaal(e.start)}T${na}00` : `${kaal(e.start)}/${kaal(plus(e.eind ?? e.start, 1))}`;
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: e.titel, dates: datums, ctz: 'Europe/Brussels', location: e.adres ?? e.plaats ?? '', details: [e.organisator && `Organisator: ${e.organisator}`, e.uren && `Uren: ${e.uren}`, e.tel && `Tel: ${e.tel}`, e.opmerking, e.url].filter(Boolean).join('\n') });
}

const LUCHT = c => c === 0 ? 'Helder' : c <= 2 ? 'Licht bewolkt' : c === 3 ? 'Bewolkt' : c <= 48 ? 'Mist' : c <= 57 ? 'Motregen' : c <= 67 ? 'Regen' : c <= 77 ? 'Sneeuw' : c <= 82 ? 'Buien' : c <= 86 ? 'Sneeuwbuien' : 'Onweer';
const affiche = e => e.affiche ? e.affiche.split('/').map(encodeURIComponent).join('/') : '', isPdf = e => /\.pdf$/i.test(e.affiche ?? '');
const weer = json('weer').catch(() => ({}));
const route = (bestemming, naam) => `<a class="knop klein" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(bestemming)}" aria-label="Navigeer naar ${esc(naam)}">Navigeer</a>`;
const belMail = x => [x.tel && `<a href="tel:${esc(x.tel.replace(/[^+\d]/g, ''))}">${esc(x.tel)}</a>`, x.mail && `<a href="mailto:${esc(x.mail)}">${esc(x.mail)}</a>`].filter(Boolean).join('<br>');

const km = ([a, b], [c, e]) => Math.round(Math.hypot((a - c) * 111.2, (b - e) * 111.2 * Math.cos((a + c) * Math.PI / 360)));
const deel = e => e.pagina ? `<button class="knop lijn klein" type="button" data-deel="https://www.kleiduif.be${esc(e.pagina)}" data-titel="${esc(e.titel)}" data-tekst="${esc([e.titel, lang(e.start), e.plaats].filter(Boolean).join(', '))}">Deel</button>` : '';

// Kalender
Promise.all([json('agenda'), weer]).then(([alle, W]) => {
  const ev = alle.filter(e => (e.eind ?? e.start) >= nu);
  $('volgende').innerHTML = ev.slice(0, 3).map(e => `<a href="${esc(e.pagina ?? '#agenda')}"><time datetime="${esc(e.start)}">${fmt(e.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time><b>${esc(e.titel)}</b><span>${esc(e.plaats ?? e.type)}</span></a>`).join('');
  const jaar = +nu.slice(0, 4) + (+nu.slice(5, 7) > 9 ? 1 : 0);
  if (!ev.length) { // nog niets bekend
    $('volgende').innerHTML = `<a href="#agenda"><time>Schietkalender ${jaar}</time><b>Wordt samengesteld</b><span>Nieuwe data verschijnen hier vanzelf</span></a><a href="#indienen"><time>Voor organisatoren</time><b>Geef je schieting door</b><span>Gratis in de kalender</span></a><a href="/nieuws/2026-12-27-kleiduif-be-als-app.html"><time>Nieuw</time><b>Kleiduif.be als app</b><span>Met een melding bij elke nieuwe schieting</span></a>`;
    document.querySelector('.balk').hidden = true;
    $('lijst').innerHTML = `<div class="leegvak"><svg viewBox="0 0 800 220" aria-hidden="true"><path d="M0 178h800v42H0z" fill="#dfe1e4"/><path d="M60 118h34v62H60z" fill="var(--ink)"/><path id="leegbaan" d="M94 130Q330 -20 700 96" fill="none" stroke="#9a9da4" stroke-width="1.6" stroke-dasharray="2 8" stroke-linecap="round"/><g transform="${rustig ? 'translate(430 47)' : ''}"><ellipse rx="22" ry="9" fill="var(--klei)"/><ellipse cy="-2" rx="11" ry="4" fill="none" stroke="#b8400a" stroke-width="2"/>${rustig ? '' : '<animateMotion dur="3.4s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".2 .5 .6 .9" path="M94 130Q330 -20 700 96"/><animate attributeName="opacity" dur="3.4s" repeatCount="indefinite" values="0;1;1;0" keyTimes="0;.08;.86;1"/>'}</g></svg><div><h3>Nog geen schietingen voor ${jaar}</h3><p>Zodra organisatoren hun data bekendmaken, vind je ze hier. Abonneer je op de kalender, dan hoef je niet zelf te komen kijken.</p><a class="knop" href="#indienen">Geef als eerste je schieting door</a></div></div>`;
    return;
  }
  let alles = false;
  const soorten = ['Alles', ...new Set(ev.map(e => e.type))];
  let soort = 'Alles', plek = null;
  const teken = () => {
    const q = $('zoek').value.trim().toLowerCase();
    $('types').innerHTML = soorten.map(s => `<button type="button" aria-pressed="${s === soort}" data-s="${esc(s)}">${esc(s)}</button>`).join('');
    const ver = e => plek && e.pos ? km(plek, e.pos) : null, straal = +$('straal').value;
    const sel = ev.filter(e => !plek || (ver(e) ?? 1e9) <= straal).filter(e => (soort === 'Alles' || e.type === soort) && [e.titel, e.plaats, e.adres, e.discipline, e.organisator].join(' ').toLowerCase().includes(q));
    const zonder = plek ? ev.filter(e => !e.pos).length : 0;
    $('waarmelding').textContent = plek ? `${sel.length === 1 ? '1 schieting' : sel.length + ' schietingen'} binnen ${straal} km, in vogelvlucht.${zonder ? ` Van ${zonder} ${zonder === 1 ? 'schieting' : 'schietingen'} kennen we de juiste plaats niet, die staan er niet bij.` : ''}` : $('waarmelding').dataset.fout ?? '';
    const toon = alles || q || plek ? sel : sel.slice(0, 7);
    $('lijst').innerHTML = toon.map(e => {
      const kort = x => fmt(x, { day: 'numeric', month: 'short' });
      const jr = ' ' + (e.eind ?? e.start).slice(0, 4);
      const dag = (e.eind ? (e.eind.slice(0, 7) === e.start.slice(0, 7) ? `${+e.start.slice(8)}–${kort(e.eind)}` : `${kort(e.start)} – ${kort(e.eind)}`) : kort(e.start)) + jr;
      const wd = x => fmt(x, { weekday: 'long' });
      const onder = [e.eind && e.eind !== e.start ? `${wd(e.start)} ${e.eind === plus(e.start, 1) ? 'en' : 'tot'} ${wd(e.eind)}` : wd(e.start), e.uur].filter(Boolean).map(esc).join(', ');
      const w = W[e.stand]?.find(x => x.dag === e.start);
      const rij = (n, v) => v ? `<div><dt>${n}</dt><dd>${v}</dd></div>` : '';
      const foto = affiche(e) && !isPdf(e), groot = foto ? affiche(e) : e.poster ? esc(e.poster) : '';
      return `<details class="ev${foto ? ' met' : groot ? ' groot' : ''}"><summary><time datetime="${esc(e.start)}">${dag}<small>${onder}</small></time><span><strong>${esc(e.titel)}</strong><span>${[e.plaats, e.type, ver(e) != null && ver(e) + ' km'].filter(Boolean).map(esc).join(', ')}</span></span>${foto ? `<img class="mini" src="${affiche(e)}" width="48" height="64" loading="lazy" decoding="async" alt="">` : ''}</summary>
        <div class="info"><div><dl>${rij('Adres', e.adres ? esc(e.adres) : 'Nog niet bekend, vraag het aan de organisator')}${rij('Uren', esc(e.uren ?? (e.uur ? e.uur + ' uur' : '')))}${rij('Disciplines', esc(e.discipline))}${rij('Organisator', esc(e.organisator))}${rij('Goed om te weten', esc(e.opmerking))}${rij('Bevestigd', e.bevestigd && `Door de organisator, op ${lang(e.bevestigd)}`)}${rij('Contact', [belMail(e), link(e.url) && `<a href="${link(e.url)}">Naar de site van de organisator</a>`].filter(Boolean).join('<br>'))}${rij('Weer', w && `${Math.round(w.max)}°, ${LUCHT(w.code).toLowerCase()}, wind ${Math.round(w.wind)} km/u`)}</dl><p class="bron">Gegevens van de organisator, die ervoor verantwoordelijk is.</p>
        <p class="acties">${e.adres ? route(e.adres, e.titel) : ''}${isPdf(e) ? `<a class="knop lijn klein" href="${affiche(e)}">Bekijk de affiche</a>` : ''}<a class="knop lijn klein" href="${esc(googleLink(e))}">Zet in Google Agenda</a>${deel(e)}</p></div>${groot ? `<a class="affiche" href="${groot}" target="_blank" rel="noopener"><img src="${groot}" loading="lazy" decoding="async" alt="Affiche van ${esc(e.titel)}"><span>Bekijk de affiche groot</span></a>` : ''}</div></details>`;
    }).join('') + (sel.length > toon.length ? `<button type="button" id="meer" class="knop lijn meer">Toon alle ${sel.length} schietingen</button>` : '') || '<p class="leeg">Geen schietingen gevonden. Zoek ruimer of kies een andere soort.</p>';
  };
  $('lijst').addEventListener('click', x => { if (x.target.id === 'meer') { alles = true; teken(); } });
  $('zoek').addEventListener('input', teken);
  // Zoeken op afstand. De plaats van de bezoeker blijft in de browser.
  let codes, kiest = 0;
  const vlak = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const laad = () => codes ??= json('postcodes').then(l => l.map(([z, n, a, b]) => ({ z, n, pos: [a, b], v: vlak(n) }))).catch(x => { codes = null; throw x; });
  const zet = (p, f) => { plek = p; if (f) $('waarmelding').dataset.fout = f; else delete $('waarmelding').dataset.fout; if (p) dispatchEvent(new Event('op-afstand-gezocht')); teken(); };
  const zoekPlek = async klaar => {
    const beurt = ++kiest, t = $('waar').value.trim(); if (!t) { $('waarlijst').innerHTML = ''; return zet(null); }
    let l; try { l = await laad(); } catch { return zet(null, 'De lijst met gemeenten kon niet geladen worden. Probeer het opnieuw.'); }
    if (beurt !== kiest) return;
    const z = t.match(/^\d+/)?.[0], n = vlak(t.replace(/^\d+/, ''));
    const lijkt = l.filter(x => (!z || x.z.startsWith(z)) && x.v.startsWith(n)).sort((a, b) => (b.v === n) - (a.v === n));
    $('waarlijst').innerHTML = lijkt.slice(0, 12).map(x => `<option value="${x.z} ${esc(x.n)}"></option>`).join('');
    const goed = z?.length === 4 ? (n ? lijkt.filter(x => x.v === n) : lijkt) : n && !z ? lijkt.filter(x => x.v === n) : [];
    if (goed.length && (klaar || z || lijkt.length === goed.length)) {
      const m = [0, 1].map(i => goed.reduce((s, x) => s + x.pos[i], 0) / goed.length);
      if (goed.some(x => km(x.pos, m) > 15)) return zet(null, 'Er zijn meerdere gemeenten met die naam. Kies er een uit de lijst of vul de postcode in.');
      return zet(m);
    }
    zet(null, klaar ? 'We vinden die plaats niet. Vul een Belgische postcode of gemeente in.' : undefined);
  };
  $('waar').addEventListener('focus', () => laad().catch(() => {}), { once: true });
  $('waar').addEventListener('input', () => zoekPlek(false)); $('waar').addEventListener('change', () => zoekPlek(true));
  $('straal').addEventListener('change', teken);
  $('hier').hidden = !navigator.geolocation;
  $('hier').addEventListener('click', () => {
    $('waarmelding').textContent = 'Even zoeken waar je bent…'; const beurt = ++kiest;
    navigator.geolocation.getCurrentPosition(p => { if (beurt === kiest) { $('waar').value = ''; zet([p.coords.latitude, p.coords.longitude]); } }, () => { if (beurt === kiest) zet(null, 'We mogen of kunnen je locatie niet zien. Vul je postcode in.'); }, { timeout: 10000, maximumAge: 6e5 });
  });
  $('types').addEventListener('click', x => { const b = x.target.closest('button'); if (b) { soort = b.dataset.s; teken(); [...$('types').children].find(c => c.dataset.s === soort)?.focus(); } });
  teken();
  const ld = document.createElement('script'); ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify(ev.map(e => ({ '@context': 'https://schema.org', '@type': 'SportsEvent', name: e.titel, startDate: e.start, endDate: e.eind ?? e.start, sport: 'Kleiduifschieten', location: { '@type': 'Place', name: e.plaats ?? 'Zie organisator', address: e.adres ?? e.plaats ?? '' }, url: e.url, image: affiche(e) && !isPdf(e) ? 'https://www.kleiduif.be/' + affiche(e) : undefined }))); document.head.append(ld);
}).catch(() => { fout('lijst', 'De kalender'); });

$('kopie').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('https://www.kleiduif.be/agenda.ics'); b.textContent = 'Gekopieerd'; } catch { b.textContent = 'Kopieer het adres hieronder'; }
  setTimeout(() => { b.textContent = 'Kopieer het adres'; }, 2500);
});

// Standen, kaart en weer
const standSlug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70); // zelfde als in scripts/paginas.mjs
const STEDEN = { Aalst: [50.94, 4.04], Antwerpen: [51.22, 4.4], Brugge: [51.21, 3.22], Brussel: [50.85, 4.35], Gent: [51.05, 3.72], Hasselt: [50.93, 5.34], Kortrijk: [50.83, 3.26], Leuven: [50.88, 4.7], Mechelen: [51.03, 4.48], Turnhout: [51.32, 4.94] };
const K = Math.cos(50.7 * Math.PI / 180) * 200, px = (lat, lon) => [(lon - 1.9) * K, (51.75 - lat) * 200];

Promise.all([json('standen'), json('kaart'), weer]).then(([standen, land, W]) => {
  let gekozen = 0;
  $('vanaf').innerHTML = Object.keys(STEDEN).map(s => `<option${s === 'Brussel' ? ' selected' : ''}>${s}</option>`).join('');
  $('kaart').innerHTML = Object.entries(land).map(([n, p]) => `<path class="land${n === 'Belgium' ? ' be' : ''}" d="${p}"/>`).join('')
    + ['Antwerpen', 'Gent', 'Brussel', 'Hasselt', 'Brugge', 'Kortrijk'].map(s => { const [x, y] = px(...STEDEN[s]); return `<g class="${/Kort|Hass/.test(s) ? 'klein' : ''}"><circle class="stad" cx="${x}" cy="${y}" r="2.2"/><text x="${x + 5}" y="${y + 4}">${s}</text></g>`; }).join('')
    + standen.map((s, i) => { const [x, y] = px(s.lat, s.lon); return `<g class="speld ${s.status === 'dicht' ? 'dicht' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(s.naam)}, ${esc(s.plaats)}"><ellipse class="raak" cx="${x}" cy="${y}" rx="15" ry="13"/><ellipse cx="${x}" cy="${y}" rx="9" ry="5.5" transform="rotate(-17 ${x} ${y})"/></g>`; }).join('')
    + '<text id="speldnaam" class="naam"></text>';
  const lijst = () => {
    const van = STEDEN[$('vanaf').value];
    $('standlijst').innerHTML = standen.map((s, i) => ({ s, i, a: km(van, [s.lat, s.lon]) })).sort((x, y) => x.a - y.a)
      .map(({ s, i, a }) => `<button type="button" data-i="${i}" aria-pressed="${i === gekozen}"><b>${esc(s.naam)}</b><span class="km">${a} km</span><small>${esc(s.plaats)}, ${esc(s.land)}${s.status === 'dicht' ? ', gesloten' : ''}</small></button>`).join('');
  };
  const kies = i => {
    gekozen = i; const s = standen[i];
    lijst();
    document.querySelectorAll('.speld').forEach(g => g.setAttribute('aria-pressed', +g.dataset.i === i));
    const [x, y] = px(s.lat, s.lon), t = $('speldnaam');
    t.textContent = s.naam; t.setAttribute('x', Math.max(90, Math.min(485, x))); t.setAttribute('y', y - 14); t.setAttribute('text-anchor', 'middle');
    $('kaart').querySelector('.puls')?.remove();
    if (s.status !== 'dicht') t.insertAdjacentHTML('beforebegin', `<ellipse class="puls" cx="${x}" cy="${y}" rx="9" ry="5.5"/>`);
    const dagen = (W[s.naam] ?? []).filter(x => x.dag >= nu).slice(0, 4);
    $('detail').innerHTML = `<div><h3><a href="/standen/${standSlug(s.naam)}.html">${esc(s.naam)}</a></h3>${s.status === 'dicht' ? '<span class="merkje">Gesloten</span>' : ''}<p>${esc(s.adres ?? `${s.plaats}, ${({ BE: 'België', NL: 'Nederland', FR: 'Frankrijk' })[s.land] ?? s.land}`)}</p>${belMail(s) ? `<p>${belMail(s)}</p>` : ''}${s.tijdelijk && s.tijdelijk.tot >= nu ? `<p><strong>${esc(s.tijdelijk.tekst)}</strong></p>` : ''}<p class="zacht">${s.nota ? `${esc(s.nota)} Nagekeken op ${lang(s.gezien)}.` : 'Bekijk openingsuren en tarieven op de site van de stand.'}</p>${s.land === 'BE' ? '' : '<p>Eigen geweer mee? <a href="/standen/schieten-in-het-buitenland.html">Regel vooraf je papieren</a></p>'}
      <nav aria-label="${esc(s.naam)}">${route(s.adres ? `${s.naam}, ${s.adres}` : s.plaatsZeker === false ? s.naam : `${s.lat},${s.lon}`, s.naam)}${link(s.web) ? `<a class="knop licht klein" href="${link(s.web)}">Website</a>` : ''}</nav></div>
      <div><div class="weer">${dagen.map(w => `<div>${w.dag === nu ? 'vandaag' : fmt(w.dag, { weekday: 'long' })}<b>${Math.round(w.max)}°</b>${LUCHT(w.code)}<br>Wind ${Math.round(w.wind)} km/u<br>Neerslagkans ${Math.round(w.neerslag ?? 0)}%</div>`).join('')}</div></div>`;
  };
  // De uitleg staat onder de kaart en de lijst: schuif ernaartoe als ze niet helemaal in beeld is
  const toon = i => { kies(i); $('detail').scrollIntoView({ block: 'nearest' }); };
  $('vanaf').addEventListener('change', lijst);
  $('standlijst').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { toon(+b.dataset.i); $('standlijst').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } });
  $('kaart').addEventListener('click', e => { const g = e.target.closest('.speld'); if (g) toon(+g.dataset.i); });
  $('kaart').addEventListener('keydown', e => { const g = e.target.closest('.speld'); if (g && /^(Enter| )$/.test(e.key)) { e.preventDefault(); toon(+g.dataset.i); } });
  kies(0);
}).catch(() => fout('detail', 'De lijst met standen'));

json('nieuws').then(n => {
  $('nieuwslijst').innerHTML = n.slice(0, 6).map(a => `<a href="nieuws/${esc(a.slug)}.html"><time datetime="${esc(a.datum)}">${lang(a.datum)}</time><h3>${esc(a.titel)}</h3><p>${esc(a.intro)}</p><span>Lees verder</span></a>`).join('');
  if (!n.length) $('nieuws').hidden = true;
}).catch(() => { $('nieuws').hidden = true; });

// Partners: het onderdeel verschijnt pas als data/partners.json iets bevat
json('partners').catch(() => []).then(p => {
  $('partners').hidden = !p.length;
  $('partnerlijst').innerHTML = p.map(x => `<a href="${link(x.url)}" rel="sponsored noopener">${x.logo ? `<img src="${esc(x.logo)}" alt="${esc(x.naam)}">` : esc(x.naam)}</a>`).join('');
});

json('clubs').then(({ clubs: c, nagekeken }) => {
  $('clubstand').textContent = `${c.length} clubs. Kies een provincie, bij elke club zie je de federatie.`;
  $('clubdatum').textContent = `nagekeken op ${lang(nagekeken)}`;
  $('clublijst').innerHTML = [...new Set(c.map(x => x.provincie))].map(p => { const l = c.filter(x => x.provincie === p);
    return `<details><summary><h3>${esc(p)}</h3><span>${l.length} ${l.length === 1 ? 'club' : 'clubs'}</span></summary><ul>${l.map(x => `<li><b>${link(x.web) ? `<a href="${link(x.web)}">${esc(x.naam)}</a>` : esc(x.naam)}</b><span>${esc(x.gemeente)}</span><em>${x.federaties.map(esc).join(' en ')}</em></li>`).join('')}</ul></details>`; }).join('');
}).catch(() => fout('clublijst', 'De clublijst'));

const WET = [
  ['wapenwet', 'Wapenwet van 8 juni 2006', 'De federale wet over het bezit, het vervoer en de handel in wapens.', 'https://www.ejustice.just.fgov.be/eli/wet/2006/06/08/2006009449/justel', 'Justel'],
  ['decreet', 'Sportschuttersdecreet van 11 mei 2007', 'Het Vlaamse statuut van de sportschutter en zijn licentie.', 'https://codex.vlaanderen.be/PrintDocument.ashx?id=1015819', 'Vlaamse Codex'],
  ['besluit', 'Uitvoeringsbesluit van 1 juni 2007', 'De praktische uitwerking van het sportschuttersdecreet.', 'https://codex.vlaanderen.be/PrintDocument.ashx?id=1015845', 'Vlaamse Codex'],
];
const wetten = v => { $('wetten').innerHTML = WET.map(([k, t, o, u, b]) => `<a href="${u}"><h3>${t}</h3><span>${o}</span><em>${v[k] ? `Laatst gewijzigd: ${lang(v[k])}` : 'Bekijk de geldende tekst'}</em><span>Lees op ${b}</span></a>`).join(''); };
json('wetgeving').then(wetten).catch(() => wetten({}));

json('bijgewerkt').then(b => { $('agendastand').textContent = `Laatst bijgewerkt op ${lang(b.datum)}.`; $('agendastand2').textContent = `Bijgewerkt op ${lang(b.datum)}`; }).catch(() => {});

// Schieting doorgeven: rechtstreeks via het formulieradres, anders via e-mail
$('f-web').addEventListener('change', e => { const v = e.target.value.trim(); if (v && !/^https?:/i.test(v)) e.target.value = 'https://' + v; });
// Op gsm en tablet staat het formulier dicht tot iemand het nodig heeft
const openFormulier = () => { $('formulier').classList.add('open'); $('f-open').setAttribute('aria-expanded', 'true'); $('f-open').hidden = true; };
$('f-open').addEventListener('click', () => { openFormulier(); $('formulier').focus({ preventScroll: true }); });
document.addEventListener('click', e => { if (e.target.closest('a[href$="#indienen"]')) openFormulier(); });
const bijIndienen = () => { if (location.hash === '#indienen') openFormulier(); };
bijIndienen(); addEventListener('hashchange', bijIndienen);

// Kom je via een link bij een onderdeel terecht, blijf daar dan staan terwijl de kalender en de standen erboven nog laden
const landing = /^#[\w-]+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
if (landing && 'ResizeObserver' in window) {
  const volg = new ResizeObserver(() => landing.scrollIntoView({ behavior: 'instant' }));
  const stop = () => { volg.disconnect(); ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(n => removeEventListener(n, stop)); };
  volg.observe(document.body); ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, stop, { passive: true })); setTimeout(stop, 4000);
}

const form = $('formulier'), meld = (t, fout) => { $('f-melding').textContent = t; $('f-melding').className = fout ? 'fout' : ''; };
// Toont de fout ook bij het veld zelf, zodat je ze op een telefoon meteen ziet
const wijs = (veld, t) => { form.querySelector('.veldfout')?.remove(); const p = document.createElement('p'); p.className = 'veldfout'; p.id = 'veldfout'; p.textContent = t; veld.closest('.veld').append(p); veld.setAttribute('aria-describedby', 'veldfout'); veld.focus(); };
form.addEventListener('input', e => { if (e.target.closest('.veld')?.querySelector('.veldfout') && e.target.checkValidity()) form.querySelector('.veldfout').remove(); });
let postcodeGevraagd = false, urenGevraagd = false; // we vragen er een keer naar, daarna kan je toch versturen
$('f-start').min = nu;
const leeg = () => { for (const x of form.querySelectorAll('.dagveld input')) x.parentNode.classList.toggle('nogleeg', !x.value && !x.validity.badInput); };
form.addEventListener('input', leeg); form.addEventListener('change', leeg); form.addEventListener('reset', () => setTimeout(leeg)); leeg();
$('f-kopie').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText($('f-tekst').value); b.textContent = 'Gekopieerd'; } catch { $('f-tekst').select(); b.textContent = 'Kopieer de geselecteerde tekst'; }
  setTimeout(() => { b.textContent = 'Kopieer de gegevens'; }, 2500);
});
// Affiche: foto's worden in de browser verkleind tot een jpg, een pdf gaat ongewijzigd mee
let bijlage = null, formUrl = '', bezig = null;
const formulierAdres = json('formulier').then(({ url }) => {
  if (!/^https:\/\/script\.google\.com\//.test(url ?? '')) return;
  formUrl = url; $('f-affichevak').hidden = false; $('affichetip').textContent = 'Heb je een affiche? Voeg ze toe in het formulier. Heb je er geen, dan maken wij er een voor je.';
}).catch(() => {});
const alsData = b => new Promise((ja, nee) => { const r = new FileReader(); r.onload = () => ja(r.result); r.onerror = nee; r.readAsDataURL(b); });
const wisAffiche = () => { bijlage = null; $('f-affiche').value = ''; $('f-voorbeeld').hidden = true; $('f-kies').textContent = 'Affiche toevoegen'; };
async function leesAffiche(f) {
  const doek = $('f-voorbeeld').querySelector('canvas');
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
    if (f.size > 4e6) throw 'Deze pdf is te groot. Neem er een van hoogstens 4 MB, of een foto van de affiche.';
    bijlage = { ext: 'pdf', data: (await alsData(f)).split(',')[1] }; doek.hidden = true;
  } else {
    const beeld = new Image(); beeld.src = await alsData(f);
    try { await beeld.decode(); } catch { throw 'Dit bestand kunnen we niet lezen. Kies een foto (jpg of png) of een pdf.'; }
    const s = Math.min(1, 1600 / Math.max(beeld.naturalWidth, beeld.naturalHeight));
    doek.width = Math.max(1, Math.round(beeld.naturalWidth * s)); doek.height = Math.max(1, Math.round(beeld.naturalHeight * s));
    const c = doek.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, doek.width, doek.height); c.drawImage(beeld, 0, 0, doek.width, doek.height);
    bijlage = { ext: 'jpg', data: doek.toDataURL('image/jpeg', .84).split(',')[1] }; doek.hidden = false;
  }
  $('f-bestand').textContent = f.name; $('f-voorbeeld').hidden = false; $('f-kies').textContent = 'Kies een andere affiche';
}
$('f-affiche').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  $('f-affichevak').querySelector('.veldfout')?.remove();
  bezig = leesAffiche(f).catch(t => { wisAffiche(); wijs($('f-affiche'), typeof t === 'string' ? t : 'Dit bestand kunnen we niet lezen. Kies een foto (jpg of png) of een pdf.'); });
});
$('f-weg').addEventListener('click', () => { wisAffiche(); $('f-affiche').focus(); });
// Een schieting van meer dagen: elke dag krijgt eigen uren, de datums volgen op elkaar
const rijen = () => [...form.querySelectorAll('.dagrij')];
const dagTitels = () => {
  const r = rijen(), s = $('f-start').value;
  r.forEach((x, i) => {
    const t = s ? fmt(plus(s, i), { weekday: 'long', day: 'numeric', month: 'long' }) : `Dag ${i + 1}`, n = x.querySelector('.dagnaam');
    n.textContent = t[0].toUpperCase() + t.slice(1); n.hidden = r.length < 2; x.setAttribute('aria-label', 'Openingsuren ' + t);
  });
  $('f-meer').hidden = r.length >= 5; $('f-minder').hidden = r.length < 2;
};
$('f-meer').addEventListener('click', () => {
  const n = rijen().length + 1, x = rijen()[0].cloneNode(true);
  x.querySelector('.veldfout')?.remove();
  for (const k of ['van', 'tot']) { const u = x.querySelector('.uur' + k); u.id = `f-${k}${n}`; u.value = ''; u.removeAttribute('aria-describedby'); u.removeAttribute('aria-invalid'); u.closest('.veld').querySelector('label').htmlFor = u.id; }
  rijen().at(-1).after(x); form.classList.remove('nagekeken'); dagTitels(); x.querySelector('.uurvan').focus();
});
$('f-minder').addEventListener('click', () => { rijen().at(-1).remove(); dagTitels(); $('f-meer').focus(); });
$('f-start').addEventListener('change', dagTitels); $('f-start').addEventListener('input', dagTitels);
form.addEventListener('reset', () => { rijen().slice(1).forEach(x => x.remove()); setTimeout(dagTitels); });
const urenTekst = start => {
  const u = rijen().map(x => `${x.querySelector('.uurvan').value} tot ${x.querySelector('.uurtot').value} uur`);
  return new Set(u).size === 1 ? u[0] : u.map((t, i) => `${fmt(plus(start, i), { weekday: 'long' })} ${t}`).join(', ');
};
form.addEventListener('submit', async ev => {
  ev.preventDefault();
  for (const x of form.querySelectorAll('input:not([type=checkbox]):not([type=date]):not([type=file]), textarea')) x.value = x.value.trim();
  $('f-klaar').hidden = true;
  for (const x of form.elements) if (x.willValidate) x.setAttribute('aria-invalid', !x.checkValidity());
  const mis = [...form.elements].find(x => x.willValidate && !x.checkValidity());
  form.classList.add('nagekeken');
  form.querySelector('.veldfout')?.remove();
  if (mis) {
    const t = mis.className === 'uurvan' ? 'Kies vanaf wanneer het terrein open is.' : mis.className === 'uurtot' ? 'Kies tot wanneer het terrein open is.' : mis.type === 'checkbox' ? 'Vink nog aan dat de gegevens op de site mogen.' : !mis.value ? 'Vul dit nog in.' : mis.type === 'email' ? 'Dit e-mailadres klopt niet.' : mis.type === 'url' ? 'Dit webadres klopt niet.' : mis.type === 'date' ? 'Kies een datum vanaf vandaag.' : 'Kijk dit nog eens na.';
    wijs(mis, t); return meld('Nog niet verstuurd. Kijk het rood gemarkeerde veld na.', true);
  }
  const g = Object.fromEntries(new FormData(form));
  if (g.fax) return;
  const uur = x => parseFloat(x.value.replace('.3', '.5')), scheef = rijen().find(x => uur(x.querySelector('.uurtot')) <= uur(x.querySelector('.uurvan')));
  if (scheef) { wijs(scheef.querySelector('.uurtot'), 'Het einduur moet na het beginuur liggen.'); return meld('Nog niet verstuurd. Kijk de uren na.', true); }
  if (!/\b\d{4,5}\b/.test(g.adres) && !postcodeGevraagd) {
    postcodeGevraagd = true; wijs($('f-adres'), 'Voeg nog de postcode en de gemeente toe, dan vinden schutters je schieting ook op afstand. Ken je ze niet? Verstuur dan gewoon opnieuw.');
    return meld('Nog niet verstuurd. Kijk het adres na.', true);
  }
  const kort = !urenGevraagd && rijen().find(x => uur(x.querySelector('.uurtot')) - uur(x.querySelector('.uurvan')) <= 2);
  if (kort) {
    urenGevraagd = true; wijs(kort.querySelector('.uurtot'), 'Klopt dit einduur? Het terrein is dan hoogstens twee uur open. Is het juist, verstuur dan gewoon opnieuw.');
    return meld('Nog niet verstuurd. Kijk de uren na.', true);
  }
  g.uren = urenTekst(g.start); g.eind = rijen().length > 1 ? plus(g.start, rijen().length - 1) : '';
  const knop = form.querySelector('button[type=submit]'); knop.disabled = true; meld('Bezig met versturen…');
  await formulierAdres; await bezig;
  if (formUrl) {
    if (bijlage) g.affiche = bijlage;
    try {
      const r = await (await fetch(formUrl, { method: 'POST', body: JSON.stringify(g) })).json(); // tekst, dus geen preflight
      if (!r.ok) throw 0;
      dispatchEvent(new Event('schieting-doorgegeven')); postcodeGevraagd = urenGevraagd = false; form.reset(); wisAffiche(); form.classList.remove('nagekeken'); knop.disabled = false;
      return meld(g.affiche ? 'Bedankt, je schieting en affiche zijn doorgegeven. Na controle verschijnen ze in de kalender.' : 'Bedankt, je schieting is doorgegeven. Na controle verschijnt ze in de kalender.');
    } catch { /* dan via e-mail */ }
  }
  knop.disabled = false;
  const N = { naam: 'Naam', type: 'Soort', disciplines: 'Disciplines', start: 'Datum', eind: 'Laatste dag', uren: 'Uren', organisator: 'Organisator', adres: 'Adres', tel: 'Tel', web: 'Web', opmerking: 'Opmerkingen', indiener: 'Ingediend door' };
  const tekst = Object.entries(N).filter(([k]) => g[k]).map(([k, n]) => `${n}: ${g[k]}`).join('\n');
  const onderwerp = 'Nieuwe schieting: ' + g.naam, bericht = tekst + '\n\nDeze gegevens mogen op Kleiduif.be verschijnen.';
  $('f-tekst').value = bericht;
  $('f-gmail').href = 'https://mail.google.com/mail/?' + new URLSearchParams({ view: 'cm', to: 'info@kleiduif.be', su: onderwerp, body: bericht });
  $('f-klaar').hidden = false;
  meld(bijlage ? 'Bijna klaar: verstuur nog de e-mail die nu opent, en voeg je affiche daar zelf toe als bijlage.' : 'Bijna klaar: verstuur nog de e-mail die nu opent. Je affiche mag je als bijlage toevoegen.');
  location.href = `mailto:info@kleiduif.be?subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(bericht.replaceAll('\n', '\r\n'))}`;
});

const menu = document.querySelector('.menu');
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });

// Beweging
if (!rustig) {
  const wortel = document.documentElement, beeld = document.querySelector('.beeld'), held = document.querySelector('.held'), doek = held.querySelector('canvas'), ctx = doek.getContext('2d');
  // Voortgang en parallax bij het scrollen
  const lagen = [...document.querySelectorAll('.breedbeeld, .gemeenschap')];
  let bezig = false;
  const scrol = () => {
    bezig = false;
    const h = innerHeight, max = wortel.scrollHeight - h;
    document.querySelector('.voortgang').style.setProperty('--s', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
    if (scrollY < h) beeld.style.setProperty('--sy', (scrollY / h).toFixed(3));
    for (const l of lagen) { const r = l.getBoundingClientRect(); if (r.bottom > -100 && r.top < h + 100) l.style.setProperty('--p', Math.max(-1, Math.min(1, ((r.top + r.height / 2) - h / 2) / h)).toFixed(3)); }
  };
  addEventListener('scroll', () => { if (!bezig) { bezig = true; requestAnimationFrame(scrol); } }, { passive: true });
  addEventListener('resize', scrol); scrol();
  if (matchMedia('(hover: hover)').matches) held.addEventListener('pointermove', e => { const r = held.getBoundingClientRect(); beeld.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); beeld.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3)); });

  // Stofwolk bij het breken
  let stof = [], loopt = false, vorig = 0;
  const stap = t => {
    const dt = Math.min(.04, (t - vorig) / 1000); vorig = t;
    ctx.clearRect(0, 0, doek.width, doek.height);
    stof = stof.filter(p => (p.leven -= dt) > 0);
    for (const p of stof) {
      p.vx *= 1 - 1.5 * dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.leven / p.eerst * 1.6); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.k; ctx.fillRect(-p.s / 2, -p.s * .3, p.s, p.s * .6); ctx.restore();
    }
    if (stof.length) requestAnimationFrame(stap); else loopt = false;
  };
  const knal = () => {
    const h = held.getBoundingClientRect(), b = beeld.getBoundingClientRect(), z = Math.min(2, devicePixelRatio || 1);
    doek.width = h.width * z; doek.height = h.height * z;
    const x = (b.left - h.left + b.width * .62) * z, y = (b.top - h.top + b.height * .42) * z;
    for (let i = 0; i < 170; i++) {
      const a = -.65 + (Math.random() - .5) * 2.2, v = (120 + Math.random() ** 2 * 900) * z, leven = .7 + Math.random() * 1.5;
      stof.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 420 * z, s: (1.5 + Math.random() ** 3 * 9) * z, r: Math.random() * 6, w: (Math.random() - .5) * 14, k: ['#ff6a13', '#ff8a45', '#d9480b', '#4a4d54', '#ffd0ab'][Math.random() * 5 | 0], leven, eerst: leven });
    }
    if (!loopt) { loopt = true; vorig = performance.now(); requestAnimationFrame(stap); }
  };
  let wekker = setTimeout(knal, 830);
  beeld.addEventListener('click', () => { clearTimeout(wekker); beeld.classList.remove('schot'); void beeld.offsetWidth; beeld.classList.add('schot'); wekker = setTimeout(knal, 830); });

  // Onderdelen schuiven in beeld
  const doelen = [...document.querySelectorAll('main .kop, .twee > *, #formulier, .nieuwslijst, .kaartvak > *, .clublijst, .wetten, .stappen li, .disc article, .fb a, .embleem')];
  let wacht = [];
  for (const x of doelen) if (x.getBoundingClientRect().top > innerHeight) { x.style.setProperty('--w', ([...x.parentNode.children].indexOf(x) % 4) * .08 + 's'); x.classList.add('schuif'); wacht.push(x); }
  // Alles wat in beeld komt of al voorbij is, wordt zichtbaar. Ook na een sprong of heel snel scrollen.
  const onthul = () => { wacht = wacht.filter(x => { if (x.getBoundingClientRect().top > innerHeight * .94) return true; x.classList.add('in'); if (x.matches('.fb a')) tel(x.querySelector('b')); return false; }); };
  addEventListener('scroll', () => requestAnimationFrame(onthul), { passive: true });
  addEventListener('resize', onthul); addEventListener('load', onthul); addEventListener('beforeprint', () => wacht.forEach(x => x.classList.add('in')));
  function tel(b) { const tekst = b.textContent, doel = +tekst.replace(/\D/g, ''), t0 = performance.now(); const f = t => { const u = Math.min(1, (t - t0) / 1400); b.textContent = Math.round(doel * (1 - (1 - u) ** 4)); if (u < 1) requestAnimationFrame(f); else b.textContent = tekst; }; requestAnimationFrame(f); }

  // Kleiduiven vliegen door de tekeningen van de disciplines: [baan, start, duur]
  const BANEN = [
    [['M100 74L38 22', 0, 1.3], ['M100 74L162 22', 2, 1.3], ['M100 74V14', 4, 1.3], 6],
    [['M30 28Q110 4 178 26', 0, 1.9], ['M170 44Q100 4 26 14', 2.2, 1.9], 4.6],
    [['M96 74L70 16', 0, 1.4], ['M104 74L130 16', 0, 1.4], 2.6],
    [['M48 74Q84 10 134 40', 0, 1.8], ['M190 58Q130 20 84 52', 1.4, 1.8], 4],
    [['M10 70Q90 0 190 40', 0, 1.8], ['M190 66Q110 10 14 30', 1.7, 1.8], ['M60 74Q70 40 60 12', 3.4, 1.4], 5.4],
    [['M12 70Q50 10 104 26', 0, 1.8], 3]];
  document.querySelectorAll('.disc svg').forEach((svg, i) => {
    const b = [...(BANEN[i] ?? [])], rond = b.pop(); if (!rond) return;
    svg.querySelector('.k').innerHTML = b.map(([p, start, duur]) => { const u = start / rond, v = (start + duur) / rond; const kt = [0, u, v, 1].map(x => x.toFixed(3)).join(';');
      return `<ellipse rx="9" ry="4" opacity="0"><animateMotion dur="${rond}s" repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes="${kt}" path="${p}"/><animate attributeName="opacity" dur="${rond}s" repeatCount="indefinite" calcMode="discrete" values="0;1;0" keyTimes="0;${u ? u.toFixed(3) : '0.001'};${v.toFixed(3)}"/></ellipse>`; }).join('');
  });
}

// Pauzeknop voor alle doorlopende animaties
{
  const w = document.documentElement, b = $('pauze');
  const zet = stil => {
    w.classList.toggle('stil', stil); b.setAttribute('aria-pressed', stil); b.textContent = stil ? 'Speel animaties af' : 'Pauzeer animaties';
    for (const s of document.querySelectorAll('svg')) stil ? s.pauseAnimations?.() : s.unpauseAnimations?.();
    try { localStorage.setItem('stil', stil ? '1' : ''); } catch { /* geen opslag */ }
  };
  b.addEventListener('click', () => zet(!w.classList.contains('stil')));
  let eerder = ''; try { eerder = localStorage.getItem('stil'); } catch { /* geen opslag */ }
  if (eerder) setTimeout(() => zet(true), 2600);
}

// Beheer: de link in de aanvraagmail opent hier de aanvraag, met goedkeuren of weigeren
async function toonAanvraag() {
  const id = location.hash.match(/^#goedkeuren=([\w-]{36})$/)?.[1];
  if (!id) return;
  history.replaceState(null, '', location.pathname);
  await formulierAdres;
  const v = document.createElement('dialog'); v.id = 'aanvraag'; v.setAttribute('aria-labelledby', 'aanvraagkop');
  v.innerHTML = '<h2 id="aanvraagkop" tabindex="-1">Aanvraag nakijken</h2><div id="aanvraaginhoud"></div><p id="aanvraagmelding" role="status">Even geduld…</p><p class="acties" hidden><button class="knop" data-ja="1" type="button">Goedkeuren</button><button class="knop lijn" data-ja="" type="button">Weigeren</button></p><button class="knop lijn klein" id="aanvraagsluit" type="button">Sluiten</button>';
  document.body.append(v); v.showModal(); $('aanvraagkop').focus();
  const zeg = t => { $('aanvraagmelding').textContent = t; }, knoppen = v.querySelector('.acties');
  const vraag = async o => { const r = await (await fetch(formUrl, { method: 'POST', body: JSON.stringify({ id, ...o }) })).json(); if (!r.ok) throw 0; return r; };
  $('aanvraagsluit').addEventListener('click', () => v.close()); v.addEventListener('close', () => v.remove());
  try {
    const r = await vraag({ actie: 'bekijk' });
    if (r.klaar) return zeg('Deze aanvraag is al behandeld, of de link is verlopen.');
    $('aanvraaginhoud').innerHTML = `<dl>${r.tekst.split('\n').map(x => x.match(/^([^:]+): (.*)$/)).filter(Boolean).map(m => `<div><dt>${esc(m[1])}</dt><dd>${esc(m[2])}</dd></div>`).join('')}</dl>` + (/^[A-Za-z0-9+/=]+$/.test(r.affiche ?? '') ? `<img alt="Meegestuurde affiche" src="data:image/jpeg;base64,${r.affiche}">` : `<p>${r.pdf ? 'De affiche is een pdf. Je vindt ze als bijlage in de mail.' : 'Er is geen affiche meegestuurd.'}</p>`);
    zeg(''); knoppen.hidden = false;
  } catch { return zeg('De aanvraag kon niet geladen worden. Open de link in de mail opnieuw.'); }
  knoppen.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    knoppen.hidden = true; zeg('Even geduld…');
    try { const r = await vraag({ actie: 'beslis', ja: !!b.dataset.ja }); zeg(r.klaar ? 'Deze aanvraag was al behandeld.' : r.tekst); }
    catch { zeg('Dat lukte niet zeker. Open de link in de mail opnieuw om te zien of de aanvraag nog openstaat.'); }
  });
}
toonAanvraag(); addEventListener('hashchange', toonAanvraag);

// De organisator opent de link uit zijn mail: bevestigen, wijzigen of afgelasten
async function toonBevestiging() {
  const id = location.hash.match(/^#bevestigen=([\w-]{36})$/)?.[1];
  if (!id) return;
  history.replaceState(null, '', location.pathname);
  await formulierAdres;
  const v = document.createElement('dialog'); v.id = 'aanvraag'; v.setAttribute('aria-labelledby', 'bevestigkop');
  v.innerHTML = '<h2 id="bevestigkop" tabindex="-1">Gaat je schieting door?</h2><div class="inhoud"></div><p class="zeg" role="status">Even geduld…</p><div class="keuze"></div><button class="knop lijn klein sluit" type="button">Sluiten</button>';
  document.body.append(v); v.showModal(); $('bevestigkop').focus();
  const q = s => v.querySelector(s), zeg = t => { q('.zeg').textContent = t; }, keuze = h => { q('.keuze').innerHTML = h; };
  const vraag = async o => { const r = await (await fetch(formUrl, { method: 'POST', body: JSON.stringify({ id, ...o }) })).json(); if (!r.ok) throw 0; return r; };
  q('.sluit').addEventListener('click', () => v.close()); v.addEventListener('close', () => v.remove());
  const begin = () => keuze('<p class="acties"><button class="knop" data-w="ja" type="button">Alles gaat door</button><button class="knop lijn" data-w="wijzig" type="button">Er verandert iets</button><button class="knop lijn" data-w="stop" type="button">Ze gaat niet door</button></p>');
  try {
    const r = await vraag({ actie: 'bevestig-lees' });
    if (r.klaar) return zeg('Deze schieting is voorbij, of de link is verlopen. Vragen? Mail naar info@kleiduif.be.');
    q('.inhoud').innerHTML = `<dl>${r.tekst.split('\n').map(x => x.match(/^([^:]+): (.*)$/)).filter(Boolean).map(m => `<div><dt>${esc(m[1])}</dt><dd>${esc(m[2])}</dd></div>`).join('')}</dl>`;
    if (r.af) return zeg('Deze schieting staat op afgelast. Klopt dat niet? Mail dan naar info@kleiduif.be.');
    zeg(r.op ? `Je bevestigde deze schieting op ${lang(r.op)}.` : ''); begin();
  } catch { return zeg('Dat kon niet geladen worden. Open de link in de mail opnieuw.'); }
  const KLAAR = { ja: 'Bedankt. Op de site staat nu dat je schieting doorgaat.', nee: 'Je schieting staat binnen enkele minuten als afgelast op de site.', anders: 'Bedankt. We passen het zo snel mogelijk aan.' };
  q('.keuze').addEventListener('click', async e => {
    const w = e.target.closest('button')?.dataset.w; if (!w) return;
    if (w === 'terug') { zeg(''); return begin(); }
    if (w === 'stop') { zeg('Zeker? Iedereen ziet dan dat je schieting afgelast is. Wie meldingen aan heeft, krijgt een bericht.'); return keuze('<p class="acties"><button class="knop" data-w="nee" type="button">Ja, zet op afgelast</button><button class="knop lijn" data-w="terug" type="button">Terug</button></p>'); }
    if (w === 'wijzig') { zeg(''); keuze('<div class="veld"><label for="b-tekst">Wat verandert er?</label><textarea id="b-tekst" rows="3" maxlength="500" placeholder="Bijvoorbeeld een andere datum, andere uren of een ander adres"></textarea></div><p class="acties"><button class="knop" data-w="anders" type="button">Doorgeven</button><button class="knop lijn" data-w="terug" type="button">Terug</button></p>'); return $('b-tekst').focus(); }
    const tekst = $('b-tekst')?.value.trim();
    if (w === 'anders' && !tekst) { zeg('Vul eerst in wat er verandert.'); return $('b-tekst').focus(); }
    const oud = q('.keuze').innerHTML; keuze(''); zeg('Even geduld…');
    try { const r = await vraag({ actie: 'bevestig', wat: w, tekst }); zeg(r.klaar ? 'Deze schieting is voorbij, of de link is verlopen.' : r.af ? 'Deze schieting stond al op afgelast.' : KLAAR[w]); }
    catch { keuze(oud); if (tekst) $('b-tekst').value = tekst; zeg('Dat lukte niet. Probeer het opnieuw, of mail naar info@kleiduif.be.'); }
  });
}
toonBevestiging(); addEventListener('hashchange', toonBevestiging);
