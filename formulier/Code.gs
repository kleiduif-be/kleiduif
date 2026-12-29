/**
 * Kleiduif.be: schietingen ontvangen, goedkeuren en in de Google Agenda zetten.
 * Plak dit in een nieuw project op script.google.com. Zie LEESMIJ.md.
 */
const AGENDA_ID = '44865c3fd05795b6b62e5acbafde179bcf5d9a774a07cb2fc78a61fa944a1afb@group.calendar.google.com';   // Instellingen van de agenda > Agenda integreren > Agenda-ID
const MELD_AAN = 'info@kleiduif.be';          // Hier komt elke aanvraag toe
const VELDEN = { naam: 100, type: 20, disciplines: 150, start: 10, eind: 10, uren: 200, organisator: 100, adres: 200, tel: 40, web: 300, opmerking: 300, indiener: 150 };
const SITE = 'https://www.kleiduif.be/';
const MAP = 'Kleiduif affiches';                  // Map in Google Drive, wordt vanzelf gemaakt
const SOORTEN = ['Weideschieting', 'Wedstrijd', 'Clubdag', 'Initiatie'];
const GITHUB = 'https://api.github.com/repos/kleiduif-be/kleiduif/actions/workflows/site.yml/dispatches'; // start een update van de site
const DATUM = /^\d{4}-\d\d-\d\d$/;

function doPost(e) {
  const antwoord = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const ruw = JSON.parse(e.postData.contents);
    if (/^meld-/.test(ruw.actie)) return antwoord(melding(ruw)); // meldingen aan of uit
    if (/^bevestig/.test(ruw.actie)) return antwoord(bevestig(ruw)); // de organisator zegt of zijn schieting doorgaat
    if (ruw.actie) return antwoord(behandel(ruw)); // goedkeuren of weigeren vanop de site
    if (ruw.fax) return antwoord({ ok: true }); // robot
    const g = nakijken(ruw);
    if (!g) return antwoord({ ok: false });
    const cache = CacheService.getScriptCache(), aantal = Number(cache.get('teller') || 0);
    if (aantal >= 20) return antwoord({ ok: false }); // rem op misbruik: 20 per uur
    cache.put('teller', String(aantal + 1), 3600);
    opruimen();
    const p = PropertiesService.getScriptProperties(), id = Utilities.getUuid();
    const vandaag = Utilities.formatDate(new Date(), 'Europe/Brussels', 'yyyy-MM-dd'), dag = (p.getProperty('dagteller') || '').split('|');
    const vandaagAl = dag[0] === vandaag ? Number(dag[1]) : 0;
    if (vandaagAl >= 60) return antwoord({ ok: false });
    p.setProperty('dagteller', vandaag + '|' + (vandaagAl + 1));
    const affiche = ruw.affiche ? leesAffiche(ruw.affiche, id) : null;
    if (ruw.affiche && !affiche) return antwoord({ ok: false });
    const bestand = affiche ? map().createFile(affiche) : null;
    p.setProperty('s_' + id, JSON.stringify({ g: g, op: Date.now(), f: bestand ? bestand.getId() : '', n: bestand ? affiche.getName() : '' }));
    const over = affiche ? 'De affiche zit in de bijlage.' : 'Geen affiche meegestuurd. Keur je goed, dan maakt de site er zelf een en mailen we ze naar de organisator.';
    try { MailApp.sendEmail({ to: MELD_AAN, replyTo: g.indiener, name: 'Kleiduif.be', subject: 'Nieuwe schieting: ' + g.naam, attachments: affiche ? [affiche] : [],
      body: overzicht(g) + '\n\n' + over + '\n\nGoedkeuren of weigeren:\n' + SITE + '#goedkeuren=' + id + '\n\nDeel deze link met niemand.',
      htmlBody: opmaak({ kop: 'Nieuwe schieting', intro: [g.naam + ', doorgegeven door ' + g.organisator + '. ' + over], knop: ['Nakijken en beslissen', SITE + '#goedkeuren=' + id], rijen: rijenVan(g), slot: ['Antwoord je op deze mail, dan komt je bericht bij de organisator terecht. Stuur deze mail niet door: met de knop kan iedereen beslissen.'] }) });
    } catch (fout) { p.deleteProperty('s_' + id); if (bestand) weg(bestand.getId()); throw fout; } // dan valt de site terug op e-mail
    return antwoord({ ok: true });
  } catch (fout) { console.error(fout); return antwoord({ ok: false }); }
}

// Enkel een echte jpg of pdf, hoogstens 4 MB
function leesAffiche(a, id) {
  const data = String(a.data || ''), ext = a.ext === 'pdf' ? 'pdf' : 'jpg';
  if (!data || data.length > 5.6e6 || !/^[A-Za-z0-9+\/]+=*$/.test(data)) return null;
  const b = Utilities.base64Decode(data), begin = ext === 'pdf' ? [0x25, 0x50, 0x44, 0x46] : [0xff, 0xd8, 0xff];
  if (!begin.every((x, i) => (b[i] & 0xff) === x)) return null;
  return Utilities.newBlob(b, ext === 'pdf' ? 'application/pdf' : 'image/jpeg', id + '.' + ext);
}
function map() { const m = DriveApp.getFoldersByName(MAP); return m.hasNext() ? m.next() : DriveApp.createFolder(MAP); }
function weg(bestandId) { try { if (bestandId) DriveApp.getFileById(bestandId).setTrashed(true); } catch (fout) { console.error(fout); } }

function nakijken(r) {
  const g = {};
  for (const k in VELDEN) g[k] = String(r[k] == null ? '' : r[k]).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, VELDEN[k]);
  if (!g.naam || !g.adres || !g.organisator || !DATUM.test(g.start) || (g.eind && (!DATUM.test(g.eind) || g.eind < g.start))) return null;
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(g.indiener) || SOORTEN.indexOf(g.type) < 0 || !r.akkoord) return null;
  if (g.web && !/^https?:\/\//i.test(g.web)) g.web = '';
  return g;
}

function rijenVan(g) {
  const DAG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'], MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const dag = s => { const x = s.split('-').map(Number); return DAG[new Date(Date.UTC(x[0], x[1] - 1, x[2])).getUTCDay()] + ' ' + x[2] + ' ' + MND[x[1] - 1] + ' ' + x[0]; };
  return [['Naam', g.naam], ['Soort', g.type], ['Datum', dag(g.start) + (g.eind && g.eind > g.start ? ' tot en met ' + dag(g.eind) : '')], ['Uren', g.uren], ['Adres', g.adres], ['Disciplines', g.disciplines],
    ['Organisator', g.organisator], ['Tel', g.tel], ['Web', g.web], ['Opmerkingen', g.opmerking], ['Ingediend door', g.indiener]].filter(r => r[1]);
}
function overzicht(g) { return rijenVan(g).map(r => r[0] + ': ' + r[1]).join('\n'); }

