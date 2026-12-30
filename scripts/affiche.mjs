// Maakt een affiche (A4, jpg en pdf) voor elke schieting uit onze eigen agenda waar de organisator er geen meestuurde.
// Chrome tekent ze; die staat standaard op de computers van GitHub. Lukt het niet, dan verschijnt de schieting gewoon zonder affiche.
import { readFile, writeFile, readdir, mkdir, rm, mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { qrSvg } from './qr.mjs';
const wortel = new URL('../', import.meta.url), MAP = new URL('data/posters/', wortel);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const f = (d, o) => new Intl.DateTimeFormat('nl-BE', o).format(new Date(d + 'T12:00:00')), hoofd = s => s && s[0].toUpperCase() + s.slice(1);
const KOP = { Wedstrijd: 'Kleiduifwedstrijd', Clubdag: 'Clubdag', Initiatie: 'Initiatie' }, DAG = /^(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag) (.+)$/i;

export function gegevens(e, kort) {
  const kop = KOP[e.type] ?? 'Kleiduifschieting';
  // De naam komt boven de grote titel. Herhaalt ze die titel, dan laten we dat stuk weg.
  const naam = e.naam.replace(new RegExp(`(^|\\s)(${kop}|kleiduifschieting|weideschieting)$`, 'i'), '').replace(/[\s:,-]+$/, '') || e.organisator || '';
  const m = { day: 'numeric', month: 'long' }, j = { ...m, year: 'numeric' }, meer = e.eind && e.eind > e.start;
  const datum = !meer ? hoofd(f(e.start, { weekday: 'long', ...j })) : `${e.start.slice(0, 7) === e.eind.slice(0, 7) ? +e.start.slice(8) : f(e.start, e.start.slice(0, 4) === e.eind.slice(0, 4) ? m : j)} ${new Date(e.eind) - new Date(e.start) === 864e5 ? 'en' : 'tot'} ${f(e.eind, j)}`;
  const uren = e.uren ?? (e.uur ? `Vanaf ${e.uur} uur` : ''), per = uren.split(/\s*,\s*/).map(x => x.match(DAG));
  const rijen = per.length > 1 && per.every(Boolean) ? per.map(x => [hoofd(x[1].toLowerCase()), x[2]]) : uren ? [['Open', hoofd(uren)]] : [];
  if (e.discipline) rijen.push(['Disciplines', hoofd(e.discipline)]);
  if (e.organisator && !naam.toLowerCase().includes(e.organisator.toLowerCase())) rijen.push(['Organisatie', e.organisator]);
  if (e.opmerking) rijen.push(['Goed om te weten', e.opmerking]);
  if (e.tel) rijen.push(['Info', e.tel]);
  return { kop, naam, datum, plek: (e.adres ?? e.plaats ?? '').replace(/\s+-\s+/g, ', '), rijen, kort };
}

const blad = (g, x) => `<!doctype html><html lang="nl-BE"><meta charset="utf-8"><title>${esc([g.naam, g.datum].filter(Boolean).join(', '))}</title><style>
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${x.font});font-weight:100 900}@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;margin:0}body{width:210mm;height:297mm;position:relative;overflow:hidden;font-family:Geist,sans-serif;background:#fff;color:#0D2A22;letter-spacing:-.02em;-webkit-print-color-adjust:exact}
.top{position:absolute;inset:0 0 auto;width:210mm;height:150mm;object-fit:cover}
.naam{position:absolute;left:14mm;width:182mm;top:14mm;height:17mm;display:flex;align-items:flex-end;font-size:19pt;line-height:1.15;font-weight:500;color:#dfe8e3}
h1{position:absolute;left:13mm;width:184mm;top:33mm;font-size:70pt;line-height:1;font-weight:600;letter-spacing:-.045em;color:#fff;white-space:nowrap}
.links{position:absolute;left:14mm;top:159mm;width:112mm;height:108mm}
.datum{font-size:36pt;font-weight:600;letter-spacing:-.04em;line-height:1.05;white-space:nowrap}
.plek{font-size:17pt;font-weight:500;line-height:1.25;color:#C2470A;margin:2.5mm 0 8mm}
dl{display:grid;grid-template-columns:max-content 1fr;gap:2.6mm 6mm;font-size:13.5pt;line-height:1.32}dt{color:#5a6d65;max-width:32mm}dd{font-weight:500;overflow-wrap:anywhere}
.qr{position:absolute;right:14mm;top:160mm;width:56mm}.qr svg{display:block;width:56mm;height:56mm}
.qr b{display:block;font-size:16pt;font-weight:600;margin-top:5mm;line-height:1.15}.qr p{font-size:11.5pt;line-height:1.35;color:#465a51;margin-top:1.5mm}
.voet{position:absolute;left:14mm;right:14mm;bottom:10mm;padding-top:4mm;border-top:.35mm solid #cfd8d3;display:flex;align-items:center;gap:4mm;font-size:12pt;color:#465a51}.voet img{width:12mm}.voet b{color:#0D2A22;font-weight:600}.voet div{flex:1}.voet small{display:block;font-size:9pt;margin-top:.8mm}.vu{flex:0 0 88mm!important;font-size:9pt;line-height:1.3}.vu i{display:block;height:7.5mm;border-bottom:.3mm solid #0D2A22;margin-bottom:1mm}.scherm .vu{display:none}
/* Liggend beeld voor wie de schieting deelt op Facebook of WhatsApp */
.deel body{width:1200px;height:630px;background:#0D2A22}.deel .top{left:auto;right:0;width:880px;height:630px;object-position:100% 100%}.deel :is(dl,.qr,.voet){display:none}
.deel .naam{left:70px;top:54px;width:1060px;height:76px;font-size:36px!important}.deel h1{left:66px;top:140px;width:auto;font-size:112px!important}.deel .links{left:70px;top:350px;width:600px;height:auto}.deel .datum{color:#fff;font-size:50px!important;white-space:normal}.deel .plek{color:#ffb088;font-size:32px!important;margin-top:14px}
</style><img class="top" src="data:image/jpeg;base64,${x.beeld}"><p class="naam"><span>${esc(g.naam)}</span></p><h1>${esc(g.kop)}</h1>
<div class="links"><p class="datum">${esc(g.datum)}</p><p class="plek">${esc(g.plek)}</p><dl>${g.rijen.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div>
<div class="qr">${qrSvg(g.kort, '#0D2A22')}<b>Scan voor de route</b><p>Met alle info en eventuele wijzigingen.</p></div>
<div class="voet"><img src="data:image/svg+xml;base64,${x.logo}"><div><p>Alle schietingen op <b>www.kleiduif.be</b></p><small>Gegevens aangeleverd door de organisator.</small></div><div class="vu"><i></i>V.U.: naam en adres, in te vullen door de organisator.<br>Niet op de openbare weg gooien.</div></div>
<script>
// Alles passend maken: verklein de letters tot de tekst in haar vak past
document.fonts.load('600 40px Geist').then(() => document.fonts.ready).then(() => {
  const q = s => document.querySelector(s), kleiner = (e, past, min) => { let p = parseFloat(getComputedStyle(e).fontSize); const eind = p * min; while (!past() && p > eind) e.style.fontSize = (p *= .97) + 'px'; };
  for (const s of ['h1', '.datum']) kleiner(q(s), () => q(s).scrollWidth <= q(s).clientWidth, .4);
  kleiner(q('.naam'), () => q('.naam span').offsetHeight <= q('.naam').clientHeight, .5);
  const l = q('.links'), over = () => l.scrollHeight <= l.clientHeight; kleiner(q('.plek'), () => q('.plek').offsetHeight <= 70, .7); kleiner(q('dl'), over, .6);
  document.documentElement.dataset.klaar = over() ? 'ja' : 'vol';
});
</script></html>`;

// Een klein lijntje met Chrome, via het gewone DevTools-protocol
async function chrome() {
  const map = await mkdtemp(tmpdir() + '/affiche-');
  for (const wie of [process.env.CHROME_BIN, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean)) {
    const p = spawn(wie, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${map}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const adres = await new Promise(ok => { let t = ''; p.on('error', () => ok(null)); p.on('exit', () => ok(null)); p.stderr.on('data', d => { t += d; const m = t.match(/listening on (ws:\S+)/); if (m) ok(m[1]); }); setTimeout(ok, 20000, null).unref(); });
    if (!adres) { p.kill('SIGKILL'); continue; }
    const ws = new WebSocket(adres), wacht = new Map(); let nr = 0;
    await new Promise((ok, nee) => { ws.onopen = ok; ws.onerror = () => nee(new Error('geen verbinding met Chrome')); });
    ws.onmessage = ({ data }) => { const m = JSON.parse(data), w = wacht.get(m.id); if (w) { wacht.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } };
    const vraag = (method, params = {}, sessionId) => new Promise((ok, nee) => { const id = ++nr; wacht.set(id, [ok, nee]); ws.send(JSON.stringify({ id, method, params, sessionId })); setTimeout(() => { if (wacht.delete(id)) nee(new Error(`Chrome antwoordt niet (${method})`)); }, 30000).unref(); });
    return { vraag, sluit: async () => { const weg = new Promise(ok => p.once('exit', ok)); ws.close(); p.kill('SIGKILL'); await weg; await rm(map, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); } };
  }
  await rm(map, { recursive: true, force: true });
  throw new Error('Chrome niet gevonden');
}
async function teken(c, html) {
  const { targetId } = await c.vraag('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await c.vraag('Target.attachToTarget', { targetId, flatten: true });
  try {
    await c.vraag('Emulation.setDeviceMetricsOverride', { width: 794, height: 1122, deviceScaleFactor: 1.6, mobile: false }, s);
    const { frameTree } = await c.vraag('Page.getFrameTree', {}, s);
    await c.vraag('Page.setDocumentContent', { frameId: frameTree.frame.id, html }, s);
    let klaar; for (let i = 0; i < 100 && !klaar; i++) { klaar = (await c.vraag('Runtime.evaluate', { expression: "[...document.images].every(i=>i.complete&&i.naturalWidth)&&document.documentElement.dataset.klaar||''" }, s)).result.value; if (!klaar) await new Promise(k => setTimeout(k, 100)); }
    if (!klaar) throw new Error('de affiche raakte niet klaar');
    // Op het scherm is geen verantwoordelijke uitgever nodig, op drukwerk wel: de invullijn staat enkel op de pdf
    const klas = x => c.vraag('Runtime.evaluate', { expression: `document.documentElement.className='${x}'` }, s);
    await klas('scherm');
    const jpg = Buffer.from((await c.vraag('Page.captureScreenshot', { format: 'jpeg', quality: 86 }, s)).data, 'base64');
    await klas('');
    const pdf = Buffer.from((await c.vraag('Page.printToPDF', { preferCSSPageSize: true, printBackground: true }, s)).data, 'base64');
    await klas('deel'); await c.vraag('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false }, s);
    const deel = Buffer.from((await c.vraag('Page.captureScreenshot', { format: 'jpeg', quality: 84 }, s)).data, 'base64');
    if (deel[0] !== 0xff || deel.length < 10000) throw new Error('het deelbeeld is leeg');
    if (jpg[0] !== 0xff || jpg.length < 20000 || pdf.subarray(0, 4).toString() !== '%PDF') throw new Error('de affiche is leeg');
    return { jpg, pdf, deel };
  } finally { await c.vraag('Target.closeTarget', { targetId }).catch(() => {}); }
}

// schietingen: [{ ...schieting, naam, pad, kort }]. Geeft per pad het adres van de jpg. Tekent enkel wat nieuw of gewijzigd is.
export async function posters(schietingen) {
  const uit = new Map(), naamVan = e => e.pad.split('/').pop().replace(/\.html$/, '');
  let oud = {}; try { oud = JSON.parse(await readFile(new URL('posters.json', MAP), 'utf8')); } catch { /* nog geen */ }
  const heb = new Set(await readdir(MAP).catch(() => [])), nu = {};
  let c = null, x = null, nieuw = 0;
  try {
    const eigen = createHash('sha256').update(await readFile(new URL(import.meta.url), 'utf8')).digest('hex');
    const werk = []; // eerst alles wat nog klopt, zodat een hapering van Chrome dat nooit wist
    for (const e of schietingen) {
      const n = naamVan(e), g = gegevens(e, e.kort), h = createHash('sha256').update(eigen + JSON.stringify(g)).digest('hex').slice(0, 12);
      if (oud[n] === h && ['.jpg', '.pdf', '-deel.jpg'].every(x => heb.has(n + x))) { nu[n] = h; uit.set(e.pad, `/data/posters/${n}.jpg`); } else werk.push({ e, n, g, h });
    }
    for (const { e, n, g, h } of werk.slice(0, 40)) { // de rest volgt bij de volgende update
      x ??= { font: (await readFile(new URL('fonts/geist.woff2', wortel))).toString('base64'), beeld: (await readFile(new URL('merk/affiche-beeld.jpg', wortel))).toString('base64'), logo: (await readFile(new URL('merk/logo-vol.svg', wortel))).toString('base64') };
      c ??= await chrome();
      const { jpg, pdf, deel } = await teken(c, blad(g, x)); nieuw++;
      await mkdir(MAP, { recursive: true });
      await writeFile(new URL(n + '.jpg', MAP), jpg); await writeFile(new URL(n + '.pdf', MAP), pdf); await writeFile(new URL(n + '-deel.jpg', MAP), deel);
      nu[n] = h; uit.set(e.pad, `/data/posters/${n}.jpg`);
    }
  } catch (fout) { console.log(`::warning::affiches maken: ${fout.message}`); }
  finally { await c?.sluit().catch(() => {}); }
  // Wat niet meer nodig is, gaat weg: schietingen die voorbij zijn, of waarvoor er nu een echte affiche is
  for (const b of heb) if (b !== 'posters.json' && !nu[b.replace(/(-deel)?\.(jpg|pdf)$/, '')]) await rm(new URL(b, MAP), { force: true });
  if (heb.size || nieuw) await writeFile(new URL('posters.json', MAP), JSON.stringify(nu, null, 1) + '\n');
  if (nieuw) console.log(`${nieuw} affiche(s) gemaakt`);
  return uit;
}
