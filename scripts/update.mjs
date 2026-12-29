// Haalt drie keer per dag de gegevens op. Valt een bron uit, dan blijft de vorige versie staan.
// Gebruik: node scripts/update.mjs
import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises';
import * as L from './lib.mjs';

const map = new URL('../data/', import.meta.url);
const lees = async (n, leeg) => { try { return JSON.parse(await readFile(new URL(n, map), 'utf8')); } catch (e) { if (leeg !== undefined && e.code === 'ENOENT') return leeg; throw e; } };
const schrijf = (n, d) => writeFile(new URL(n, map), JSON.stringify(d, null, 1) + '\n');
const haal = async (url, nog = 2) => {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'kleiduif.be (dagelijkse update)' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  } catch (e) { // sites haperen soms even: na 5 en 15 seconden opnieuw proberen
    if (!nog || process.env.KLEIDUIF_TEST) throw e;
    await new Promise(k => setTimeout(k, nog === 2 ? 5000 : 15000));
    return haal(url, nog - 1);
  }
};

const cfg = await lees('config.json');
const nu = new Date().toISOString(), dag = L.vandaag();
const status = await lees('status.json', {});
const bron = async (naam, werk) => {
  try { const info = await werk(); status[naam] = { ok: true, gelukt: nu, info }; console.log('OK  ', naam, info ?? ''); }
  catch (e) { status[naam] = { ...status[naam], ok: false, fout: String(e.message ?? e) }; console.log(`::warning::${naam}: ${e.message ?? e}`); }
};

await bron('clubs', async () => {
  const clubs = L.parseClubs(await (await haal(cfg.vskKaart)).text());
  if (clubs.length < 5) throw new Error(`maar ${clubs.length} kleiclubs gevonden, vorige lijst behouden`);
  await schrijf('clubs.json', clubs);
  return `${clubs.length} clubs`;
});

const auto = await lees('agenda-auto.json', { fbtc: [], eigen: [] });
// Enkel met toestemming van de federatie: zet fbtcToestemming in data/config.json op true.
if (!cfg.fbtcToestemming) { auto.fbtc = []; delete status.fbtc; }
else await bron('fbtc', async () => {
  const uit = [];
  for (const [pad, discipline] of Object.entries(cfg.fbtc)) {
    const html = await (await haal('https://fbtc-bfk.be' + pad)).text();
    if (!L.fbtcGeldig(html)) throw new Error(`opbouw van ${pad} is veranderd`);
    for (const link of L.fbtcLinks(html, pad)) {
      const e = L.fbtcDetail(await (await haal('https://fbtc-bfk.be' + link)).text(), 'https://fbtc-bfk.be' + link, discipline);
      if (e) uit.push(e); else console.log(`::warning::fbtc: geen datum gelezen op ${link}`);
    }
  }
  auto.fbtc = uit;
  return `${uit.length} wedstrijden`;
});
if (cfg.googleAgendaIcal) await bron('eigen agenda', async () => {
  const t = await (await haal(cfg.googleAgendaIcal)).text();
  if (!t.startsWith('BEGIN:VCALENDAR')) throw new Error('dit is geen iCal-adres');
  const { events, waarschuwing } = L.parseIcs(t);
  waarschuwing.forEach(w => console.log('::warning::' + w));
  auto.eigen = events;
  return `${events.length} activiteiten`;
});
await schrijf('agenda-auto.json', auto);