// Vraagt een aanvraag op of beslist erover. Enkel wie de link uit de mail heeft, kent de code.
function behandel(r) {
  const id = String(r.id || ''), ruw = /^[\w-]{36}$/.test(id) && PropertiesService.getScriptProperties().getProperty('s_' + id);
  if (!ruw) return { ok: true, klaar: true };
  if (r.actie === 'beslis') { const t = beslis(id, r.ja === true); return { ok: true, tekst: t }; }
  const s = JSON.parse(ruw), uit = { ok: true, tekst: overzicht(s.g), pdf: /pdf$/.test(s.n) };
  if (s.n && !uit.pdf) try { uit.affiche = Utilities.base64Encode(DriveApp.getFileById(s.f).getBlob().getBytes()); } catch (fout) { console.error(fout); }
  return uit;
}

// Reserve, voor wie de link van het script zelf opent. De link toont enkel de gegevens. Pas de knop beslist, zodat een mailscanner niets kan goedkeuren.
function doGet(e) {
  // Reserve voor toestellen die een lege melding krijgen: wat was de laatste?
  if (e.parameter && e.parameter.melding) return ContentService.createTextOutput(PropertiesService.getScriptProperties().getProperty('MELD_LAATSTE') || '{}').setMimeType(ContentService.MimeType.JSON);
  // De site haalt hier goedgekeurde affiches op. Al de rest blijft verborgen.
  if (e.parameter && e.parameter.affiche) {
    const n = String(e.parameter.affiche), v = /^[\w-]{36}\.(jpg|pdf)$/.test(n) && PropertiesService.getScriptProperties().getProperty('a_' + n);
    let uit = { ok: false };
    if (v) try { uit = { ok: true, data: Utilities.base64Encode(DriveApp.getFileById(JSON.parse(v).f).getBlob().getBytes()) }; } catch (fout) { console.error(fout); }
    return ContentService.createTextOutput(JSON.stringify(uit)).setMimeType(ContentService.MimeType.JSON);
  }
  const id = String((e.parameter && e.parameter.id) || ''), ruw = /^[\w-]{36}$/.test(id) && PropertiesService.getScriptProperties().getProperty('s_' + id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const kop = '<meta name="viewport" content="width=device-width"><style>body{font:17px/1.5 system-ui;max-width:560px;margin:40px auto;padding:0 20px}pre{white-space:pre-wrap;font:inherit;background:#f4f4f5;padding:20px;border-radius:8px}button{font:inherit;padding:14px 22px;border:1px solid #15171a;border-radius:6px;background:#fff;margin-right:10px}.ja{background:#ff6a13;border-color:#ff6a13}</style>';
  const s = ruw ? JSON.parse(ruw) : null;
  let beeld = '';
  if (s && s.n) try { beeld = /pdf$/.test(s.n) ? '<p>De affiche is een pdf. Je vindt ze als bijlage in de mail.</p>' : '<p><img alt="Affiche" style="max-width:100%;border-radius:8px" src="data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(s.f).getBlob().getBytes()) + '"></p>'; } catch (fout) { beeld = '<p>De affiche kon niet geladen worden.</p>'; }
  const html = ruw
    ? kop + '<h1>Schieting nakijken</h1><pre>' + esc(overzicht(s.g)) + '</pre>' + beeld + '<p id="m"><button class="ja" onclick="b(true)">Goedkeuren</button><button onclick="b(false)">Weigeren</button></p>'
      + '<script>function b(j){var m=document.getElementById("m");m.textContent="Even geduld...";google.script.run.withSuccessHandler(function(t){m.textContent=t}).withFailureHandler(function(f){m.textContent="Mislukt: "+f.message}).beslis("' + id + '",j)}</script>'
    : kop + '<h1>Niets te doen</h1><p>Deze schieting is al behandeld of de link is verlopen.</p>';
  return HtmlService.createHtmlOutput(html).setTitle('Schieting nakijken');
}

function beslis(id, ja) {
  const slot = LockService.getScriptLock(); slot.waitLock(10000);
  let snel = false, gemaakt = null;
  try {
    const p = PropertiesService.getScriptProperties(), ruw = /^[\w-]{36}$/.test(id) && p.getProperty('s_' + id);
    if (!ruw) return 'Deze schieting is al behandeld.';
    const s = JSON.parse(ruw), g = s.g;
    if (ja) {
      const agenda = CalendarApp.getCalendarById(AGENDA_ID);
      if (!agenda) throw new Error('Agenda niet gevonden, kijk AGENDA_ID na.');
      const dag = s => { const d = s.split('-').map(Number); return new Date(d[0], d[1] - 1, d[2]); };
      const info = [['Organisator', g.organisator], ['Uren', g.uren], ['Disciplines', g.disciplines], ['Tel', g.tel], ['Web', g.web], ['Opmerkingen', g.opmerking], ['Affiche', s.n]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]).join('\n');
      const opties = { location: g.adres, description: info }, titel = '[' + g.type + '] ' + g.naam;
      if (g.eind && g.eind > g.start) { const na = dag(g.eind); na.setDate(na.getDate() + 1); gemaakt = agenda.createAllDayEvent(titel, dag(g.start), na, opties); }
      else gemaakt = agenda.createAllDayEvent(titel, dag(g.start), opties);
      if (s.f) p.setProperty('a_' + s.n, JSON.stringify({ f: s.f, tot: g.eind || g.start }));
      snel = startUpdate();
      g.code = Utilities.getUuid(); // hiermee kan de organisator later zelf bevestigen, wijzigen of afgelasten
      p.setProperty('b_' + g.code, JSON.stringify({ e: gemaakt.getId(), m: g.indiener, r: 0, op: Date.now(), d: g.start }));
      // Met een eigen affiche vertrekt de mail meteen. Anders wacht hij tot de site er een gemaakt heeft, zodat die mee in de bijlage zit.
      if (s.f || !snel) mailGoedgekeurd(g, snel);
      else p.setProperty('w_' + id, JSON.stringify({ g: g, u: 'eigen-' + String(gemaakt.getId()).replace(/[^\w-]/g, '').slice(0, 40) + '-', op: Date.now() }));
    } else weg(s.f);
    p.deleteProperty('s_' + id);
    return ja ? 'Goedgekeurd. De schieting staat in de agenda en verschijnt ' + (snel ? 'binnen enkele minuten' : 'bij de volgende update') + ' op de site.' : 'Geweigerd. De gegevens zijn gewist.';
  } finally { slot.releaseLock(); }
}

function mailGoedgekeurd(g, snel, pagina, bijlagen) {
  const af = !!(bijlagen && bijlagen.length);
  const klaar = pagina ? 'Ze is goedgekeurd en staat in de kalender.' : 'Ze is goedgekeurd en verschijnt ' + (snel ? 'binnen enkele minuten' : 'binnen een dag') + ' in de kalender.';
  const gratis = 'Je stuurde geen affiche mee, dus maakten we er gratis een. Ze zit in de bijlage: een pdf om af te drukken en een afbeelding voor Facebook of WhatsApp.';
  const letOp = ['Kijk de gegevens na. Ze komen letterlijk uit jouw formulier.', 'Afdrukken kan op A4 als affiche of op A5 als flyer. Vul dan onderaan bij V.U. de naam en het adres in van iemand van jullie. Dat is wettelijk verplicht.', 'Als organisator ben je zelf verantwoordelijk voor de inhoud en de verspreiding.'];
  const slot = af ? 'Klopt er iets niet, heb je zelf een affiche of gaat de schieting niet door? Antwoord op deze mail.' : 'Als organisator ben je zelf verantwoordelijk voor deze gegevens. Verandert er iets, of gaat de schieting niet door? Laat het dan zeker weten.';
  const mail = { to: g.indiener, replyTo: MELD_AAN, name: 'Kleiduif.be', subject: (pagina ? 'Je schieting staat op Kleiduif.be: ' : 'Je schieting komt op Kleiduif.be: ') + g.naam, attachments: bijlagen || [],
    body: ['Dag,', 'Bedankt om je schieting door te geven. ' + klaar + '\n' + (pagina || SITE)].concat(af ? [gratis, 'Voor je ze gebruikt:\n' + letOp.map(t => '- ' + t).join('\n')] : [overzicht(g)], [slot + (g.code ? '\nWijzigen of afgelasten kan ook hier: ' + SITE + '#bevestigen=' + g.code : ''), 'Kleiduif.be']).join('\n\n'),
    htmlBody: opmaak({ kop: pagina ? 'Je schieting staat online' : 'Je schieting is goedgekeurd', intro: ['Bedankt om je schieting door te geven. ' + klaar], knop: pagina ? ['Bekijk je schieting', pagina] : ['Bekijk de kalender', SITE + '#agenda'],
      affiche: af ? { kop: 'Je gratis affiche', tekst: gratis, lijst: letOp } : null, rijen: af ? [] : rijenVan(g).filter(r => r[0] !== 'Ingediend door'), slot: [slot], link: g.code ? ['Schieting wijzigen of afgelasten', SITE + '#bevestigen=' + g.code] : null }) };
  if (af) mail.inlineImages = { affiche: bijlagen[1] };
  try { MailApp.sendEmail(mail); } catch (fout) { console.error(fout); }
}

// Een mail in de huisstijl. Mailprogramma's kennen weinig opmaak, dus enkel tabellen en stijl per element. Alle tekst wordt onschadelijk gemaakt.
function opmaak(m) {
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), F = 'font-family:Helvetica,Arial,sans-serif;';
  const p = (t, st) => '<p style="' + F + 'margin:0 0 16px;font-size:16px;line-height:1.55;color:#24382f;' + (st || '') + '">' + esc(t) + '</p>';
  const rijen = m.rijen.map(r => '<tr><td valign="top" style="' + F + 'padding:10px 16px 10px 0;border-top:1px solid #dfe5e1;font-size:14px;line-height:1.5;color:#5a6d65;width:112px">' + esc(r[0]) + '</td><td valign="top" style="' + F + 'padding:10px 0;border-top:1px solid #dfe5e1;font-size:15px;line-height:1.5;color:#0d2a22;word-break:break-word">' + esc(r[1]) + '</td></tr>').join('');
  const vak = (inhoud, st) => '<tr><td style="padding:0 32px;' + (st || '') + '">' + inhoud + '</td></tr>';
  return '<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>'
    + '<body style="margin:0;padding:0;background:#eef1ee"><div style="display:none;max-height:0;overflow:hidden">' + esc(m.intro[m.intro.length - 1]) + '</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef1ee"><tr><td align="center" style="padding:24px 12px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;border-radius:10px;overflow:hidden;text-align:left">'
    + '<tr><td bgcolor="#0d2a22" style="padding:26px 32px 30px;border-bottom:4px solid #ff6a13"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:12px"><img src="' + SITE + 'merk/mail-logo.png" width="44" height="44" alt="" style="display:block;border:0"></td><td style="' + F + 'font-size:18px;font-weight:bold;color:#ffffff">Kleiduif.be</td></tr></table>'
    + '<h1 style="' + F + 'margin:26px 0 0;font-size:30px;line-height:1.15;letter-spacing:-.6px;font-weight:bold;color:#ffffff">' + esc(m.kop) + '</h1></td></tr>'
    + vak(m.intro.map(t => p(t)).join(''), 'padding-top:30px')
    + vak('<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#ff6a13" style="border-radius:6px"><a href="' + esc(m.knop[1]) + '" style="' + F + 'display:inline-block;padding:15px 26px;font-size:16px;font-weight:bold;color:#14100d;text-decoration:none">' + esc(m.knop[0]) + '</a></td></tr></table>', 'padding-top:6px;padding-bottom:30px')
    + (m.affiche ? vak('<h2 style="' + F + 'margin:0 0 14px;font-size:21px;line-height:1.25;letter-spacing:-.3px;color:#0d2a22">' + esc(m.affiche.kop) + '</h2><img src="cid:affiche" width="240" alt="Je affiche" style="display:block;width:240px;max-width:100%;height:auto;border:1px solid #dfe5e1;border-radius:6px;margin:0 0 20px">' + p(m.affiche.tekst)
      + '<ul style="margin:0 0 18px;padding:0 0 0 20px">' + m.affiche.lijst.map(t => '<li style="' + F + 'margin:0 0 8px;font-size:16px;line-height:1.5;color:#24382f">' + esc(t) + '</li>').join('') + '</ul>') : '')
    + (rijen ? vak('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #dfe5e1">' + rijen + '</table>', 'padding-bottom:24px') : '')
    + vak(m.slot.map(t => p(t, 'font-size:15px;color:#465a51;')).join('') + (m.link ? '<p style="' + F + 'margin:0 0 16px;font-size:15px;line-height:1.55"><a href="' + esc(m.link[1]) + '" style="color:#0d2a22">' + esc(m.link[0]) + '</a></p>' : ''), 'padding-bottom:14px')
    + '<tr><td bgcolor="#f3f5f2" style="' + F + 'padding:20px 32px;font-size:13px;line-height:1.6;color:#5a6d65"><a href="' + SITE + '" style="color:#0d2a22;font-weight:bold;text-decoration:none">www.kleiduif.be</a><br>Schietkalender, standen en clubs in en rond Vlaanderen</td></tr>'
    + '</table></td></tr></table></body></html>';
}

