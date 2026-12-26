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
    try { MailApp.sendEmail({ to: MELD_AAN, replyTo: g.indiener, name: 'Kleiduif.be', subject: 'Nieuwe schieting: ' + g.naam, attachments: affiche ? [affiche] : [],
      body: overzicht(g) + (affiche ? '\n\nDe affiche zit in de bijlage.' : '\n\nGeen affiche meegestuurd.') + '\n\nGoedkeuren of weigeren:\n' + SITE + '#goedkeuren=' + id + '\n\nDeel deze link met niemand.' });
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

function overzicht(g) {
  return [['Naam', g.naam], ['Soort', g.type], ['Datum', g.start + (g.eind ? ' tot en met ' + g.eind : '')], ['Uren', g.uren], ['Adres', g.adres], ['Disciplines', g.disciplines],
    ['Organisator', g.organisator], ['Tel', g.tel], ['Web', g.web], ['Opmerkingen', g.opmerking], ['Ingediend door', g.indiener]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]).join('\n');
}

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
  let snel = false;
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
      if (g.eind && g.eind > g.start) { const na = dag(g.eind); na.setDate(na.getDate() + 1); agenda.createAllDayEvent(titel, dag(g.start), na, opties); }
      else agenda.createAllDayEvent(titel, dag(g.start), opties);
      if (s.f) p.setProperty('a_' + s.n, JSON.stringify({ f: s.f, tot: g.eind || g.start }));
      snel = startUpdate();
      try { MailApp.sendEmail({ to: g.indiener, replyTo: MELD_AAN, name: 'Kleiduif.be', subject: 'Je schieting komt op Kleiduif.be: ' + g.naam,
        body: 'Dag,\n\nBedankt om je schieting door te geven. Ze is goedgekeurd en verschijnt ' + (snel ? 'binnen enkele minuten' : 'binnen een dag') + ' in de kalender op https://www.kleiduif.be\n\nMet de knop Deel bij je schieting zet je ze meteen op Facebook of WhatsApp.\n\n' + overzicht(g) + '\n\nVerandert er iets, of gaat de schieting niet door? Laat het weten door deze mail te beantwoorden.\n\nKleiduif.be' }); } catch (fout) { console.error(fout); }
    } else weg(s.f);
    p.deleteProperty('s_' + id);
    return ja ? 'Goedgekeurd. De schieting staat in de agenda en verschijnt ' + (snel ? 'binnen enkele minuten' : 'bij de volgende update') + ' op de site.' : 'Geweigerd. De gegevens zijn gewist.';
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
  console.log('Alles werkt. De site wordt nu bijgewerkt, en vanaf nu telkens als de agenda verandert.');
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
