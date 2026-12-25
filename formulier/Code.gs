/**
 * Kleiduif.be: schietingen ontvangen, goedkeuren en in de Google Agenda zetten.
 * Plak dit in een nieuw project op script.google.com. Zie LEESMIJ.md.
 */
const AGENDA_ID = 'PLAK-HIER-DE-AGENDA-ID';   // Instellingen van de agenda > Agenda integreren > Agenda-ID
const MELD_AAN = 'info@kleiduif.be';          // Hier komt elke aanvraag toe
const VELDEN = { naam: 100, type: 20, disciplines: 150, start: 10, eind: 10, uren: 100, organisator: 100, adres: 200, tel: 40, web: 300, indiener: 150 };
const SOORTEN = ['Weideschieting', 'Wedstrijd', 'Clubdag', 'Initiatie'];
const DATUM = /^\d{4}-\d\d-\d\d$/;

function doPost(e) {
  const antwoord = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const ruw = JSON.parse(e.postData.contents);
    if (ruw.fax) return antwoord({ ok: true }); // robot
    const g = nakijken(ruw);
    if (!g) return antwoord({ ok: false });
    const cache = CacheService.getScriptCache(), aantal = Number(cache.get('teller') || 0);
    if (aantal >= 20) return antwoord({ ok: false }); // rem op misbruik: 20 per uur
    cache.put('teller', String(aantal + 1), 3600);
    opruimen();
    const id = Utilities.getUuid();
    PropertiesService.getScriptProperties().setProperty('s_' + id, JSON.stringify({ g: g, op: Date.now() }));
    MailApp.sendEmail({ to: MELD_AAN, replyTo: g.indiener, subject: 'Nieuwe schieting: ' + g.naam,
      body: overzicht(g) + '\n\nGoedkeuren of weigeren:\n' + ScriptApp.getService().getUrl() + '?id=' + id + '\n\nDeel deze link met niemand.' });
    return antwoord({ ok: true });
  } catch (fout) { console.error(fout); return antwoord({ ok: false }); }
}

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
    ['Organisator', g.organisator], ['Tel', g.tel], ['Web', g.web], ['Ingediend door', g.indiener]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]).join('\n');
}

// De link in de mail toont enkel de gegevens. Pas de knop beslist, zodat een mailscanner niets kan goedkeuren.
function doGet(e) {
  const id = String((e.parameter && e.parameter.id) || ''), ruw = /^[\w-]{36}$/.test(id) && PropertiesService.getScriptProperties().getProperty('s_' + id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const kop = '<meta name="viewport" content="width=device-width"><style>body{font:17px/1.5 system-ui;max-width:560px;margin:40px auto;padding:0 20px}pre{white-space:pre-wrap;font:inherit;background:#f4f4f5;padding:20px;border-radius:8px}button{font:inherit;padding:14px 22px;border:1px solid #15171a;border-radius:6px;background:#fff;margin-right:10px}.ja{background:#ff6a13;border-color:#ff6a13}</style>';
  const html = ruw
    ? kop + '<h1>Schieting nakijken</h1><pre>' + esc(overzicht(JSON.parse(ruw).g)) + '</pre><p id="m"><button class="ja" onclick="b(true)">Goedkeuren</button><button onclick="b(false)">Weigeren</button></p>'
      + '<script>function b(j){var m=document.getElementById("m");m.textContent="Even geduld...";google.script.run.withSuccessHandler(function(t){m.textContent=t}).withFailureHandler(function(f){m.textContent="Mislukt: "+f.message}).beslis("' + id + '",j)}</script>'
    : kop + '<h1>Niets te doen</h1><p>Deze schieting is al behandeld of de link is verlopen.</p>';
  return HtmlService.createHtmlOutput(html).setTitle('Schieting nakijken');
}

function beslis(id, ja) {
  const slot = LockService.getScriptLock(); slot.waitLock(10000);
  try {
    const p = PropertiesService.getScriptProperties(), ruw = /^[\w-]{36}$/.test(id) && p.getProperty('s_' + id);
    if (!ruw) return 'Deze schieting is al behandeld.';
    const g = JSON.parse(ruw).g;
    if (ja) {
      const agenda = CalendarApp.getCalendarById(AGENDA_ID);
      if (!agenda) throw new Error('Agenda niet gevonden, kijk AGENDA_ID na.');
      const dag = s => { const d = s.split('-').map(Number); return new Date(d[0], d[1] - 1, d[2]); };
      const info = [['Organisator', g.organisator], ['Uren', g.uren], ['Disciplines', g.disciplines], ['Tel', g.tel], ['Web', g.web]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]).join('\n');
      const opties = { location: g.adres, description: info }, titel = '[' + g.type + '] ' + g.naam;
      if (g.eind && g.eind > g.start) { const na = dag(g.eind); na.setDate(na.getDate() + 1); agenda.createAllDayEvent(titel, dag(g.start), na, opties); }
      else agenda.createAllDayEvent(titel, dag(g.start), opties);
    }
    p.deleteProperty('s_' + id);
    return ja ? 'Goedgekeurd. De schieting staat in de agenda en verschijnt bij de volgende update op de site.' : 'Geweigerd. De gegevens zijn gewist.';
  } finally { slot.releaseLock(); }
}

// Onbehandelde aanvragen na 60 dagen wissen
function opruimen() {
  const p = PropertiesService.getScriptProperties(), alles = p.getProperties();
  for (const k in alles) if (k.indexOf('s_') === 0 && Date.now() - JSON.parse(alles[k]).op > 60 * 864e5) p.deleteProperty(k);
}