// Draait mee om de 5 minuten: staat de schieting met haar affiche op de site, dan vertrekt de mail. Na een uur vertrekt hij hoe dan ook.
function mailAffiches(p, agenda) {
  p.getKeys().filter(k => k.indexOf('w_') === 0).forEach(k => {
    const w = JSON.parse(p.getProperty(k)), e = (agenda || []).filter(x => String(x.id).indexOf(w.u) === 0)[0], oud = Date.now() - w.op > 36e5;
    const pagina = e && /^\/schietingen\/[\w-]+\.html$/.test(e.pagina || '') ? SITE + e.pagina.slice(1) : '';
    let bijlagen = [];
    if (e && /^data\/posters\/[\w-]+\.jpg$/.test(e.poster || '')) try {
      const naam = 'Affiche ' + w.g.naam.replace(/[^\wÀ-ÿ -]/g, '').replace(/ +/g, ' ').trim().slice(0, 60);
      bijlagen = [['pdf', 'application/pdf', 0x25], ['jpg', 'image/jpeg', 0xff]].map(s => {
        const r = UrlFetchApp.fetch(SITE + e.poster.replace(/jpg$/, s[0]), { muteHttpExceptions: true }), b = r.getResponseCode() === 200 ? r.getBlob().getBytes() : [];
        if ((b[0] & 0xff) !== s[2]) throw new Error('affiche nog niet klaar');
        return Utilities.newBlob(b, s[1], naam + '.' + s[0]);
      });
    } catch (fout) { bijlagen = []; console.error(fout); }
    if (!bijlagen.length && !oud) return; // volgende keer opnieuw kijken
    p.deleteProperty(k); // eerst wissen, zodat niemand de mail twee keer krijgt
    mailGoedgekeurd(w.g, false, pagina, bijlagen);
  });
}

