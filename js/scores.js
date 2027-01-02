// Mijn scores: wat een schutter raakte op een schieting uit de kalender. Enkel in de app, enkel op het eigen toestel.
// Er gaat niets naar ons: geen scores, geen notities. We tellen alleen dat iemand een beeld deelde.
const VOOR_IEDEREEN = false; // op true zodra de test voorbij is
const CODE = 'proefreeks', SLEUTEL = 'scores', VERSIE = 1, MAX = 200;
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pak = k => { try { return localStorage.getItem(k); } catch { return null; } };
const $ = i => document.getElementById(i);

const thuis = !!$('zoek'); // de startpagina

// ----- Datums -----
const twee = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
const vandaag = () => iso(new Date()), uurNu = () => { const d = new Date(); return `${twee(d.getHours())}.${twee(d.getMinutes())}`; };
const dag = s => new Date(s + 'T12:00:00'), plus = (s, n) => { const d = dag(s); d.setDate(d.getDate() + n); return iso(d); };
const fmt = (s, o) => dag(s).toLocaleDateString('nl-BE', o), groot = t => t[0].toUpperCase() + t.slice(1);
const weekdag = s => groot(fmt(s, { weekday: 'long' }));
const periode = (van, tot) => {
  const lang = { weekday: 'long', day: 'numeric', month: 'long' };
  if (van === tot) return groot(fmt(van, { ...lang, year: 'numeric' }));
  return groot(`${fmt(van, van.slice(0, 7) === tot.slice(0, 7) ? { weekday: 'long', day: 'numeric' } : lang)} ${plus(van, 1) === tot ? 'en' : 'tot'} ${fmt(tot, { ...lang, year: 'numeric' })}`);
};
const isDag = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(dag(s));

// ----- Bewaren -----
// Vorm: { v, s: [{ id, t: titel, p: plaats, van, tot, r: [{ i: kenmerk, d: dag, u: uur, g: geraakt, o: op, n: notitie }] }] }
// Verandert de vorm ooit, verhoog dan VERSIE en zet de oude hier om. Nooit zomaar wissen.
const kort = (x, n) => String(x ?? '').slice(0, n);
function netjes(o) { // leest wat bewaard of teruggezet is, en laat enkel door wat klopt
  if (!o || typeof o !== 'object' || !Array.isArray(o.s) || !(o.v <= VERSIE)) return null;
  return { v: VERSIE, s: o.s.filter(x => x && x.id && isDag(x.van)).map(x => ({
    id: kort(x.id, 200), t: kort(x.t, 200) || 'Schieting', p: kort(x.p, 120), van: x.van, tot: isDag(x.tot) && x.tot >= x.van ? x.tot : x.van,
    r: (Array.isArray(x.r) ? x.r : []).filter(r => r && isDag(r.d) && Number.isInteger(r.g) && Number.isInteger(r.o) && r.o > 0 && r.o <= MAX && r.g >= 0 && r.g <= r.o)
      .map(r => ({ i: kort(r.i, 40) || kenmerk(), d: r.d, u: /^\d\d\.\d\d$/.test(r.u) ? r.u : '', g: r.g, o: r.o, n: kort(r.n, 300) })) })) };
}
const kenmerk = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
let alles = { v: VERSIE, s: [] }, slot = false; // slot: er staat iets dat we niet kunnen lezen, dus niet overschrijven
function lees() {
  const ruw = pak(SLEUTEL); slot = false;
  if (!ruw) { alles = { v: VERSIE, s: [] }; return; }
  let o = null; try { o = JSON.parse(ruw); } catch { /* stuk */ }
  const goed = netjes(o);
  if (goed) alles = goed; else { alles = { v: VERSIE, s: [] }; slot = true; }
}
function bewaar() {
  if (slot) return false;
  const t = JSON.stringify(alles);
  try { localStorage.setItem(SLEUTEL, t); return localStorage.getItem(SLEUTEL) === t; } catch { return false; }
}
const volgorde = x => x.r.sort((a, b) => a.d.localeCompare(b.d) || (a.u && b.u ? a.u.localeCompare(b.u) : 0));
const som = (l, k) => l.reduce((a, r) => a + r[k], 0), vind = id => alles.s.find(x => x.id === id);