const standen = await lees('standen.json');
const ruw = L.metPlek(L.metStand(L.samenvoegen([auto.eigen, auto.fbtc.filter(L.isWedstrijd), await lees('agenda-handmatig.json', [])], dag), standen), await lees('postcodes.json', []), standen);
// Archief: voorbije schietingen uit de eigen agenda, en de rest uit de vorige kalender
const archief = await lees('archief.json', []), voorbij = auto.eigen.filter(e => (e.eind ?? e.start) < dag), vorige = (await lees('agenda.json', [])).filter(e => !e.id?.startsWith('eigen-'));
const inMap = async p => (await readdir(new URL('../' + p, import.meta.url)).catch(() => [])).map(b => p + b);
const affiches = async () => [...await inMap('beeld/affiches/'), ...await inMap('data/affiches/')];
// Goedgekeurde affiches uit het formulier ophalen, en die van voorbije schietingen opruimen
const nodig = new Set(ruw.map(e => e.affiche).filter(L.isFormulierAffiche)), { url: formUrl } = await lees('formulier.json', {});
const heb = (await inMap('data/affiches/')).map(p => p.split('/').pop());
if (nodig.size && formUrl) await bron('affiches', async () => {
  const mis = [];
  for (const n of [...nodig].filter(n => !heb.includes(n))) try {
    const r = await (await haal(`${formUrl}?affiche=${n}`)).json(), b = Buffer.from(r.data ?? '', 'base64');
    if (!r.ok || b.subarray(0, 3).toString('hex') !== (n.endsWith('.pdf') ? '255044' : 'ffd8ff')) throw new Error('geen geldig bestand');
    await mkdir(new URL('affiches/', map), { recursive: true });
    await writeFile(new URL('affiches/' + n, map), b);
  } catch (e) { mis.push(`${n}: ${e.message}`); }
  if (mis.length) throw new Error(mis.join(', '));
  return `${nodig.size} affiches`;
});
const houden = new Set([...nodig, ...voorbij.filter(e => !/^AFGELAST/i.test(e.titel)).map(e => e.affiche), ...archief.map(e => e.affiche?.split('/').pop())]);
for (const n of heb) if (L.isFormulierAffiche(n) && !houden.has(n)) await rm(new URL('affiches/' + n, map));
const { events: agenda, waarschuwing: zonderAffiche } = L.metAffiche(ruw, await affiches());
zonderAffiche.forEach(w => console.log('::warning::' + w));
await schrijf('agenda.json', agenda);
await schrijf('archief.json', L.maakArchief(archief, [...L.metAffiche(voorbij, await affiches()).events, ...vorige], dag));
await writeFile(new URL('../agenda.ics', import.meta.url), L.maakIcs(agenda, nu));

const wet = await lees('wetgeving.json', {});
for (const [k, w] of Object.entries(cfg.wetgeving)) await bron('wet ' + k, async () => {
  const r = await haal(w.api);
  const versie = w.soort === 'codex' ? L.codexVersie(await r.json(), dag) : L.justelVersie(new TextDecoder(/8859|1252/i.test(r.headers.get('content-type')) ? 'latin1' : 'utf-8').decode(await r.arrayBuffer()));
  if (!versie) throw new Error('geen versiedatum gevonden');
  if (wet[k] && wet[k] !== versie) console.log(`::warning::WETGEVING GEWIJZIGD: ${k} (${wet[k]} naar ${versie}). Lees de tekst op de site na.`);
  wet[k] = versie;
  return versie;
});
await schrijf('wetgeving.json', wet);

await bron('weer', async () => {
  const j = await (await haal(`https://api.open-meteo.com/v1/forecast?latitude=${standen.map(s => s.lat)}&longitude=${standen.map(s => s.lon)}&daily=weather_code,temperature_2m_max,wind_speed_10m_max,precipitation_probability_max&timezone=Europe%2FBrussels&forecast_days=7`)).json();
  await schrijf('weer.json', L.weerPerStand(j, standen));
});
await schrijf('bijgewerkt.json', { datum: dag });
await bron('links', async () => {
  const stuk = [];
  await Promise.all(standen.filter(s => s.web).map(async s => { try { await haal(s.web); } catch (e) { stuk.push(`${s.naam} (${e.message})`); } }));
  if (stuk.length) console.log('::warning::Na te kijken links: ' + stuk.join(', '));
  return stuk.length ? 'na te kijken: ' + stuk.join(', ') : 'alles bereikbaar';
});
await schrijf('status.json', status);
console.log(`${agenda.length} activiteiten in de kalender.`);