/* ===== Gaat de schieting door? =====
 * Vier weken voor de schieting krijgt de organisator een mail met de vraag of alles doorgaat, en zonder antwoord nog een keer tien dagen ervoor.
 * Blijft het stil, dan blijft alles staan zoals het is. De site wijzigt nooit iets uit zichzelf: enkel een antwoord van de organisator telt.
 */
const zonderBevestigd = t => String(t || '').replace(/(\n|<br\s*\/?>)?Bevestigd: ?[\d-]*/gi, '');
const dagVan = d => Utilities.formatDate(d, 'Europe/Brussels', 'yyyy-MM-dd');
function schietingVan(b) {
  let ev = null; try { ev = CalendarApp.getCalendarById(AGENDA_ID).getEventById(b.e); } catch (fout) { console.error(fout); }
  if (!ev) return null;
  const heel = ev.isAllDayEvent(), start = dagVan(heel ? ev.getAllDayStartDate() : ev.getStartTime()), eind = dagVan(heel ? new Date(ev.getAllDayEndDate().getTime() - 432e5) : ev.getEndTime());
  const titel = ev.getTitle().replace(/^\[[^\]]*\]\s*/, ''), uit = String(ev.getDescription() || '').split(/\n|<br\s*\/?>/i).map(x => x.match(/^(Organisator|Uren|Tel): ?(.+)$/i)).filter(Boolean).reduce((o, m) => { o[m[1].toLowerCase()] = m[2].replace(/<[^>]*>/g, ''); return o; }, {});
  return { ev: ev, af: /^AFGELAST/i.test(titel), g: { naam: titel.replace(/^AFGELAST\s*:?\s*/i, ''), start: start, eind: eind > start ? eind : '', uren: uit.uren, adres: ev.getLocation(), organisator: uit.organisator, tel: uit.tel } };
}

function vraagBevestiging(p) {
  const nu = Date.now(), vandaag = dagVan(new Date()), uur = Number(Utilities.formatDate(new Date(), 'Europe/Brussels', 'H'));
  if (uur < 9 || uur >= 20 || p.getProperty('VRAAG_DAG') === vandaag) return;
  p.setProperty('VRAAG_DAG', vandaag);
  p.getKeys().filter(k => k.indexOf('b_') === 0).forEach(k => { try {
    const b = JSON.parse(p.getProperty(k)), s = schietingVan(b);
    if (!s || (s.g.eind || s.g.start) < vandaag) { p.deleteProperty(k); return; } // voorbij of gewist: ook het e-mailadres gaat weg
    if (s.af) return;
    if (s.g.start !== b.d) { b.d = s.g.start; b.r = 0; b.j = ''; b.op = nu; s.ev.setDescription(zonderBevestigd(s.ev.getDescription())); p.setProperty(k, JSON.stringify(b)); } // andere datum: opnieuw vragen
    const dagen = Math.round((Date.parse(s.g.start) - Date.parse(vandaag)) / 864e5), dag = 864e5, link = SITE + '#bevestigen=' + k.slice(2);
    if (b.j || dagen < 1) return;
    const eerste = !b.r && dagen <= 28 && dagen >= 2 && nu - b.op >= 5 * dag, tweede = b.r === 1 && dagen <= 10 && dagen >= 3 && nu - b.t >= 5 * dag - 36e5;
    if (eerste || tweede) {
      b.r++; b.t = nu; p.setProperty(k, JSON.stringify(b));
      const intro = 'Binnenkort is het zover. Kloppen de gegevens nog, en is de vergunning in orde? Laat het ons weten, dan staan schutters niet voor een lege weide.';
      const slot = 'Als organisator ben je zelf verantwoordelijk voor de juistheid van deze gegevens. Horen we niets, dan blijft je schieting staan zoals ze is.' + (tweede ? '' : ' Wacht je nog op de vergunning? Bevestig dan zodra je ze hebt.');
      MailApp.sendEmail({ to: b.m, replyTo: MELD_AAN, name: 'Kleiduif.be', subject: (tweede ? 'Herinnering: gaat' : 'Gaat') + ' je schieting door? ' + s.g.naam,
        body: ['Dag,', intro, overzicht(s.g), 'Bevestigen, wijzigen of afgelasten:\n' + link, slot, 'Kleiduif.be'].join('\n\n'),
        htmlBody: opmaak({ kop: 'Gaat je schieting door?', intro: [intro], knop: ['Bevestigen of wijzigen', link], rijen: rijenVan(s.g), slot: [slot] }) });
    }
  } catch (fout) { console.error(fout); } });
}

// De knoppen op de site. Enkel wie de link uit de mail heeft, kent de code.
function bevestig(r) {
  const k = 'b_' + String(r.id || ''), slot = LockService.getScriptLock(), p = PropertiesService.getScriptProperties();
  if (!/^b_[\w-]{36}$/.test(k)) return { ok: true, klaar: true };
  slot.waitLock(20000);
  try {
    const ruw = p.getProperty(k), b = ruw && JSON.parse(ruw), s = b && schietingVan(b);
    if (!s || (s.g.eind || s.g.start) < dagVan(new Date())) return { ok: true, klaar: true };
    if (r.actie === 'bevestig-lees') return { ok: true, tekst: overzicht(s.g), af: s.af, op: /^\d/.test(b.j || '') ? b.j : '' };
    if (s.af) return { ok: true, af: true };
    const bericht = (onderwerp, zin) => { try { MailApp.sendEmail({ to: MELD_AAN, replyTo: b.m, name: 'Kleiduif.be', subject: onderwerp + ': ' + s.g.naam, body: zin + '\n\n' + overzicht(s.g), htmlBody: opmaak({ kop: onderwerp, intro: zin.split('\n').filter(String), knop: ['Open je Schietkalender', 'https://calendar.google.com/calendar/r'], rijen: rijenVan(s.g), slot: ['Antwoord je op deze mail, dan komt je bericht bij de organisator terecht.'] }) }); return true; } catch (fout) { console.error(fout); return false; } };
    if (r.wat === 'ja') {
      b.j = dagVan(new Date()); s.ev.setDescription(zonderBevestigd(s.ev.getDescription()) + '\nBevestigd: ' + b.j); p.setProperty(k, JSON.stringify(b)); startUpdate();
      return { ok: true };
    }
    if (r.wat === 'nee') {
      s.ev.setTitle(s.ev.getTitle().replace(/^(\[[^\]]*\]\s*)?/, '$1AFGELAST: ')); startUpdate();
      bericht('Afgelast door de organisator', 'De organisator zette deze schieting op afgelast. Ze staat zo binnen enkele minuten op de site. Was het een vergissing, haal dan AFGELAST: weg uit de titel in je agenda.');
      return { ok: true };
    }
    const tekst = String(r.tekst || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 500);
    if (r.wat !== 'anders' || !tekst || (b.w || 0) >= 5) return { ok: false };
    if (!bericht('Wijziging gevraagd', 'De organisator vraagt een wijziging. Pas ze aan in je agenda, dan volgt de site vanzelf.\n' + tekst)) return { ok: false };
    b.w = (b.w || 0) + 1; b.j = 'wijziging'; p.setProperty(k, JSON.stringify(b));
    return { ok: true };
  } finally { slot.releaseLock(); }
}

