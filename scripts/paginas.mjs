// Maakt een eigen pagina per stand en per schieting, overzichten, en doorverwijzingen vanaf de oude site. Wordt gestart door nieuws.mjs.
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { BEGINNEN } from './beginnen.mjs';
import { BUITENLAND, PAD as GRENS, overDeGrens } from './buitenland.mjs';
import { WEIDE, PAD as WEIDEPAD } from './weideschieting.mjs';
import { DISCIPLINES, PAD as DISCPAD } from './disciplines.mjs';
import { metVersie } from './versie.mjs';
import { VOET } from './voet.mjs';
import { posters } from './affiche.mjs';
import { createHash } from 'node:crypto';
const wortel = new URL('../', import.meta.url), SITE = 'https://www.kleiduif.be';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lees = async (n, leeg) => { try { return JSON.parse(await readFile(new URL(`data/${n}.json`, wortel), 'utf8')); } catch (e) { if (leeg && e.code === 'ENOENT') return leeg; throw e; } };
const web = u => /^https?:\/\//i.test(u ?? '') ? u : '';
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const datum = (d, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('nl-BE', o).format(new Date(d + 'T12:00:00'));
const TEL = ['', '', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf'];
const LAND = { BE: 'België', NL: 'Nederland', FR: 'Frankrijk' };
const STEDEN = { Antwerpen: [51.219, 4.402], Gent: [51.054, 3.725], Brugge: [51.209, 3.225], Kortrijk: [50.828, 3.265], Hasselt: [50.930, 5.338], Leuven: [50.879, 4.701], Mechelen: [51.028, 4.480], Aalst: [50.938, 4.039], Turnhout: [51.322, 4.948], Brussel: [50.847, 4.352] };
const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.round(6371 * Math.hypot(x, y)); };
const rij = (n, v) => v ? `<div><dt>${n}</dt><dd>${v}</dd></div>` : '';
const contact = x => [x.tel && `<a href="tel:${esc(x.tel.replace(/[^+\d]/g, ''))}">${esc(x.tel)}</a>`, x.mail && `<a href="mailto:${esc(x.mail)}">${esc(x.mail)}</a>`].filter(Boolean).join('<br>');
const navigeer = q => `<a class="knop" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(q)}">Navigeer</a>`;

// Zegt aan zoekmachines waar een pagina in de site staat
const kruimels = (pad, h1) => { const [, deel] = pad.split('/'), n = { standen: 'Standen', schietingen: 'Schietingen', clubs: 'Clubs' }[deel];
  return { '@type': 'BreadcrumbList', itemListElement: [['Kleiduif.be', '/'], ...(n ? [[n, `/${deel}/`]] : []), ...(pad === `/${deel}/` ? [] : [[h1, pad]])].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) }; };
const blad = ({ pad, titel, tekst, h1, terug, inhoud, ld, beeld }) => metVersie(`<!DOCTYPE html>
<html lang="nl-BE"><head><meta charset="utf-8"><title>${esc(titel)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' https://gateway.umami.is; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="description" content="${esc(tekst)}"><link rel="canonical" href="${SITE}${pad}">
<meta property="og:type" content="website"><meta property="og:url" content="${SITE}${pad}"><meta property="og:title" content="${esc(titel)}"><meta property="og:description" content="${esc(tekst)}">
<meta property="og:image" content="${beeld ?? SITE + '/merk/deelbeeld.jpg'}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/merk/icoon-180.png"><link rel="manifest" href="/merk/app.webmanifest"><meta name="apple-mobile-web-app-title" content="Kleiduif.be"><link rel="stylesheet" href="/css/site.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [kruimels(pad, h1), ...(ld ? [ld] : [])] }).replace(/</g, '\\u003c')}</script></head>
<body><header class="top"><a class="merk" href="/"><img src="/merk/logo.svg" alt="" width="52" height="52">Kleiduif.be</a><a href="${terug[0]}">${terug[1]}</a></header>
<main class="band"><article class="artikel"><h1>${esc(h1)}</h1>
${inhoud}
</article></main>${VOET}<script type="module" src="/js/meting.js"></script><script type="module" src="/js/deel.js"></script><script type="module" src="/js/app.js"></script><script type="module" src="/js/scores.js"></script></body></html>
`);
const stuur = naar => `<!DOCTYPE html><html lang="nl-BE"><head><meta charset="utf-8"><title>Kleiduif.be</title><meta http-equiv="refresh" content="0; url=${naar}"><link rel="canonical" href="${SITE}${naar.replace(/[#?].*/, '')}"></head><body><p><a href="${naar}">Ga verder naar Kleiduif.be</a></p></body></html>\n`;