// ----- Schietingen uit de kalender -----
let kalender = [];
const aan = () => VOOR_IEDEREEN || pak('scores-test') === '1';
async function laad() {
  const haal = n => fetch(`/data/${n}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []);
  const lijst = (await Promise.all([haal('agenda'), haal('archief')])).flat(), gezien = new Set();
  kalender = lijst.filter(e => e?.id && isDag(e.start) && !gezien.has(e.id) && gezien.add(e.id) && !/^AFGELAST/i.test(e.titel))
    .map(e => ({ id: e.id, t: e.titel, p: e.plaats || '', van: e.start, tot: isDag(e.eind) ? e.eind : e.start }));
  if (!VOOR_IEDEREEN) kalender.push({ id: 'proef', t: 'Proefschieting', p: 'enkel voor testers', van: plus(vandaag(), -1), tot: plus(vandaag(), 1) });
  for (const x of alles.s) { const e = kalender.find(k => k.id === x.id); if (e && x.id !== 'proef' && !x.r.some(r => r.d < e.van || r.d > e.tot)) Object.assign(x, { t: e.t, p: e.p, van: e.van, tot: e.tot }); }
}
const begonnen = () => kalender.filter(e => e.van <= vandaag()).sort((a, b) => b.van.localeCompare(a.van));
const bezigNu = () => begonnen().filter(e => plus(e.tot, 1) >= vandaag()).map(e => vind(e.id) ?? { ...e, r: [] }).sort((a, b) => (a.id === 'proef') - (b.id === 'proef') || b.r.length - a.r.length);
const stand = x => x.r.length ? `${x.r.length} ${x.r.length === 1 ? 'reeks' : 'reeksen'}, ${som(x.r, 'g')} op ${som(x.r, 'o')}` : 'Nog geen reeks ingevuld';

// ----- Kleine bouwsteen: alles gaat als tekst in de pagina, nooit als code -----
function el(soort, a = {}, ...kind) {
  const n = document.createElement(soort);
  for (const [k, v] of Object.entries(a)) if (k === 'klik') n.addEventListener('click', v); else if (k === 'class') n.className = v; else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
  n.append(...kind.flat().filter(x => x != null && x !== false)); return n;
}
const pijl = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M7 4l6 6-6 6'); s.append(p); return s; };

// ----- Het venster -----
let venster = null, inhoud, kopje, plek = { v: 'mijn' }, terugNaar = null;
const zetBezig = j => dispatchEvent(new CustomEvent('scores-bezig', { detail: j }));
function open(naar) {
  lees();
  if (!venster) {
    kopje = el('h2', { tabindex: '-1' }); inhoud = el('div', { class: 'sc-inhoud' });
    venster = el('dialog', { id: 'scores', 'aria-labelledby': 'sckop' },
      el('div', { class: 'sc-top' }, el('button', { type: 'button', class: 'sc-terug', 'aria-label': 'Terug', klik: () => history.back() }, pijl()), Object.assign(kopje, { id: 'sckop' })), inhoud);
    venster.addEventListener('cancel', e => { e.preventDefault(); history.back(); });
    document.body.append(venster);
  }
  if (!venster.open) { terugNaar = document.activeElement; venster.showModal(); document.documentElement.classList.add('sc-open'); }
  ga(naar);
}
function sluit() { if (!venster?.open) return; venster.close(); document.documentElement.classList.remove('sc-open'); zetBezig(false); kaart(); if (terugNaar?.isConnected) terugNaar.focus(); }
function ga(p, vervang) { history[vervang ? 'replaceState' : 'pushState']({ ...history.state, scores: p }, ''); toon(p); }
addEventListener('popstate', e => {
  const p = e.state?.scores;
  if (p && aan() && app) { if (!venster?.open) { lees(); heropen(p); } else toon(p); } else sluit();
});
function heropen(p) { const d = history.pushState; history.pushState = () => {}; try { open(p); } finally { history.pushState = d; } }
function toon(p) {
  plek = p; zetBezig(p.v === 'reeks');
  const x = p.id && (vind(p.id) ?? (k => k && { ...k, r: [] })(kalender.find(k => k.id === p.id)));
  if (p.id && !x) return toon({ v: 'mijn' });
  const [titel, ...deel] = { mijn, kies, schieting, reeks: schieting, delen }[p.v](x, p);
  kopje.textContent = titel; inhoud.replaceChildren(...deel.filter(Boolean)); inhoud.className = 'sc-inhoud sc-is-' + p.v; inhoud.scrollTop = 0;
  if (p.v === 'reeks') inhoud.append(blad(x, p)); else kopje.focus({ preventScroll: true });
}

// ----- Scherm: mijn scores -----
function mijn() {
  const met = alles.s.filter(x => x.r.length).sort((a, b) => b.van.localeCompare(a.van)), r25 = met.flatMap(x => x.r).filter(r => r.o === 25), alle = met.flatMap(x => x.r);
  const melding = el('p', { class: 'sc-melding', role: 'status' }), zeg = (t, f) => { melding.textContent = t; melding.classList.toggle('fout', !!f); };
  if (slot) zeg('We kunnen je bewaarde scores niet lezen. We laten ze ongemoeid. Mail ons op info@kleiduif.be.', true);
  const veld = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: true });
  veld.addEventListener('change', async () => { const t = await veld.files[0]?.text().catch(() => ''); veld.value = ''; const n = zetTerug(t); if (n === null) zeg('Dat bestand herkennen we niet. Kies een kopie die je hier bewaarde.', true); else { toon({ v: 'mijn' }); inhoud.querySelector('.sc-melding').textContent = n ? `${n} ${n === 1 ? 'reeks' : 'reeksen'} teruggezet.` : 'Alles uit deze kopie stond er al in.'; } });
  const wis = el('button', { type: 'button', klik: () => { if (!wis.dataset.zeker) { wis.dataset.zeker = '1'; wis.textContent = 'Zeker? Tik nog eens'; setTimeout(() => { delete wis.dataset.zeker; wis.textContent = 'Alles wissen'; }, 5000); return; } alles = { v: VERSIE, s: [] }; slot = false; try { localStorage.removeItem(SLEUTEL); localStorage.removeItem('scores-kladje'); } catch { /* geen opslag */ } toon({ v: 'mijn' }); } }, 'Alles wissen');
  return ['Mijn scores',
    alle.length ? el('div', { class: 'sc-cijfers' },
      r25.length ? [el('span', {}, 'Beste reeks'), el('p', { class: 'sc-groot' }, el('b', {}, String(Math.max(...r25.map(r => r.g)))), ' op 25')] : null,
      el('div', { class: 'sc-duo' }, r25.length ? el('p', {}, el('b', {}, (som(r25, 'g') / r25.length).toLocaleString('nl-BE', { maximumFractionDigits: 1 })), 'gemiddeld op 25') : null, el('p', {}, el('b', {}, String(alle.length)), alle.length === 1 ? 'reeks' : 'reeksen'))) : null,
    el('div', { class: 'sc-vak' },
      met.length ? met.map(x => rij(x.t, plus(x.tot, 1) >= vandaag() ? 'Nu bezig' : periode(x.van, x.tot), `${som(x.r, 'g')} op ${som(x.r, 'o')}`, () => ga({ v: 'schieting', id: x.id }))) : el('p', { class: 'sc-leeg' }, 'Hier komen je scores van schietingen uit de kalender. Kies een schieting om te beginnen.'),
      melding,
      el('p', { class: 'sc-noot' }, 'Je scores staan enkel op dit toestel. Wij zien ze niet. Bewaar een kopie voor als je van gsm verandert of de app verwijdert.'),
      el('div', { class: 'sc-links' }, alle.length ? el('button', { type: 'button', klik: () => kopie(zeg) }, 'Kopie bewaren') : null, el('button', { type: 'button', klik: () => veld.click() }, 'Terugzetten'), alle.length || slot ? wis : null, veld)),
    el('div', { class: 'sc-onder' }, el('button', { type: 'button', class: 'knop', klik: () => ga({ v: 'kies' }) }, met.length ? 'Andere schieting' : 'Kies een schieting'))];
}
const rij = (a, b, c, klik) => el('button', { type: 'button', class: 'sc-rij', klik }, el('span', {}, el('b', {}, a), el('small', {}, b)), c ? el('strong', {}, c) : pijl());

// ----- Scherm: welke schieting -----
function kies() {
  const l = begonnen();
  return ['Welke schieting?', el('div', { class: 'sc-vak' },
    l.length ? l.slice(0, 60).map(e => rij(e.t, [periode(e.van, e.tot), e.p].filter(Boolean).join(', '), '', () => ga({ v: 'schieting', id: e.id }, true))) : el('p', { class: 'sc-leeg' }, navigator.onLine ? 'Er is nog geen schieting begonnen. Vanaf de eerste dag van een schieting kan je hier je scores invullen.' : 'Je bent offline. Maak verbinding om de kalender te zien.'),
    el('p', { class: 'sc-noot' }, 'Je houdt scores bij van schietingen uit de kalender, vanaf de dag dat ze beginnen.'))];
}

// ----- Scherm: een schieting met haar reeksen -----
function schieting(x) {
  const dagen = [...new Set(x.r.map(r => r.d))].reverse();
  return ['Mijn scores', el('div', { class: 'sc-vak sc-rol' },
    el('h3', {}, x.t), el('p', { class: 'sc-wanneer' }, [periode(x.van, x.tot), x.p].filter(Boolean).join(', ')),
    x.r.length ? el('p', { class: 'sc-groot' }, el('b', {}, String(som(x.r, 'g'))), ` op ${som(x.r, 'o')}`) : el('p', { class: 'sc-leeg' }, 'Nog geen reeks. Voeg er een toe zodra je geschoten hebt. De volgende mag straks of morgen.'),
    dagen.map(d => { const l = x.r.filter(r => r.d === d); return el('section', {}, el('h4', {}, el('span', {}, weekdag(d)), el('span', {}, `${som(l, 'g')} op ${som(l, 'o')}`)),
      [...l].reverse().map(r => { const nr = x.r.indexOf(r) + 1; return el('button', { type: 'button', class: 'sc-reeks', title: 'Aanpassen', klik: () => ga({ v: 'reeks', id: x.id, r: r.i }) }, el('time', {}, r.u), el('span', {}, el('b', {}, 'Reeks ' + nr), r.n ? el('small', {}, r.n) : null), el('strong', {}, String(r.g), el('i', {}, ' op ' + r.o))); })); })),
    el('div', { class: 'sc-onder' }, x.r.length ? el('button', { type: 'button', class: 'knop lijn', klik: () => ga({ v: 'delen', id: x.id }) }, 'Delen') : null, el('button', { type: 'button', class: 'knop', klik: () => ga({ v: 'reeks', id: x.id }) }, 'Reeks toevoegen'))];
}

const klad = { lees: () => { try { return JSON.parse(localStorage.getItem('scores-kladje')); } catch { return null; } }, zet: v => { try { v ? localStorage.setItem('scores-kladje', JSON.stringify(v)) : localStorage.removeItem('scores-kladje'); } catch { /* geen opslag */ } } };

// ----- Het blad om een reeks in te vullen -----
function blad(x, p) {
  const oud = p.r && x.r.find(r => r.i === p.r), laatste = x.r.at(-1), nu = vandaag(), eind = x.tot < nu ? x.tot : nu;
  const dagen = []; for (let d = x.van; d <= eind && dagen.length < 14; d = plus(d, 1)) dagen.push(d);
  if (oud && !dagen.includes(oud.d)) dagen.push(oud.d);
  let dagKeuze = oud?.d ?? (dagen.includes(nu) ? nu : dagen.at(-1));
  // Een kladje: sluit de gsm de app terwijl je typt, dan staat je invoer er nog als je terugkomt
  const k0 = klad.lees(), vorig = k0 && k0.id === x.id && (k0.r ?? '') === (p.r ?? '') && Date.now() - k0.t < 12 * 36e5 ? k0 : null;
  if (vorig && dagen.includes(vorig.d)) dagKeuze = vorig.d;
  const getal = (id, w) => { const i = el('input', { id, type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '3', autocomplete: 'off', enterkeyhint: 'done' }); i.value = w ?? ''; i.addEventListener('input', () => { const s = i.value.replace(/\D/g, ''); if (s !== i.value) i.value = s; fout(''); merk(); }); i.addEventListener('focus', () => i.select()); return i; };
  const raak = getal('scraak', vorig?.g ?? oud?.g), op = getal('scop', vorig?.o ?? oud?.o ?? laatste?.o), nota = el('textarea', { id: 'scnota', rows: '2', maxlength: '300', placeholder: 'Bijvoorbeeld: vaak onder geschoten' }); nota.value = vorig?.n ?? oud?.n ?? '';
  const meld = el('p', { class: 'sc-fout', role: 'alert' }), fout = (t, veld) => { meld.textContent = t; for (const v of [raak, op]) v.toggleAttribute('aria-invalid', v === veld); veld?.focus(); };
  const snel = [10, 15, 20, 25].map(n => el('button', { type: 'button', 'data-n': n, 'aria-label': `op ${n} duiven`, klik: () => { op.value = n; fout(''); merk(); if (!raak.value) raak.focus(); } }, 'op ' + n));
  const kiesDag = dagen.map(d => el('button', { type: 'button', 'data-d': d, klik: () => { dagKeuze = d; merk(); } }, d === nu ? `Vandaag` : dagen.length > 4 ? fmt(d, { weekday: 'short', day: 'numeric' }) : weekdag(d)));
  const merk = () => { snel.forEach(b => b.setAttribute('aria-pressed', b.dataset.n === op.value)); kiesDag.forEach(b => b.setAttribute('aria-pressed', b.dataset.d === dagKeuze)); };
  const onthou = () => klad.zet({ id: x.id, r: p.r ?? null, t: Date.now(), d: dagKeuze, g: raak.value, o: op.value, n: nota.value });
  const klaar = () => {
    const g = raak.value === '' ? NaN : Number(raak.value), o = Number(op.value);
    if (Number.isNaN(g)) return fout('Vul in hoeveel duiven je raakte.', raak);
    if (!o) return fout('Vul in hoeveel duiven de reeks telde.', op);
    if (o > MAX) return fout(`Een reeks telt hoogstens ${MAX} duiven.`, op);
    if (g > o) return fout(`Je kan niet meer raken dan ${o}.`, raak);
    const voor = JSON.stringify(alles); let y = vind(x.id);
    if (!y) { y = { id: x.id, t: x.t, p: x.p, van: x.van, tot: x.tot, r: [] }; alles.s.push(y); }
    const r = { i: oud?.i ?? kenmerk(), d: dagKeuze, u: oud && oud.d === dagKeuze ? oud.u : dagKeuze === nu ? uurNu() : '', g, o, n: nota.value.trim() };
    const k = y.r.findIndex(q => q.i === r.i); if (k < 0) y.r.push(r); else y.r[k] = r; volgorde(y);
    if (!bewaar()) { alles = JSON.parse(voor); return fout('Je toestel kon dit niet bewaren. Maak wat plaats vrij en probeer het opnieuw.'); }
    klad.zet(null); navigator.storage?.persist?.().catch(() => {}); history.back();
  };
  const weg = oud && el('button', { type: 'button', class: 'sc-weg', klik: () => {
    if (!weg.dataset.zeker) { weg.dataset.zeker = '1'; weg.textContent = 'Zeker? Tik nog eens om te verwijderen'; return; }
    const voor = JSON.stringify(alles), y = vind(x.id); y.r = y.r.filter(r => r.i !== oud.i); if (!y.r.length) alles.s = alles.s.filter(s => s !== y);
    if (!bewaar()) { alles = JSON.parse(voor); return fout('Dat lukte niet. Probeer het opnieuw.'); } klad.zet(null); history.back();
  } }, 'Reeks verwijderen');
  const nr = oud ? x.r.indexOf(oud) + 1 : x.r.length + 1;
  const b = el('div', { class: 'sc-blad', role: 'group', 'aria-labelledby': 'scbladkop' },
    el('div', { class: 'sc-bladkop' }, el('h3', { id: 'scbladkop' }, 'Reeks ' + nr), el('button', { type: 'button', class: 'sc-x', 'aria-label': 'Sluiten', klik: () => { klad.zet(null); history.back(); } }, '×')),
    dagen.length > 1 ? el('div', { class: 'sc-keuze', role: 'group', 'aria-label': 'Dag' }, kiesDag) : null,
    el('div', { class: 'sc-score' }, el('p', {}, el('label', { for: 'scraak' }, 'Geraakt'), raak), el('span', { 'aria-hidden': 'true' }, 'op'), el('p', {}, el('label', { for: 'scop' }, 'Duiven'), op)),
    el('div', { class: 'sc-snel', role: 'group', 'aria-label': 'Duiven per reeks' }, snel),
    el('label', { for: 'scnota' }, 'Notitie voor jezelf ', el('span', {}, '(mag leeg)')), nota, meld,
    el('button', { type: 'button', class: 'knop', klik: klaar }, 'Bewaar'), weg);
  for (const i of [raak, op]) i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i === raak && !op.value ? op.focus() : klaar(); } });
  b.addEventListener('input', onthou); b.addEventListener('click', e => { if (e.target.closest('.sc-keuze,.sc-snel')) onthou(); });
  const doek = el('div', { class: 'sc-doek' }, b); doek.addEventListener('click', e => { if (e.target === doek && !raak.value && !nota.value) history.back(); });
  merk();
  // Het toetsenbord mag het blad niet bedekken
  const vv = window.visualViewport, pas = () => { if (!doek.isConnected) { vv.removeEventListener('resize', pas); vv.removeEventListener('scroll', pas); return; } doek.style.bottom = Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'; };
  if (vv) { vv.addEventListener('resize', pas); vv.addEventListener('scroll', pas); }
  queueMicrotask(() => { if (oud) b.querySelector('h3').scrollIntoView?.({ block: 'nearest' }); else raak.focus({ preventScroll: true }); });
  return doek;
}

// ----- Scherm: delen -----
let beeld = null; // het klaargemaakte bestand, want delen moet meteen na de tik
function delen(x) {
  const dagen = [...new Set(x.r.map(r => r.d))], laatst = dagen.at(-1); let enkel = false;
  const doek = el('canvas', { width: '1080', height: '1350', role: 'img' }), meld = el('p', { class: 'sc-noot', role: 'status' }, 'Je notities komen nooit op het beeld.');
  const knop = el('button', { type: 'button', class: 'knop', disabled: true, klik: async () => {
    if (!beeld) return;
    if (navigator.canShare?.({ files: [beeld] })) {
      try { await navigator.share({ files: [beeld] }); dispatchEvent(new CustomEvent('app-gebruikt', { detail: 'Score gedeeld' })); return; } catch (f) { if (f.name === 'AbortError') return; }
    }
    haalOp(beeld); meld.textContent = 'Het beeld staat bij je downloads.';
  } }, 'Deel dit beeld');
  const teken = async () => {
    knop.disabled = true; beeld = null; const l = enkel ? x.r.filter(r => r.d === laatst) : x.r;
    doek.setAttribute('aria-label', `Mijn score: ${som(l, 'g')} van de ${som(l, 'o')} kleiduiven geraakt, ${x.t}`);
    try { await maakBeeld(doek, x, l); const b = await new Promise(ok => doek.toBlob(ok, 'image/png')); beeld = new File([b], 'kleiduif-score.png', { type: 'image/png' }); knop.disabled = false; } catch { meld.textContent = 'Het beeld maken lukte niet. Kijk je internet na en probeer het opnieuw.'; }
  };
  const keuze = ['Alles', laatst === vandaag() ? 'Enkel vandaag' : 'Enkel ' + fmt(laatst, { weekday: 'long' })].map((t, i) => el('button', { type: 'button', 'aria-pressed': String(!i), klik: () => { enkel = !!i; keuze.forEach((k, j) => k.setAttribute('aria-pressed', String(i === j))); teken(); } }, t));
  teken();
  return ['Delen', el('div', { class: 'sc-vak' }, dagen.length > 1 ? el('div', { class: 'sc-keuze', role: 'group', 'aria-label': 'Wat deel je?' }, keuze) : null, doek, meld), el('div', { class: 'sc-onder' }, knop)];
}
const prent = src => new Promise((ok, nee) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nee; i.src = src; });
async function maakBeeld(doek, x, l) {
  const c = doek.getContext('2d'), [romp, scherven, logo] = await Promise.all(['/beeld/romp-900.webp', '/beeld/scherven-900.webp', '/merk/icoon-rond-512.png'].map(prent));
  await Promise.all([400, 500, 600].map(w => document.fonts.load(`${w} 40px Geist`, 'Aa1')));
  const L = 68, B = 1080 - 2 * L;
  const zet = (t, y, g, w, kl, sp = -.02, X = L) => { c.font = `${w} ${g}px Geist, sans-serif`; if ('letterSpacing' in c) c.letterSpacing = `${g * sp}px`; c.fillStyle = kl; c.fillText(t, X, y); return c.measureText(t).width; };
  const breek = (t, breed, max) => { const r = ['']; for (const w of t.split(/\s+/)) { const p = (r.at(-1) + ' ' + w).trim(); if (c.measureText(p).width <= breed || !r.at(-1)) r[r.length - 1] = p; else r.push(w); } if (r.length > max) { r.length = max; let s = r[max - 1]; while (c.measureText(s + '…').width > breed) s = s.slice(0, -1); r[max - 1] = s.trim() + '…'; } return r; };
  c.fillStyle = '#0d2a22'; c.fillRect(0, 0, 1080, 1350);
  for (const i of [romp, scherven]) c.drawImage(i, 455, 250, 740, 641);
  let y = 104; c.font = '600 54px Geist, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '-1.35px';
  for (const t of breek(x.t, B, 2)) { zet(t, y, 54, 600, '#fff', -.025); y += 62; }
  c.font = '400 38px Geist, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '-.38px';
  for (const t of breek([periode(x.van, x.tot), x.p].filter(Boolean).join(', '), B, 2)) { zet(t, y - 4, 38, 400, '#b9cbc2', -.01); y += 48; }
  // Onderaan opbouwen, van onder naar boven
  const dagen = [...new Set(l.map(r => r.d))], regels = dagen.flatMap(d => {
    const q = l.filter(r => r.d === d), t = q.every(r => r.o === q[0].o) ? `${q.map(r => r.g).join(', ')} op ${q[0].o}` : q.map(r => `${r.g} op ${r.o}`).join(', ');
    c.font = '500 42px Geist, sans-serif'; return breek(t, B - 250, 2).map((s, i) => [i ? '' : weekdag(d), s]);
  }).slice(-5);
  let o = 1350 - 62; c.drawImage(logo, L, o - 92, 100, 100); zet('www.kleiduif.be', o - 50, 38, 600, '#fff', -.02, L + 128); zet('Zelf ingevuld door de schutter. Geen officiële score.', o - 6, 32, 400, '#c6d5cd', -.01, L + 128);
  o -= 136; c.fillStyle = '#3a5a4e'; c.fillRect(L, o, B, 3); o -= 38;
  for (const [d, t] of [...regels].reverse()) { zet(d, o, 42, 400, '#b9cbc2', -.01); zet(t, o, 42, 500, '#fff', -.01, L + 250); o -= 58; }
  o -= 18; zet(`van de ${som(l, 'o')} kleiduiven geraakt`, o, 58, 600, '#fff', -.025); o -= 74;
  zet(String(som(l, 'g')), o, 300, 600, '#fff', -.06, L - 12); o -= 244; zet('Mijn score', o, 48, 500, '#ff8238', -.02);
}
function haalOp(f) { const r = new FileReader(); r.onload = () => { const a = el('a', { href: r.result, download: f.name }); document.body.append(a); a.click(); a.remove(); }; r.readAsDataURL(f); }

// ----- Kopie bewaren en terugzetten -----
async function kopie(zeg) {
  const f = new File([JSON.stringify({ app: 'kleiduif.be', soort: 'scores', ...alles }, null, 1)], `kleiduif-scores-${vandaag()}.txt`, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [f] }); zeg('Je kopie is gemaakt.'); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  haalOp(f); zeg('Je kopie staat bij je downloads.');
}
function zetTerug(t) {
  let o = null; try { o = JSON.parse(t); } catch { return null; }
  if (o?.soort !== 'scores') return null; const nieuw = netjes(o); if (!nieuw || slot) return null;
  const voor = JSON.stringify(alles); let n = 0;
  for (const s of nieuw.s) {
    let y = vind(s.id); if (!y) { y = { ...s, r: [] }; alles.s.push(y); }
    for (const r of s.r) if (!y.r.some(q => q.i === r.i)) { y.r.push(r); n++; }
    volgorde(y); if (!y.r.length) alles.s = alles.s.filter(q => q !== y);
  }
  if (!bewaar()) { alles = JSON.parse(voor); return null; }
  return n;
}

// ----- Kaart op de startpagina en knop in het menu -----
function kaart() {
  document.querySelectorAll('.scorekaart, .scoremenu, .scorebalk').forEach(n => n.remove()); document.body.classList.remove('met-balk'); kijker?.disconnect();
  if (!aan()) return;
  lees(); balk(); if (!thuis) return;
  const nu = bezigNu().slice(0, 2), main = document.querySelector('main');
  const k = el('section', { class: 'scorekaart', 'aria-label': 'Mijn scores' },
    nu.map(x => el('div', { class: 'sc-nu' }, el('button', { type: 'button', class: 'sc-open', klik: () => open({ v: 'schieting', id: x.id }) }, el('span', {}, el('small', {}, x.tot < vandaag() ? 'Pas voorbij' : 'Nu bezig'), el('b', {}, x.t), el('span', {}, stand(x))), pijl()),
      el('button', { type: 'button', class: 'knop', klik: () => { open({ v: 'schieting', id: x.id }); ga({ v: 'reeks', id: x.id }); } }, 'Reeks toevoegen'))),
    el('button', { type: 'button', class: 'sc-alle', klik: () => open({ v: 'mijn' }) }, 'Mijn scores', pijl()));
  main.prepend(k);
  const b = document.querySelector('.scorebalk'); if (b) { kijker = new IntersectionObserver(([z]) => { b.hidden = z.isIntersecting; }); kijker.observe(k); }
  for (const n of document.querySelectorAll('.top nav')) n.prepend(el('a', { href: '#scores', class: 'scoremenu', klik: e => { e.preventDefault(); document.querySelector('.menu')?.removeAttribute('open'); open({ v: 'mijn' }); } }, 'Mijn scores'));
}
// Schoot je al een reeks op een schieting die nu loopt, dan blijft er op elke pagina van de app een balk onderaan staan.
let kijker = null;
function balk() {
  const x = bezigNu().find(s => s.r.length && s.tot >= vandaag()); if (!x) return;
  document.body.append(el('aside', { class: 'scorebalk', 'aria-label': 'Mijn score', hidden: thuis },
    el('button', { type: 'button', class: 'sc-open', klik: () => open({ v: 'schieting', id: x.id }) }, el('span', {}, el('b', {}, x.t), el('span', {}, stand(x)))),
    el('button', { type: 'button', class: 'knop', 'aria-label': 'Reeks toevoegen', klik: () => { open({ v: 'schieting', id: x.id }); ga({ v: 'reeks', id: x.id }); } }, '+ Reeks')));
  document.body.classList.add('met-balk');
}
async function start() { lees(); await laad(); kaart(); if (thuis) zonderInternet().catch(() => {}); }

// Op een weide is er vaak geen bereik. Daarom bewaart het toestel wat de app nodig heeft om te openen, zie sw.js.
async function zonderInternet() {
  if (!('serviceWorker' in navigator && 'caches' in window)) return;
  const c = await caches.open('kleiduif-offline'); await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  await new Promise(ok => setTimeout(ok, 1500)); // eerst de pagina rustig laten laden
  const nodig = new Set(['/', '/beeld/romp-900.webp', '/beeld/scherven-900.webp', '/merk/icoon-rond-512.png', '/data/agenda.json', '/data/archief.json']);
  for (const n of document.querySelectorAll('link[rel=stylesheet],link[rel=preload],script[src]')) nodig.add(n.getAttribute('href') ?? n.getAttribute('src'));
  for (const r of performance.getEntriesByType('resource')) nodig.add(r.name);
  for (const n of nodig) { const u = new URL(n, location.origin + '/'); if (u.origin !== location.origin || !/^\/($|(css|js|fonts|merk|beeld)\/|data\/[a-z]+\.json$)/.test(u.pathname)) continue;
    const s = u.origin + u.pathname + (/^\/(css|js)\//.test(u.pathname) ? u.search : ''); if (!await c.match(s)) { const a = await fetch(u).catch(() => null); if (a?.ok && !a.redirected) await c.put(s, a).catch(() => {}); } }
}

// ----- Testers tikken de code in het zoekveld van de kalender -----
$('zoek')?.addEventListener('input', e => {
  if (VOOR_IEDEREEN || e.target.value.trim().toLowerCase().replace(/\s/g, '') !== CODE) return;
  e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); e.target.blur();
  if (!app) { setTimeout(() => { $('waarmelding').textContent = 'Deze code werkt enkel in de app. Zet Kleiduif.be op je beginscherm, open de app en tik de code daar in.'; }, 300); return; }
  try { localStorage.setItem('scores-test', '1'); } catch { $('waarmelding').textContent = 'Je toestel laat ons niets bewaren. Mijn scores werkt hier niet.'; return; }
  start().then(() => { scrollTo({ top: 0 }); open({ v: 'mijn' }); });
});
if (app) {
  if (history.state?.scores) history.replaceState({ ...history.state, scores: null }, '');
  if (aan()) start();
}