// Laat GitHub de site meteen bijwerken. Zonder sleutel, of als het mislukt, volgt de schieting bij de volgende gewone update.
function startUpdate() {
  try {
    const sleutel = PropertiesService.getScriptProperties().getProperty('GITHUB_SLEUTEL');
    if (!sleutel) return false;
    const r = UrlFetchApp.fetch(GITHUB, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ ref: 'main' }), muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + sleutel.trim(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    const goed = r.getResponseCode() >= 200 && r.getResponseCode() < 300;
    if (!goed) console.error('GitHub antwoordt ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
    return goed;
  } catch (fout) { console.error(fout); return false; }
}

// Ook als je zelf iets toevoegt, wijzigt of wist in de Schietkalender
function agendaGewijzigd() { startUpdate(); }

// Eén keer zelf uitvoeren nadat je GITHUB_SLEUTEL hebt ingevuld bij de scripteigenschappen
function instellen() {
  if (!PropertiesService.getScriptProperties().getProperty('GITHUB_SLEUTEL')) throw new Error('Vul eerst GITHUB_SLEUTEL in bij Projectinstellingen > Scripteigenschappen.');
  if (!startUpdate()) throw new Error('De sleutel werkt niet. Kijk na of hij juist is en het recht Actions: Read and write heeft.');
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'agendaGewijzigd')) ScriptApp.newTrigger('agendaGewijzigd').forUserCalendar(AGENDA_ID).onEventUpdated().create();
  meldInstellen();
  console.log('Alles werkt. De site wordt nu bijgewerkt, en vanaf nu telkens als de agenda verandert. Ook de meldingen staan klaar.');
}

// Onbehandelde aanvragen na 60 dagen wissen, affiches een maand na de schieting
function opruimen() {
  const p = PropertiesService.getScriptProperties(), alles = p.getProperties();
  for (const k in alles) {
    if (k.indexOf('s_') !== 0 && k.indexOf('a_') !== 0) continue;
    const v = JSON.parse(alles[k]), oud = k[0] === 's' ? Date.now() - v.op > 60 * 864e5 : Date.now() - Date.parse(v.tot) > 31 * 864e5;
    if (oud) { weg(v.f); p.deleteProperty(k); }
  }
}

/* ===== Meldingen op telefoon en computer =====
 * Wie in de app op "Zet meldingen aan" tikt, wordt hier bewaard onder m_...: enkel het technische adres van het toestel en twee sleutels.
 * Om de 5 minuten kijkt meldNieuws of er op de site een schieting bijkwam of afgelast werd. Zo klopt de link in de melding altijd.
 * De versleuteling volgt de open standaarden van het web (RFC 8291, 8188 en 8292). De geheime sleutel wordt hier zelf gemaakt en verlaat dit script nooit.
 */
const MELD_MAX = 1100, MELD_VAN = 8, MELD_TOT = 22, MELD_AVOND = 18; // aantal toestellen, de uren waartussen we meldingen sturen, en vanaf wanneer de herinnering voor morgen vertrekt
const MELD_DIENST = /^https:\/\/(fcm\.googleapis\.com|[\w-]+\.google\.com\/fcm|updates\.push\.services\.mozilla\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)\/[\x21-\x7e]+$/;

function melding(r) {
  const p = PropertiesService.getScriptProperties();
  if (r.actie === 'meld-sleutel') { const s = p.getProperty('MELD_PUBLIEK'); return s ? { ok: true, sleutel: s } : { ok: false }; }
  const e = String(r.e || ''), naam = 'm_' + webtekst(hash(bytes(e))).slice(0, 24);
  if (r.actie === 'meld-uit') { p.deleteProperty(naam); return { ok: true }; }
  if (r.actie !== 'meld-aan' || e.length > 1000 || !MELD_DIENST.test(e) || !p.getProperty('MELD_PUBLIEK')) return { ok: false };
  const waarde = [e, String(r.p || ''), String(r.a || '')].join('|');
  if (p.getProperty(naam) === waarde) return { ok: true }; // al gekend
  if (!/^[\w-]{87}$/.test(r.p) || !/^[\w-]{22}$/.test(r.a) || !opCurve(punt(vanWeb(r.p)))) return { ok: false };
  const cache = CacheService.getScriptCache(), aantal = Number(cache.get('meldteller') || 0);
  if (aantal >= 400) return { ok: false }; // rem op misbruik
  cache.put('meldteller', String(aantal + 1), 3600);
  const n = p.getKeys().filter(k => k.indexOf('m_') === 0).length;
  if (n >= MELD_MAX) return { ok: false, vol: true };
  // Meteen een eerste melding. Komt die niet aan, dan bewaren we het toestel niet.
  const uit = verstuur([waarde], { titel: 'Je meldingen staan aan', tekst: 'Je hoort het als er een schieting bijkomt, en de avond voor elke schieting.', url: '/#agenda', aantal: 0 });
  if (uit.goed !== 1) return { ok: false };
  p.setProperty(naam, waarde);
  if (n + 1 === MELD_MAX - 200) try { MailApp.sendEmail({ to: MELD_AAN, name: 'Kleiduif.be', subject: 'Bijna vol: meldingen', body: 'Er zijn nu ' + (n + 1) + ' toestellen met meldingen. Er is plaats voor ' + MELD_MAX + '.' }); } catch (fout) { console.error(fout); }
  return { ok: true };
}