// Oude adressen die in Google staan. Al de rest vangt 404.html op.
const OUD = {
  '': '/', home: '/', artikels: '/#nieuws', evenementen: '/schietingen/', 'evenementen/overzicht': '/schietingen/', 'evenementen/toevoegen': '/#indienen',
  accommodaties: '/standen/', 'accommodaties/belgie': '/standen/', 'accommodaties/buitenland': '/standen/', clubs: '/clubs/', verenigingen: '/clubs/',
  disciplines: DISCPAD, wetgeving: '/#wetgeving', contact: '/', '21-kleiduifschieten-hoe-begin-ik-er-aan': '/clubs/beginnen-met-kleiduifschieten.html', links: '/', privacybeleid: '/privacy.html', sitemap: '/',
};
for (const o of ['282-kleiduiftreffen-tielen-3', '289-weideschieting-tielt', '291-weideschieting-passendale-2', '292-kleiduifschieting-clions-club-tielt', '295-kleiduifschieting-zomerbar-de-voart-in-lo-lo-reninge-5', '299-h-s-v-kleiduifweekend-3', '308-kleiduifschieting-kleiveld', '301-kleiduif-treffen-kasperlee', '73-weideschieting-bellem', '75-weideschieting-sleidinge', '83-weideschieting-zarlardinge', '89-kleiduifschieting-stalhille-2019', '149-kleiduifschieten', '193-weideschieting-zomergem', '195-weideschieting-stalhille-jabbeke', '244-kleiduifschieting-passendale']) OUD['evenementen/overzicht/' + o] = OUD['component/icagenda/' + o] = '/schietingen/';
OUD['accommodaties/buitenland/11-info/17-procedure-vuurwapen-jagers'] = '/#wetgeving';
OUD['22-de-prutsers-ontstaan-door-vrienden-met-als-doel-wedstrijden-organiseren'] = '/schietingen/';

