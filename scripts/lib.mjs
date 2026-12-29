// Zuivere hulpfuncties: tekst in, gegevens uit. Geen netwerk, geen externe pakketten.
const MAAND = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euml: 'ë', eacute: 'é', egrave: 'è' };

export const tekst = (s = '') => s
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&(\w+);/g, (m, n) => ENT[n] ?? m)
  .replace(/\s+/g, ' ').trim();

const p2 = n => String(n).padStart(2, '0');

export function nlDatum(s) { // "18 oktober 2026 - 12:00"
  const m = s.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})(?:\D+(\d{1,2}):(\d\d))?/);
  if (!m) return null;
  const i = MAAND.indexOf(m[2]);
  if (i < 0) return null;
  const uur = m[4] && !(+m[4] === 0 && m[5] === '00') ? `${p2(m[4])}:${m[5]}` : undefined;
  return { dag: `${m[3]}-${p2(i + 1)}-${p2(m[1])}`, uur };
}

// VSK-clubkaart (KML). Kleiclubs hebben daar een oranje speld (E65100).
// Contactpersonen, mailadressen en telefoonnummers nemen we bewust niet over.
export function parseClubs(kml) {
  const clubs = [];
  for (const [, blok] of kml.matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)) {
    if (!/<styleUrl>[^<]*E65100/i.test(blok)) continue;
    const naam = tekst(blok.match(/<name>([\s\S]*?)<\/name>/)?.[1]);
    const oms = blok.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? '';
    const [lon, lat] = (blok.match(/<coordinates>\s*([-\d.,]+)/)?.[1] ?? '').split(',').map(Number);
    if (!naam || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    let web = oms.match(/(?:https?:\/\/|www\.)[^\s<"\]]+/)?.[0];
    if (web && !/^http/.test(web)) web = 'https://' + web;
    clubs.push({ nr: naam.match(/^\d+/)?.[0], naam: naam.replace(/^\d+\s*/, ''), lat, lon, web, eigenStand: !/geen eigen/i.test(oms) });
  }
  return clubs.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
}

export const fbtcGeldig = html => /eb-category-page/.test(html);
export const fbtcLinks = (html, pad) =>
  [...new Set([...html.matchAll(new RegExp(`href="(?:https://fbtc-bfk\\.be)?(${pad}/[a-z0-9-]+)"`, 'g'))].map(m => m[1]))];

// De federatie zet ook projecten van maanden in haar agenda. Dat zijn geen schietingen waar je naartoe kan.
export const isWedstrijd = e => !e.eind || new Date(e.eind) - new Date(e.start) <= 14 * 864e5;
export function fbtcDetail(html, url, discipline) {
  const titel = tekst(html.match(/id="eb-event-page"[\s\S]*?<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
  const veld = {};
  for (const m of html.matchAll(/eb-event-property-label"[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) veld[tekst(m[1]).toLowerCase()] = tekst(m[2]);
  const start = nlDatum(veld['startdatum'] ?? '');
  if (!titel || !start) return null;
  const eind = nlDatum(veld['einddatum'] ?? '');
  return { id: 'fbtc-' + url.split('/').pop(), titel, start: start.dag, uur: start.uur,
    eind: eind && eind.dag > start.dag ? eind.dag : undefined,
    plaats: veld['locatie'], type: 'Wedstrijd', discipline, organisator: 'FBTC-BFK', url };
}

const brussel = d => {
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { dag: `${f.year}-${f.month}-${f.day}`, uur: `${f.hour}:${f.minute}` };
};
export const vandaag = (d = new Date()) => brussel(d).dag;
const plusDag = (dag, n) => new Date(Date.parse(dag + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);

// Eigen openbare Google Agenda (iCal). Titel mag beginnen met [Weideschieting], [Wedstrijd] of [Clubdag].
export function parseIcs(ics) {
  const uit = [], waarschuwing = [];
  const plat = ics.replace(/\r?\n[ \t]/g, '');
  for (const [, blok] of plat.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/g)) {
    const v = n => { const m = blok.match(new RegExp(`^${n}(;[^:\\r\\n]*)?:(.*)$`, 'm')); return m && { par: m[1] ?? '', w: m[2].trim() }; };
    const schoon = s => s?.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
    const tijd = x => {
      const m = x?.w.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/);
      if (!m) return null;
      if (m[6]) return brussel(new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z`));
      return { dag: `${m[1]}-${m[2]}-${m[3]}`, uur: m[4] && `${m[4]}:${m[5]}` };
    };
    if (v('STATUS')?.w === 'CANCELLED') continue;
    const s = tijd(v('DTSTART')), naam = schoon(v('SUMMARY')?.w);
    if (!s || !naam) continue;
    if (v('RRULE')) waarschuwing.push(`"${naam}" herhaalt zich: enkel de eerste datum is overgenomen.`);
    let e = tijd(v('DTEND'));
    if (e && !e.uur) e.dag = plusDag(e.dag, -1); // einddag is in iCal exclusief
    // Regels als "Tel: ..." of "Organisator: ..." in de beschrijving
    const info = Object.fromEntries((v('DESCRIPTION')?.w ?? '').split(/\\n|<br\s*\/?>/i).map(r => tekst(schoon(r)).match(/^(organisator|tel|mail|web|uren|disciplines?|affiche|bevestigd|opmerking(?:en)?)\s*:\s*(.+)$/i)).filter(Boolean).map(r => [r[1].toLowerCase(), r[2]]));
    const m = naam.match(/^\[([^\]]+)\]\s*(.*)$/);
    uit.push({ id: 'eigen-' + v('UID')?.w.replace(/[^\w-]/g, '').slice(0, 40) + '-' + s.dag, titel: m?.[2] || naam, start: s.dag, uur: s.uur,
      eind: e && e.dag > s.dag ? e.dag : undefined, ...(l => l ? { plaats: l.match(/\b\d{4,5}(?: ?[A-Z]{2}\b)? +([^,\d]+)/)?.[1].trim() ?? l, adres: /\d/.test(l) ? l : undefined } : {})(schoon(v('LOCATION')?.w)),
      type: m?.[1] ?? 'Schieting', organisator: info.organisator, tel: info.tel, mail: info.mail, uren: info.uren, discipline: info.disciplines ?? info.discipline, url: info.web ?? v('URL')?.w, affiche: info.affiche, opmerking: info.opmerking ?? info.opmerkingen, bevestigd: /^\d{4}-\d\d-\d\d$/.test(info.bevestigd ?? '') ? info.bevestigd : undefined });
  }
  return { events: uit, waarschuwing };
}

// Jongste artikelversie die al van kracht is
export function codexVersie(json, nu) {
  const d = [...JSON.stringify(json).matchAll(/"StartDatum":"(\d{4}-\d\d-\d\d)/g)].map(m => m[1]).filter(x => x <= nu).sort();
  return d.at(-1) ?? null;
}
export function justelVersie(html) {
  const m = tekst(html).match(/tekstbijwerking tot\s+(\d\d)-(\d\d)-(\d{4})/i);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export function samenvoegen(lijsten, nu) {
  const gezien = new Set();
  return lijsten.flat().filter(e => (e.eind ?? e.start) >= nu)
    .sort((a, b) => (a.start + (a.uur ?? '')).localeCompare(b.start + (b.uur ?? '')))
    .filter(e => { const k = (e.start + e.titel + (e.plaats ?? '')).toLowerCase().replace(/[^a-z0-9]/g, ''); return !gezien.has(k) && gezien.add(k); });
}

export function maakIcs(events, stempel) {
  const esc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const vouw = r => { const o = []; let s = ''; for (const c of r) { if (Buffer.byteLength(s + c) > 73) { o.push(s); s = ' '; } s += c; } o.push(s); return o.join('\r\n'); };
  const utc = (dag, uur) => { // lokale Brusselse tijd naar UTC
    const g = Date.parse(`${dag}T${uur}:00Z`), b = brussel(new Date(g));
    return new Date(g - (Date.parse(`${b.dag}T${b.uur}:00Z`) - g)).toISOString().replace(/[-:]|\.\d{3}/g, '');
  };
  const kaal = d => d.replaceAll('-', '');
  const r = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kleiduif.be//Schietkalender//NL', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Kleiduif.be schietkalender', 'X-WR-TIMEZONE:Europe/Brussels', 'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    // Een iCal-bestand moet minstens een onderdeel hebben, ook als er nog geen schietingen zijn
    'BEGIN:VTIMEZONE', 'TZID:Europe/Brussels', 'BEGIN:DAYLIGHT', 'DTSTART:19810329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'DTSTART:19961027T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'END:STANDARD', 'END:VTIMEZONE'];
  for (const e of events) {
    r.push('BEGIN:VEVENT', `UID:${e.id}@kleiduif.be`, `DTSTAMP:${stempel.replace(/[-:]|\.\d{3}/g, '')}`, `SUMMARY:${esc(e.titel)}`);
    if (e.uur && !e.eind) r.push(`DTSTART:${utc(e.start, e.uur)}`);
    else r.push(`DTSTART;VALUE=DATE:${kaal(e.start)}`, `DTEND;VALUE=DATE:${kaal(plusDag(e.eind ?? e.start, 1))}`);
    if (e.adres ?? e.plaats) r.push(`LOCATION:${esc(e.adres ?? e.plaats)}`);
    r.push(`DESCRIPTION:${esc([e.type, e.organisator && `Organisator: ${e.organisator}`, e.uren && `Uren: ${e.uren}`, e.opmerking, e.tel && `Tel: ${e.tel}`, e.mail && `Mail: ${e.mail}`, e.url && `Info: ${e.url}`, e.affiche && `Affiche: https://www.kleiduif.be/${e.affiche.split('/').map(encodeURIComponent).join('/')}`, 'De organisator is verantwoordelijk voor deze gegevens. Vraag ze na voor je vertrekt.'].filter(Boolean).join('\n'))}`);
    if (e.url) r.push(`URL:${e.url}`);
    r.push('END:VEVENT');
  }
  r.push('END:VCALENDAR');
  return r.map(vouw).join('\r\n') + '\r\n';
}

// Vult het adres aan als de schieting op een bekende stand plaatsvindt
export const metStand = (events, standen) => events.map(e => {
  const s = standen.find(s => `${e.plaats ?? ''} ${e.adres ?? ''}`.toLowerCase().includes(s.naam.toLowerCase()));
  return s ? { ...e, stand: s.naam, adres: e.adres ?? (s.adres && `${s.naam}, ${s.adres}`) } : e.id?.startsWith('eigen-') && e.plaats ? { ...e, adres: e.adres ?? e.plaats } : e;
});

// Zet de ligging bij elke schieting, voor het zoeken op afstand. Zonder bekende stand, Belgische postcode of gemeente blijft ze weg.
export const metPlek = (events, codes, standen) => events.map(e => {
  const s = standen.find(s => s.naam === e.stand && s.plaatsZeker !== false);
  if (s) return { ...e, pos: [s.lat, s.lon] };
  const adres = e.adres ?? e.plaats ?? '';
  if (/nederland|frankrijk|france|duitsland|luxemburg \(land|groothertogdom/i.test(adres)) return e;
  const m = [...adres.matchAll(/\b(\d{4})\b(?! ?[A-Z]{2}\b) +(\p{L}[^,\d(]*)/gu)].at(-1), l = m ? codes.filter(c => c[0] === m[1]) : [];
  const vlak = t => t.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
  if (!l.length) { // geen postcode: zoek het laatste deel van het adres als gemeente, enkel als die naam maar één keer voorkomt
    const deel = adres.split(/,|\s[-–]\s/).map(vlak).filter(t => t && t !== 'belgie' && t !== 'belgium').at(-1), g = /\d{4}/.test(adres) ? [] : codes.filter(c => vlak(c[1]) === deel);
    return g.length === 1 ? { ...e, plaats: g[0][1], pos: [g[0][2], g[0][3]] } : e;
  }
  const juist = l.filter(c => vlak(c[1]) === vlak(m[2])), n = juist.length ? juist : l;
  return { ...e, pos: [2, 3].map(i => +(n.reduce((t, c) => t + c[i], 0) / n.length).toFixed(3)) };
});
// Voorbije schietingen blijven in het archief, zonder adres, telefoon, mail of opmerkingen
export function maakArchief(archief, kandidaten, nu) {
  const heb = new Set(archief.map(e => e.id));
  const nieuw = kandidaten.filter(e => e.id && (e.eind ?? e.start) < nu && !/^AFGELAST/i.test(e.titel) && !heb.has(e.id) && heb.add(e.id))
    .map(({ id, titel, start, eind, plaats, type, discipline, organisator, affiche }) => ({ id, titel, start, eind, plaats, type, discipline, organisator, affiche }));
  return [...archief, ...nieuw].sort((a, b) => b.start.localeCompare(a.start));
}

// Affiches uit het formulier heten <code>.jpg of <code>.pdf
export const isFormulierAffiche = n => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|pdf)$/.test(n ?? '');
// Koppelt "Affiche: heers.jpg" aan een bestand. Hoofdletters en extensie mogen verschillen.
export function metAffiche(events, paden) {
  const sleutel = s => s.normalize('NFC').toLowerCase().trim(), zonder = s => sleutel(s).replace(/\.[a-z0-9]+$/, '');
  const kort = p => p.split('/').pop(), goed = paden.filter(b => /\.(jpe?g|png|webp|pdf)$/i.test(b)), waarschuwing = [];
  const uit = events.map(({ affiche, ...e }) => {
    if (!affiche) return e;
    const b = goed.find(b => sleutel(kort(b)) === sleutel(affiche)) ?? goed.find(b => zonder(kort(b)) === zonder(affiche));
    if (b) return { ...e, affiche: b };
    waarschuwing.push(`affiche "${affiche}" van "${e.titel}" staat niet in beeld/affiches (jpg, png, webp of pdf).`);
    return e;
  });
  return { events: uit, waarschuwing };
}

export const weerPerStand = (json, standen) => Object.fromEntries([].concat(json).map((j, i) => [standen[i].naam,
  j.daily.time.map((dag, n) => ({ dag, code: j.daily.weather_code[n], max: j.daily.temperature_2m_max[n], wind: j.daily.wind_speed_10m_max[n], neerslag: j.daily.precipitation_probability_max[n] }))]));