// Draait om de 5 minuten. Een schieting telt pas mee als ze er twee keer na elkaar staat, zodat een tikfout die je meteen verbetert niemand stoort.
function meldNieuws() {
  const slot = LockService.getScriptLock(); if (!slot.tryLock(1000)) return;
  let berichten = [];
  const p = PropertiesService.getScriptProperties();
  try {
    if (p.getProperty('MELD_GEKEND') === null) return; // eerst instellen
    const agenda = haalAgenda(); mailAffiches(p, agenda); vraagBevestiging(p); if (!agenda) return;
    const nu = new Date(), vandaag = Utilities.formatDate(nu, 'Europe/Brussels', 'yyyy-MM-dd'), uur = Number(Utilities.formatDate(nu, 'Europe/Brussels', 'H'));
    const gekend = leesGekend(p), nieuw = [], weg = [], mag = uur >= MELD_VAN && uur < MELD_TOT, gezien = {};
    agenda.forEach(e => {
      const tot = e.eind || e.start, k = sleutelVan(e); if (tot < vandaag || gezien[k]) return;
      gezien[k] = true;
      // n: net gezien, k: gekend, x: net afgelast, a: afgelast
      const oud = gekend[k] ? gekend[k].s : '';
      let s = oud;
      if (!oud) s = isAf(e) ? 'a' : 'n';
      else if (oud === 'n') { if (isAf(e)) s = 'a'; else if (mag) { s = 'k'; nieuw.push(e); } }
      else if (oud === 'k' && isAf(e)) s = 'x';
      else if (oud === 'x') { if (!isAf(e)) s = 'k'; else if (mag) { s = 'a'; weg.push(e); } }
      else if (oud === 'a' && !isAf(e)) s = 'n';
      gekend[k] = { s: s, tot: tot };
    });
    // Weer verdwenen voor de melding vertrok: vergeten. Verder enkel opruimen wat voorbij is, zodat een haperende bron niets dubbel meldt.
    for (const k in gekend) if (gekend[k].tot < vandaag || (gekend[k].s === 'n' && !gezien[k])) delete gekend[k];
    bewaarGekend(p, gekend); // eerst bewaren, dan sturen: liever een melding te weinig dan twee keer dezelfde
    berichten = opstellen(nieuw, weg);
    // De avond voor een schieting: één herinnering per dag, ook als er meer schietingen zijn
    const morgen = Utilities.formatDate(new Date(nu.getTime() + 864e5), 'Europe/Brussels', 'yyyy-MM-dd');
    if (uur >= MELD_AVOND && uur < MELD_TOT && p.getProperty('MELD_HERINNERD') !== morgen) {
      p.setProperty('MELD_HERINNERD', morgen); // ook hier: eerst bewaren, dan sturen
      const gehad = {}, net = nieuw.map(sleutelVan);
      const lijst = agenda.filter(e => { const k = sleutelVan(e); if (e.start !== morgen || isAf(e) || gehad[k] || !gekend[k] || gekend[k].s !== 'k' || net.indexOf(k) >= 0) return false; gehad[k] = true; return true; });
      if (lijst.length) berichten.push(herinnering(lijst));
    }
  } finally { slot.releaseLock(); }
  if (!berichten.length) return;
  const alles = p.getProperties(), toestellen = Object.keys(alles).filter(k => k.indexOf('m_') === 0);
  berichten.forEach(b => {
    p.setProperty('MELD_LAATSTE', JSON.stringify(b));
    const uit = verstuur(toestellen.filter(k => alles[k]).map(k => alles[k]), b);
    uit.dood.forEach(w => { const k = toestellen.filter(t => alles[t] === w)[0]; delete alles[k]; p.deleteProperty(k); });
    console.log(b.titel + ': ' + uit.goed + ' verstuurd, ' + uit.dood.length + ' toestellen verwijderd, ' + uit.fout + ' mislukt');
  });
}

function haalAgenda() {
  try {
    const r = UrlFetchApp.fetch(SITE + 'data/agenda.json?m=' + Date.now(), { muteHttpExceptions: true });
    const a = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;
    return Array.isArray(a) ? a.filter(e => e && e.id && e.titel && DATUM.test(e.start)) : null;
  } catch (fout) { console.error(fout); return null; }
}
const isAf = e => /^AFGELAST/i.test(e.titel), naamVan = e => String(e.titel).replace(/^AFGELAST\s*:?\s*/i, '');
// Een andere datum voor dezelfde schieting is geen nieuwe schieting
const sleutelVan = e => webtekst(hash(bytes(String(e.id).replace(/^(eigen-.*)-\d{4}-\d\d-\d\d$/, '$1')))).slice(0, 8);
function leesGekend(p) { const uit = {}; ['', '_2', '_3'].map(x => p.getProperty('MELD_GEKEND' + x) || '').join(' ').split(' ').filter(String).forEach(x => { uit[x.slice(0, 8)] = { s: x[8], tot: x.slice(9) }; }); return uit; }
function bewaarGekend(p, g) { // een eigenschap mag hoogstens 9 kB zijn, dus verdeeld over drie: samen 1300 schietingen
  const alles = Object.keys(g).map(k => k + g[k].s + g[k].tot);
  ['', '_2', '_3'].forEach((x, i) => { const v = alles.slice(i * 440, (i + 1) * 440).join(' '); if (v || !i) p.setProperty('MELD_GEKEND' + x, v); else p.deleteProperty('MELD_GEKEND' + x); });
}

function opstellen(nieuw, weg) {
  const DAG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'], MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const kort = (s, n) => s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
  const d = s => { const x = s.split('-').map(Number); return { dag: DAG[new Date(Date.UTC(x[0], x[1] - 1, x[2])).getUTCDay()], d: x[2], m: x[1], mnd: MND[x[1] - 1] }; };
  const wanneer = e => { const a = d(e.start), b = e.eind && e.eind > e.start ? d(e.eind) : null; return b ? a.d + (a.m === b.m ? '' : ' ' + a.mnd) + ' tot ' + b.d + ' ' + b.mnd : a.dag + ' ' + a.d + ' ' + a.mnd; };
  const waar = e => e.plaats ? ' in ' + kort(String(e.plaats), 60) : '', hoofd = s => s[0].toUpperCase() + s.slice(1);
  const pagina = e => /^\/schietingen\/[\w-]+\.html$/.test(e.pagina || '') ? e.pagina : '/#agenda';
  const uit = [];
  if (nieuw.length === 1) uit.push({ titel: 'Nieuw: ' + kort(naamVan(nieuw[0]), 80), tekst: hoofd(wanneer(nieuw[0])) + waar(nieuw[0]) + '. Tik voor alle info.', url: pagina(nieuw[0]), aantal: 1 });
  if (nieuw.length > 1) {
    const s = nieuw.slice().sort((a, b) => a.start < b.start ? -1 : 1), eerste = s.slice(0, 3).map(e => kort(naamVan(e), 40) + ' (' + d(e.start).d + '/' + d(e.start).m + ')');
    uit.push({ titel: nieuw.length + ' nieuwe schietingen', tekst: eerste.join(', ') + (s.length > 3 ? ' en nog ' + (s.length - 3) : '') + '.', url: '/#agenda', aantal: nieuw.length });
  }
  weg.slice(0, 3).forEach(e => uit.push({ titel: 'Afgelast: ' + kort(naamVan(e), 80), tekst: hoofd(wanneer(e)) + waar(e) + ' gaat niet door.', url: pagina(e), aantal: 1 }));
  return uit;
}