export async function paginas() {
  const vandaag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date());
  const [standen, agenda, clubs, archief] = [await lees('standen'), await lees('agenda'), (await lees('clubs')).clubs, await lees('archief', [])];
  const uit = new Map(), kaart = [];
  const zet = (pad, html) => { uit.set(pad, html); kaart.push(pad); };
  const waar = s => `${s.plaats}${s.land === 'BE' ? '' : ' (' + LAND[s.land] + ')'}`;
  const sPad = s => `/standen/${slug(s.naam)}.html`;

  for (const s of standen) {
    const dicht = s.status === 'dicht', zeker = s.plaatsZeker !== false, hier = [s.lat, s.lon];
    const tijd = s.tijdelijk && s.tijdelijk.tot >= vandaag ? s.tijdelijk.tekst : '';
    const steden = Object.entries(STEDEN).map(([n, p]) => [n, km(hier, p)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const buren = standen.filter(x => x !== s && x.status !== 'dicht').map(x => [x, km(hier, [x.lat, x.lon])]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const adres = s.adres ?? `${s.plaats}, ${LAND[s.land]}`;
    zet(sPad(s), blad({
      pad: sPad(s), titel: `${s.naam}: kleiduifschieten in ${s.plaats} | Kleiduif.be`, h1: s.naam, terug: ['/standen/', 'Standen'],
      tekst: `Kleiduifschieten bij ${s.naam} in ${waar(s)}: adres, contact, route en praktische info.${dicht ? ' Momenteel gesloten.' : ''}`,
      ld: { '@type': 'SportsActivityLocation', name: s.naam, url: web(s.web) || undefined, telephone: s.tel, email: s.mail, address: s.adres ?? { '@type': 'PostalAddress', addressLocality: s.plaats, addressCountry: s.land }, geo: zeker ? { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lon } : undefined },
      inhoud: `<p class="intro-art">Kleiduifstand in ${esc(waar(s))}.</p>${dicht || tijd ? `<p><strong>${esc(dicht ? s.nota : tijd)}</strong></p>` : ''}
<dl class="feiten">${rij('Adres', esc(adres))}${rij('Contact', contact(s))}${rij('Goed om te weten', dicht ? '' : esc(s.nota))}${rij('Afstand', `${steden.map(([n, a]) => `${a} km van ${n}`).join(', ')} (in vogelvlucht)`)}${rij('Nagekeken op', s.gezien && datum(s.gezien, { day: 'numeric', month: 'long', year: 'numeric' }))}</dl>
${overDeGrens(s.land)}<p>Openingsuren en tarieven kunnen wijzigen. ${web(s.web) ? 'Kijk op de site van de stand' : 'Vraag ze na bij de stand'} voor je vertrekt.</p>
<p class="acties">${navigeer(s.adres ? `${s.naam}, ${s.adres}` : zeker ? `${s.lat},${s.lon}` : s.naam)}${web(s.web) ? `<a class="knop lijn" href="${esc(s.web)}">Website</a>` : ''}</p>
<h2>Dichtstbijzijnde andere standen</h2><ul>${buren.map(([x, a]) => `<li><a href="${sPad(x)}">${esc(x.naam)}</a> in ${esc(waar(x))}, ${a} km</li>`).join('')}</ul>`,
    }));
  }
  zet('/standen/', blad({
    pad: '/standen/', titel: 'Kleiduifschieten: standen in en rond Vlaanderen | Kleiduif.be', h1: 'Waar kan je kleiduifschieten?', terug: ['/#standen', 'Kaart'],
    tekst: `Overzicht van ${standen.length} kleiduifstanden in België en over de grens, met adres, contact en route.`,
    inhoud: `<p class="intro-art">Deze ${TEL[standen.length] ?? standen.length} vaste standen in België en over de grens volgen wij op.</p>
<ul class="stapel">${standen.map(s => `<li><a href="${sPad(s)}">${esc(s.naam)}</a><span>${esc(waar(s))}${s.status === 'dicht' ? ', gesloten' : ''}</span></li>`).join('')}</ul>
${standen.some(s => s.land !== 'BE') ? `<p>Ga je met je eigen geweer de grens over? <a href="${GRENS}">Lees wat je vooraf regelt</a></p>` : ''}
<p class="acties"><a class="knop" href="/#standen">Bekijk de kaart</a><a class="knop lijn" href="/schietingen/">Schietingen</a></p>`,
  }));

  const gebruikt = new Set(), verrijk = e => {
    const af = /^AFGELAST:?\s*/i.test(e.titel), naam = e.titel.replace(/^AFGELAST:?\s*/i, '');
    let s = `${e.start}-${slug(naam)}`, n = 2; while (gebruikt.has(s)) s = `${e.start}-${slug(naam)}-${n++}`; gebruikt.add(s);
    return { ...e, af, naam, pad: `/schietingen/${s}.html`, wanneer: e.eind && e.eind !== e.start ? `${datum(e.start)} tot en met ${datum(e.eind)}` : datum(e.start) };
  };
  // Oudste eerst, zodat een schieting haar adres houdt als ze naar het archief gaat
  const geweest = [...archief].reverse().map(verrijk), komend = agenda.filter(e => (e.eind ?? e.start) >= vandaag).map(verrijk);
  // Een kort, vast adres per schieting voor de QR-code. Het blijft werken als de naam of de datum wijzigt.
  const korte = new Map();
  for (const e of [...geweest, ...komend]) {
    const code = x => createHash('sha256').update(x).digest('hex').slice(0, 8), basis = code(String(e.id ?? e.pad).replace(/^(eigen-.*)-\d{4}-\d\d-\d\d$/, '$1'));
    const k = korte.has(basis) ? code((e.id ?? '') + e.pad) : basis; korte.set(k, e.pad); e.kort = `${SITE}/schietingen/${k}.html`;
  }
  const poster = await posters(komend.filter(e => !e.affiche && !e.af && /^(eigen|hand)-/.test(e.id)));
  for (const e of geweest) {
    const pdf = /\.pdf$/i.test(e.affiche ?? ''), aff = e.affiche ? '/' + e.affiche.split('/').map(encodeURIComponent).join('/') : '', plek = e.plaats ? ` in ${e.plaats}` : '';
    zet(e.pad, blad({
      pad: e.pad, titel: `${e.naam}, ${datum(e.start, { day: 'numeric', month: 'long', year: 'numeric' })} | Kleiduif.be`, h1: e.naam, terug: ['/schietingen/archief.html', 'Archief'],
      tekst: `${e.type ?? 'Kleiduifschieting'}${plek} op ${e.wanneer}. Deze schieting is voorbij.`, beeld: aff && !pdf ? SITE + aff : undefined,
      inhoud: `<p class="intro-art">${esc(e.type ?? 'Kleiduifschieting')}${esc(plek)}, ${esc(e.wanneer)}.</p>
<p><strong>Deze schieting is voorbij.</strong> Was je erbij? Deel je foto's in <a href="https://www.facebook.com/groups/476388579482802">onze Facebookgroep</a>.</p>
<dl class="feiten">${rij('Disciplines', esc(e.discipline))}${rij('Organisator', esc(e.organisator))}</dl>
<p class="acties"><a class="knop" href="/schietingen/">Bekijk de komende schietingen</a>${pdf ? `<a class="knop lijn" href="${aff}">Bekijk de affiche</a>` : ''}</p>
${aff && !pdf ? `<a href="${aff}"><img src="${aff}" alt="Affiche van ${esc(e.naam)}"></a>` : ''}`,
    }));
  }
  if (geweest.length) {
    const jaren = [...new Set(geweest.map(e => e.start.slice(0, 4)))].sort().reverse();
    zet('/schietingen/archief.html', blad({
      pad: '/schietingen/archief.html', titel: 'Voorbije kleiduifschietingen | Kleiduif.be', h1: 'Voorbije schietingen', terug: ['/schietingen/', 'Schietingen'],
      tekst: 'Overzicht van voorbije weideschietingen en kleiduifwedstrijden in en rond Vlaanderen.',
      inhoud: `<p class="intro-art">Schietingen die in onze kalender stonden.</p>${jaren.map(j => `<h2>${j}</h2><ul class="stapel">${geweest.filter(e => e.start.startsWith(j)).reverse().map(e => `<li><a href="${e.pad}">${esc(e.naam)}</a><span>${esc(e.wanneer)}${e.plaats ? ', ' + esc(e.plaats) : ''}</span></li>`).join('')}</ul>`).join('')}`,
    }));
  }
  for (const e of komend) {
    const pdf = /\.pdf$/i.test(e.affiche ?? ''), aff = e.affiche ? '/' + e.affiche.split('/').map(encodeURIComponent).join('/') : '';
    const plek = e.plaats ? ` in ${e.plaats}` : '', zelf = poster.get(e.pad);
    zet(e.pad, blad({
      pad: e.pad, titel: `${e.af ? 'Afgelast: ' : ''}${e.naam}, ${datum(e.start, { day: 'numeric', month: 'long', year: 'numeric' })} | Kleiduif.be`, h1: e.naam, terug: ['/schietingen/', 'Schietingen'],
      tekst: `${e.af ? 'Afgelast. ' : ''}${e.type ?? 'Kleiduifschieting'}${plek} op ${e.wanneer}. Adres, uren, contact en route.`, beeld: aff && !pdf ? SITE + aff : zelf ? SITE + zelf.replace(/\.jpg$/, '-deel.jpg') : undefined,
      ld: { '@type': 'SportsEvent', name: e.naam, sport: 'Kleiduifschieten', startDate: e.start, endDate: e.eind ?? e.start, eventStatus: `https://schema.org/Event${e.af ? 'Cancelled' : 'Scheduled'}`, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', url: SITE + e.pad, description: `${e.type ?? 'Kleiduifschieting'}${plek}, ${e.wanneer}.`, image: aff && !pdf ? SITE + aff : zelf ? [SITE + zelf.replace(/\.jpg$/, '-deel.jpg'), SITE + zelf] : undefined, location: { '@type': 'Place', name: e.plaats ?? e.adres ?? e.naam, address: e.adres ?? e.plaats ?? 'België' }, organizer: e.organisator ? { '@type': 'Organization', name: e.organisator } : undefined },
      inhoud: `<p class="intro-art">${e.af ? '<strong>Afgelast.</strong> ' : ''}${esc(e.type ?? 'Kleiduifschieting')}${esc(plek)}, ${esc(e.wanneer)}.</p>
<dl class="feiten">${rij('Adres', e.adres ? esc(e.adres) : 'Nog niet bekend, vraag het aan de organisator')}${rij('Uren', esc(e.uren ?? (e.uur ? e.uur + ' uur' : '')))}${rij('Disciplines', esc(e.discipline))}${rij('Organisator', esc(e.organisator))}${rij('Goed om te weten', esc(e.opmerking))}${rij('Contact', [contact(e), web(e.url) && `<a href="${esc(e.url)}">Naar de site van de organisator</a>`].filter(Boolean).join('<br>'))}</dl>
<p class="acties">${e.adres && !e.af ? navigeer(e.adres) : ''}${pdf ? `<a class="knop lijn" href="${aff}">Bekijk de affiche</a>` : ''}${zelf ? `<a class="knop lijn" href="${zelf.replace(/jpg$/, 'pdf')}">Affiche afdrukken</a>` : ''}<button class="knop lijn" type="button" data-deel="${SITE}${e.pad}" data-titel="${esc(e.titel)}" data-tekst="${esc([e.titel, e.wanneer, e.plaats].filter(Boolean).join(', '))}">Deel</button></p>
${aff && !pdf ? `<a href="${aff}"><img src="${aff}" alt="Affiche van ${esc(e.naam)}"></a>` : ''}${zelf ? `<a href="${zelf}"><img src="${zelf}" width="1270" height="1797" alt="Affiche van ${esc(e.naam)}"></a><p><small>Affiche gemaakt door Kleiduif.be, met de gegevens van de organisator.</small></p>` : ''}<p>${e.bevestigd && !e.af ? `<strong>De organisator bevestigde op ${datum(e.bevestigd, { day: 'numeric', month: 'long', year: 'numeric' })} dat deze schieting doorgaat.</strong> ` : ''}De gegevens komen van de organisator, die ervoor verantwoordelijk is. Vraag de uren na voor je vertrekt.</p>`,
    }));
  }
  const eerst = komend.find(e => !e.af);
  const jaar = +vandaag.slice(0, 4) + (+vandaag.slice(5, 7) > 9 ? 1 : 0);
  zet('/schietingen/', blad({
    pad: '/schietingen/', titel: `Weideschietingen en kleiduifschietingen ${jaar} in Vlaanderen | Kleiduif.be`, h1: `Kleiduifschietingen ${jaar}`, terug: ['/#agenda', 'Kalender'],
    tekst: `Kalender met weideschietingen, wedstrijden en andere kleiduifschietingen in en rond Vlaanderen in ${jaar}. Gratis je schieting doorgeven.`,
    inhoud: `<p class="intro-art">Weideschietingen, wedstrijden en andere kleiduifschietingen in en rond Vlaanderen.</p>
${eerst ? `<p>De eerstvolgende is <strong>${esc(eerst.naam)}</strong>${eerst.plaats ? ` in ${esc(eerst.plaats)}` : ''}, ${esc(eerst.wanneer)}. Kalender bijgewerkt op ${datum(vandaag, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>` : ''}
${komend.length ? `<ul class="stapel">${komend.map(e => `<li><a href="${e.pad}">${esc(e.af ? 'Afgelast: ' + e.naam : e.naam)}</a><span>${esc(e.wanneer)}${e.plaats ? ', ' + esc(e.plaats) : ''}</span></li>`).join('')}</ul>` : `<p>Nog geen schietingen voor ${jaar}. Nieuwe data verschijnen hier vanzelf.</p>`}
<p class="acties"><a class="knop" href="/#indienen">Geef je schieting door</a><a class="knop lijn" href="/#abonneer">Abonneer je agenda</a></p>
<h2>Meer weten?</h2><ul><li><a href="${WEIDEPAD}">Wat is een weideschieting?</a></li><li><a href="${DISCPAD}">De disciplines uitgelegd</a></li><li><a href="/clubs/beginnen-met-kleiduifschieten.html">Beginnen met kleiduifschieten</a></li></ul>${geweest.length ? '<p><a href="/schietingen/archief.html">Bekijk de voorbije schietingen</a></p>' : ''}`,
  }));
  zet('/clubs/', blad({
    pad: '/clubs/', titel: 'Kleiduifclubs in en rond Vlaanderen | Kleiduif.be', h1: 'Kleiduifclubs', terug: ['/#clubs', 'Kaart en clubs'],
    tekst: `${clubs.length} kleiduifclubs per provincie, met hun gemeente, federatie en website als wij die kennen.`,
    inhoud: `<p class="intro-art">${clubs.length} clubs die volgens Sport Vlaanderen enkel kleischieten aanbieden, los van hun federatie.</p>
${[...new Set(clubs.map(c => c.provincie))].map(p => `<h2>${esc(p)}</h2><ul class="stapel">${clubs.filter(c => c.provincie === p).map(c => `<li>${web(c.web) ? `<a href="${esc(c.web)}">${esc(c.naam)}</a>` : `<b>${esc(c.naam)}</b>`}<span>${esc(c.gemeente)}, ${c.federaties.map(esc).join(' en ')}</span></li>`).join('')}</ul>`).join('')}
<p>De gemeente is die van de zetel, de club kan ergens anders schieten. Bron: <a href="https://www3.sport.vlaanderen/sportdatabank.external/organisatie/List">de databank van Sport Vlaanderen</a>. Klopt er iets niet of ontbreekt je club? <a href="mailto:info@kleiduif.be?subject=Clublijst">Laat het ons weten</a>.</p>
<p class="acties"><a class="knop" href="/clubs/beginnen-met-kleiduifschieten.html">Hoe begin je?</a><a class="knop lijn" href="/standen/">Bekijk de standen</a></p>`,
  }));
  zet('/clubs/beginnen-met-kleiduifschieten.html', blad({
    pad: '/clubs/beginnen-met-kleiduifschieten.html', titel: 'Beginnen met kleiduifschieten: proberen, club en licentie | Kleiduif.be', h1: 'Beginnen met kleiduifschieten', terug: ['/clubs/', 'Clubs'],
    tekst: 'Zo begin je met kleiduifschieten in Vlaanderen: één keer proberen met een dagkaart, een club kiezen en je sportschutterslicentie halen.', inhoud: BEGINNEN,
  }));
  zet(WEIDEPAD, blad({
    pad: WEIDEPAD, titel: 'Wat is een weideschieting? Uitleg, verloop en papieren | Kleiduif.be', h1: 'Wat is een weideschieting?', terug: ['/schietingen/', 'Schietingen'],
    tekst: 'Een weideschieting is een kleiduifschieting op een tijdelijk ingerichte weide. Lees hoe het verloopt, wat je meeneemt en of je zonder licentie mag schieten.', inhoud: WEIDE,
  }));
  zet(DISCPAD, blad({
    pad: DISCPAD, titel: 'Trap, skeet, jachtparcours en compak uitgelegd | Kleiduif.be', h1: 'De disciplines van het kleiduifschieten', terug: ['/schietingen/', 'Schietingen'],
    tekst: 'Wat is het verschil tussen trap, skeet, dubbeltrap, jachtparcours, compak en DTL? Per discipline lees je waar je staat en hoe de kleiduiven vliegen.', inhoud: DISCIPLINES,
  }));
  zet(GRENS, blad({
    pad: GRENS, titel: 'Kleiduifschieten in het buitenland: pas, papieren en regels | Kleiduif.be', h1: 'Schieten in het buitenland', terug: ['/standen/', 'Standen'],
    tekst: 'Met je eigen geweer naar een kleiduifstand in Nederland? Zo regel je de Europese vuurwapenpas, de uitnodiging, de munitie en het vervoer.', inhoud: BUITENLAND,
  }));
  // De kalender op de startpagina kent zo het adres van elke schieting, voor de deelknop
  const adressen = new Map(komend.map(e => [e.id + e.start + e.titel, e.pad]));
  await writeFile(new URL('data/agenda.json', wortel), JSON.stringify(agenda.map(e => ({ ...e, pagina: adressen.get(e.id + e.start + e.titel), poster: poster.get(adressen.get(e.id + e.start + e.titel))?.slice(1) })), null, 1) + '\n');

  for (const m of ['standen', 'schietingen', 'clubs', 'index.php']) await rm(new URL(m + '/', wortel), { recursive: true, force: true });
  const schrijf = async (pad, t) => { const u = new URL('.' + pad + (pad.endsWith('/') ? 'index.html' : ''), wortel); await mkdir(new URL('.', u), { recursive: true }); await writeFile(u, t); };
  for (const [p, t] of uit) await schrijf(p, t);
  for (const [k, p] of korte) await schrijf(`/schietingen/${k}.html`, stuur(p + '?via=affiche'));
  for (const [o, n] of Object.entries(OUD)) await schrijf(o ? `/index.php/${o}.html` : '/index.php/', stuur(n));
  console.log(`${uit.size} pagina's en ${Object.keys(OUD).length} doorverwijzingen`);
  return kaart;
}