// "Morgen: ..." met de uren van die dag, het weer ter plaatse en een link naar de route
function herinnering(lijst) {
  const kort = (s, n) => s.length > n ? s.slice(0, n - 1).trim() + '…' : s, hoofd = s => s[0].toUpperCase() + s.slice(1);
  if (lijst.length > 1) {
    const n = lijst.slice(0, 4).map(e => kort(String(e.plaats || naamVan(e)), 40)), nog = lijst.length - n.length;
    return { titel: 'Morgen ' + lijst.length + ' schietingen', tekst: (nog ? n.join(', ') + ' en nog ' + nog : n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1]) + '. Tik voor de uren en de route.', url: '/#agenda', aantal: 0, ttl: 50400 };
  }
  const e = lijst[0], uren = urenVan(e), weer = weerMorgen(e), plek = e.plaats ? 'In ' + kort(String(e.plaats), 60) : '';
  const uit = { titel: 'Morgen: ' + kort(naamVan(e), 80), tekst: [hoofd([plek, uren].filter(String).join(', ') || ' ').trim(), weer, e.adres ? 'Bekijk de route en alle info' : 'Tik voor alle info'].filter(String).join('. ') + '.',
    url: /^\/schietingen\/[\w-]+\.html$/.test(e.pagina || '') ? e.pagina : '/#agenda', aantal: 0, ttl: 50400 };
  if (e.adres) uit.route = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(kort(String(e.adres), 150));
  return uit;
}
// Bij een schieting van meer dagen: enkel de uren van de eerste dag
function urenVan(e) {
  const t = String(e.uren || (e.uur ? e.uur + ' uur' : '')).trim(); if (!t) return '';
  const DAG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'], x = e.start.split('-').map(Number), dag = DAG[new Date(Date.UTC(x[0], x[1] - 1, x[2])).getUTCDay()];
  const deel = t.split(/\s*[,;]\s*/).filter(d => d.toLowerCase().indexOf(dag + ' ') === 0)[0];
  const u = deel ? deel.slice(dag.length + 1) : t;
  return u.length > 60 ? '' : u;
}
function weerMorgen(e) {
  if (!Array.isArray(e.pos) || !e.pos.every(x => typeof x === 'number')) return '';
  try {
    const r = UrlFetchApp.fetch('https://api.open-meteo.com/v1/forecast?latitude=' + e.pos[0] + '&longitude=' + e.pos[1] + '&daily=temperature_2m_max,precipitation_probability_max,wind_speed_10m_max&timezone=Europe%2FBrussels&start_date=' + e.start + '&end_date=' + e.start, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return '';
    const d = JSON.parse(r.getContentText()).daily, max = d.temperature_2m_max[0], nat = d.precipitation_probability_max[0], wind = d.wind_speed_10m_max[0];
    if (typeof max !== 'number') return '';
    return 'Tot ' + Math.round(max) + '°' + (typeof nat === 'number' ? ', ' + (nat < 20 ? 'droog' : nat + '% kans op regen') : '') + (typeof wind === 'number' && wind >= 30 ? ', wind tot ' + Math.round(wind) + ' km/u' : '');
  } catch (fout) { console.error(fout); return ''; } // zonder weer vertrekt de herinnering ook
}

// Stuurt een bericht naar een lijst toestellen ("adres|sleutel|geheim")
function verstuur(lijst, bericht) {
  const p = PropertiesService.getScriptProperties(), prive = getal(vanWeb(p.getProperty('MELD_PRIVE'))), publiek = p.getProperty('MELD_PUBLIEK'), uit = { goed: 0, fout: 0, dood: [] };
  const ik = sleutelpaar(), inhoud = bytes(JSON.stringify(bericht)), tokens = {};
  const maak = w => {
    const d = w.split('|'), dienst = d[0].match(/^https:\/\/[^\/]+/)[0];
    if (!tokens[dienst]) tokens[dienst] = bewijs(dienst, prive);
    return { url: d[0], method: 'post', muteHttpExceptions: true, contentType: 'application/octet-stream', payload: metTeken(versleutel(inhoud, vanWeb(d[1]), vanWeb(d[2]), ik, toeval(16))),
      headers: { Authorization: 'vapid t=' + tokens[dienst] + ', k=' + publiek, TTL: String(bericht.ttl || 172800), Urgency: 'high', 'Content-Encoding': 'aes128gcm' } };
  };
  const leeg = v => { const o = { url: v.url, method: 'post', muteHttpExceptions: true, headers: { Authorization: v.headers.Authorization, TTL: v.headers.TTL, Urgency: 'high' } }; return o; };
  for (let ronde = 0, wie = lijst; ronde < 2 && wie.length; ronde++) {
    const opnieuw = [];
    for (let i = 0; i < wie.length; i += 50) {
      const deel = wie.slice(i, i + 50), vragen = [], van = [];
      deel.forEach(w => { try { vragen.push(maak(w)); van.push(w); } catch (fout) { console.error(fout); uit.fout++; } });
      if (!vragen.length) continue;
      const stuur = v => { try { return UrlFetchApp.fetchAll(v); } catch (fout) { console.error('Met inhoud lukt niet, we sturen een lege melding: ' + fout); return UrlFetchApp.fetchAll(v.map(leeg)); } };
      let a; try { a = stuur(vragen); } catch (fout) { console.error(fout); van.forEach(w => opnieuw.push(w)); continue; }
      a.forEach((r, j) => {
        const c = r.getResponseCode();
        if (c >= 200 && c < 300) uit.goed++;
        else if (c === 404 || c === 410) uit.dood.push(van[j]);
        else if (c === 429 || c >= 500) opnieuw.push(van[j]);
        else { uit.fout++; console.error('Meldingsdienst antwoordt ' + c + ': ' + r.getContentText().slice(0, 200)); }
      });
    }
    if (ronde === 1) uit.fout += opnieuw.length; else if (opnieuw.length) Utilities.sleep(3000);
    wie = opnieuw;
  }
  return uit;
}

function meldInstellen() {
  const p = PropertiesService.getScriptProperties();
  // Rekent dit script juist? Vergelijk met het voorbeeld uit de standaard (RFC 8291).
  const proef = webtekst(versleutel(bytes('When I grow up, I want to be a watermelon'), vanWeb('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'), vanWeb('BTBZMqHH6r4Tts7J_aSIgg'),
    paarVan(getal(vanWeb('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'))), vanWeb('DGv6ra1nlYgDCS1FRnbzlw')));
  if (proef !== 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN') throw new Error('De meldingen rekenen niet juist. Stuur een screenshot van deze fout door.');
  if (!p.getProperty('MELD_PRIVE')) { const s = sleutelpaar(); p.setProperty('MELD_PRIVE', webtekst(vanGetal(s.d))); p.setProperty('MELD_PUBLIEK', webtekst(s.pub)); }
  if (p.getProperty('MELD_GEKEND') === null) { // wat er nu al staat, is geen nieuws
    const a = haalAgenda(); if (!a) throw new Error('De site was even niet bereikbaar. Voer instellen opnieuw uit.');
    const g = {}; a.forEach(e => { g[sleutelVan(e)] = { s: isAf(e) ? 'a' : 'k', tot: e.eind || e.start }; }); bewaarGekend(p, g);
  }
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'meldNieuws')) ScriptApp.newTrigger('meldNieuws').timeBased().everyMinutes(5).create();
}

// Zelf uitvoeren als je wil weten hoeveel toestellen meldingen kregen
function meldStand() { console.log(PropertiesService.getScriptProperties().getKeys().filter(k => k.indexOf('m_') === 0).length + ' toestellen hebben meldingen aan staan.'); }

// ----- Bytes -----
const metTeken = b => b.map(x => x > 127 ? x - 256 : x), zonderTeken = b => Array.from(b, x => x & 255); // Google werkt met -128 tot 127
const bytes = s => { const u = unescape(encodeURIComponent(s)), b = []; for (let i = 0; i < u.length; i++) b.push(u.charCodeAt(i)); return b; };
const webtekst = b => Utilities.base64EncodeWebSafe(metTeken(b)).replace(/=+$/, '');
const vanWeb = s => zonderTeken(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4)));
const hash = b => zonderTeken(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, metTeken(b)));
const hmac = (sleutel, b) => zonderTeken(Utilities.computeHmacSha256Signature(metTeken(b), metTeken(sleutel)));
const toeval = n => hash(bytes(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid())).slice(0, n);
const getal = b => BigInt('0x' + b.map(x => ('0' + x.toString(16)).slice(-2)).join(''));
const vanGetal = g => { const h = ('0'.repeat(64) + g.toString(16)).slice(-64), b = []; for (let i = 0; i < 64; i += 2) b.push(parseInt(h.substr(i, 2), 16)); return b; };

// ----- Kromme P-256 -----
const KP = BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), KN = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
const KB = BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
const KG = [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
const G0 = BigInt(0), G1 = BigInt(1), G2 = BigInt(2), G3 = BigInt(3), G4 = BigInt(4), G8 = BigInt(8);
const rest = (a, m) => { const r = a % m; return r < G0 ? r + m : r; };
function omgekeerde(a, m) { let x = rest(a, m), y = m, u = G1, v = G0; while (x > G1) { const q = y / x; [y, x] = [x, y % x]; [v, u] = [u, v - q * u]; } return rest(u, m); }
const opCurve = q => !!q && q[0] < KP && q[1] < KP && rest(q[1] * q[1] - (q[0] * q[0] * q[0] - G3 * q[0] + KB), KP) === G0;
const punt = b => b.length === 65 && b[0] === 4 ? [getal(b.slice(1, 33)), getal(b.slice(33))] : null;
function dubbel(a) {
  if (!a) return null;
  const y2 = a[1] * a[1] % KP, s = G4 * a[0] * y2 % KP, z2 = a[2] * a[2] % KP, m = G3 * (a[0] - z2) * (a[0] + z2) % KP, x = rest(m * m - G2 * s, KP);
  return [x, rest(m * (s - x) - G8 * y2 * y2, KP), rest(G2 * a[1] * a[2], KP)];
}
function plus(a, q) { // a in Jacobi-vorm, q gewoon
  if (!a) return [q[0], q[1], G1];
  const z2 = a[2] * a[2] % KP, h = rest(q[0] * z2 - a[0], KP), r = rest(q[1] * z2 % KP * a[2] - a[1], KP);
  if (h === G0) return r === G0 ? dubbel(a) : null;
  const h2 = h * h % KP, h3 = h2 * h % KP, v = a[0] * h2 % KP, x = rest(r * r - h3 - G2 * v, KP);
  return [x, rest(r * (v - x) - a[1] * h3, KP), h * a[2] % KP];
}
function maal(k, q) {
  let a = null; for (const c of k.toString(2)) { a = dubbel(a); if (c === '1') a = plus(a, q); }
  const i = omgekeerde(a[2], KP), i2 = i * i % KP; return [a[0] * i2 % KP, a[1] * i2 % KP * i % KP];
}
const paarVan = d => { const q = maal(d, KG); return { d: d, pub: [4].concat(vanGetal(q[0]), vanGetal(q[1])) }; };
const sleutelpaar = () => paarVan(getal(toeval(32)) % (KN - G1) + G1);

// ----- Versleutelen (aes128gcm) -----
function versleutel(tekst, zijn, geheim, ik, zout) {
  const gedeeld = vanGetal(maal(ik.d, punt(zijn))[0]);
  const kern = hmac(hmac(geheim, gedeeld), bytes('WebPush: info\0').concat(zijn, ik.pub, [1])), prk = hmac(zout, kern);
  const sleutel = hmac(prk, bytes('Content-Encoding: aes128gcm\0\x01')).slice(0, 16), nonce = hmac(prk, bytes('Content-Encoding: nonce\0\x01')).slice(0, 12);
  return zout.concat([0, 0, 16, 0, 65], ik.pub, gcm(sleutel, nonce, tekst.concat([2])));
}
let SBOX = null;
function aes(sleutel) {
  if (!SBOX) { SBOX = []; let p = 1, q = 1; do { p = p ^ (p << 1) ^ (p & 128 ? 0x11b : 0); p &= 255; q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const r = n => (q << n | q >> (8 - n)) & 255; SBOX[p] = q ^ r(1) ^ r(2) ^ r(3) ^ r(4) ^ 99; } while (p !== 1); SBOX[0] = 99; }
  const w = sleutel.slice(); let rc = 1;
  for (let i = 16; i < 176; i += 4) { let t = w.slice(i - 4, i); if (i % 16 === 0) { t = [SBOX[t[1]] ^ rc, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]; rc = rc << 1 ^ (rc & 128 ? 0x11b : 0); } for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]); }
  const x2 = a => (a << 1 ^ (a & 128 ? 0x11b : 0)) & 255;
  return blok => {
    let s = blok.map((x, i) => x ^ w[i]);
    for (let r = 1; r <= 10; r++) {
      s = s.map((_, i) => SBOX[s[(i + 4 * (i % 4)) % 16]]);
      if (r < 10) for (let c = 0; c < 16; c += 4) { const a = s.slice(c, c + 4), t = a[0] ^ a[1] ^ a[2] ^ a[3]; for (let j = 0; j < 4; j++) s[c + j] = a[j] ^ t ^ x2(a[j] ^ a[(j + 1) % 4]); }
      s = s.map((x, i) => x ^ w[r * 16 + i]);
    }
    return s;
  };
}
function gcm(sleutel, nonce, tekst) {
  const blok = aes(sleutel), teller = n => nonce.concat([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]), uit = [];
  for (let i = 0; i < tekst.length; i += 16) { const k = blok(teller(2 + i / 16)); for (let j = i; j < Math.min(i + 16, tekst.length); j++) uit.push(tekst[j] ^ k[j - i]); }
  const lees = b => getal(b.concat(Array(16 - b.length).fill(0))), H = lees(blok(Array(16).fill(0))), R = BigInt('0xe1000000000000000000000000000000');
  const maalH = x => { let z = G0, v = H; for (let i = 127; i >= 0; i--) { if (x >> BigInt(i) & G1) z ^= v; v = v & G1 ? v >> G1 ^ R : v >> G1; } return z; };
  let y = G0; for (let i = 0; i < uit.length; i += 16) y = maalH(y ^ lees(uit.slice(i, i + 16)));
  y = maalH(y ^ BigInt(uit.length * 8)) ^ lees(blok(teller(1)));
  return uit.concat(vanGetal(y).slice(16));
}

// Ondertekend bewijs voor de meldingsdienst dat het bericht van ons komt (ES256). Per dienst enkele uren herbruikt.
function bewijs(dienst, prive) {
  const cache = CacheService.getScriptCache(), naam = 'bewijs_' + dienst, al = cache.get(naam); if (al) return al;
  const deel = o => webtekst(bytes(JSON.stringify(o))), kop = deel({ typ: 'JWT', alg: 'ES256' }) + '.' + deel({ aud: dienst, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:' + MELD_AAN });
  const z = hash(bytes(kop)); let r = G0, s = G0;
  while (r === G0 || s === G0) { const k = getal(hmac(vanGetal(prive), z.concat(toeval(32)))) % (KN - G1) + G1; r = maal(k, KG)[0] % KN; s = rest(omgekeerde(k, KN) * (getal(z) + r * prive), KN); }
  const t = kop + '.' + webtekst(vanGetal(r).concat(vanGetal(s))); cache.put(naam, t, 5 * 3600); return t;
}
