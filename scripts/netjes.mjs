// Maakt de gegevens van organisatoren netjes voor de site: hoofdletters, spaties, telefoonnummers en bekende termen.
// Enkel de schrijfwijze verandert. Datums, uren, plaatsen en namen blijven zoals de organisator ze doorgaf, en het origineel blijft in de Google-agenda staan.
const schoon = t => String(t).normalize('NFC').replace(/[\s\u00a0]+/g, ' ').replace(/ +([,;.!?])(?= |$)/g, '$1').replace(/([,;])\1+/g, '$1').replace(/[\s,;]+$/, '').trim();
// Enkel een woord van louter kleine letters krijgt een hoofdletter, dus "'t Hof" en "iShoot" blijven staan
export const hoofd = t => t.replace(/^(\d+ ?x? )?(\p{Ll})(?=[\p{Ll}\-.,/ ]*(?:[^\p{L}]|$))/u, (_, a = '', b) => a + b.toUpperCase());
const vlak = t => t.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();

export function telefoon(t) {
  t = schoon(t);
  if (!/^[+\d][\d\s./()-]*$/.test(t)) return t; // twee nummers of een naam erbij: laten staan
  const c = t.replace(/\(0\)/, '').replace(/[^\d+]/g, '').replace(/^(\+|00)32/, '0');
  if (/^04\d{8}$/.test(c)) return c.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4');
  if (/^0[2349]\d{7}$/.test(c)) return c.replace(/^(\d\d)(\d{3})(\d\d)(\d\d)$/, '$1 $2 $3 $4');
  if (/^0[15678]\d{7}$/.test(c)) return c.replace(/^(\d{3})(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4');
  return t;
}

export function adres(t, codes = []) {
  t = schoon(t).replace(/,? *\b(belgië|belgie|belgium)$/i, '').replace(/ [-–] (?=\d{4} )/, ', ').replace(/([^,\d\s]|\d[a-z]?) (?=[1-9]\d{3} \p{L}[\p{L}' -]*$)/u, '$1, ');
  // De officiële schrijfwijze van de gemeente, als ze bij de postcode hoort of als er maar een zo heet
  t = t.replace(/\b([1-9]\d{3}) (\p{L}[\p{L}' -]*)$/u, (h, c, n) => { const g = codes.find(x => x[0] === c && vlak(x[1]) === vlak(n)); return g ? `${c} ${g[1]}` : h; });
  t = t.replace(/(?:, *| [-–] )(\p{L}[\p{L}' -]*)$/u, (h, n) => { const g = codes.filter(x => vlak(x[1]) === vlak(n)); return g.length === 1 ? `, ${g[0][1]}` : h; });
  return hoofd(t);
}

const TERMEN = [[/\bjacht[ -]?par[ck](?:ou|oe)rs?\b/gi, 'jachtparcours'], [/\bparcours? de chasse\b/gi, 'parcours de chasse'], [/\bcompac?k?t?(?= sporting|\b)/gi, 'Compak'], [/\bsporting\b/gi, 'Sporting'], [/\benglish\b/gi, 'English'], [/\bskeat\b/gi, 'skeet']];
const KLEIN = /^(trap|skeet|dubbeltrap|jachtparcours|jacht|hoogtestand|oefenstand|trapstand|jachtstand|initiatie|rabbit|konijn)$/i;
export const termen = t => TERMEN.reduce((s, [a, b]) => s.replace(a, b), t);
export const disciplines = t => hoofd(termen(schoon(t).replace(/^(schietstanden|standen|disciplines?) *: */i, '').replace(/\s*[•·|;]\s*/g, ', ').replace(/ *\/ */g, ', '))
  .split(/, */).filter(Boolean).map(x => KLEIN.test(x) ? x.toLowerCase() : x).join(', '));

export const netjes = (events, codes) => events.map(e => {
  const uit = { ...e }, doe = (k, f) => { if (typeof e[k] === 'string' && e[k].trim()) uit[k] = f(e[k]); };
  doe('titel', t => hoofd(schoon(t))); doe('organisator', t => hoofd(schoon(t))); doe('opmerking', t => hoofd(termen(schoon(t)))); doe('discipline', disciplines);
  doe('adres', t => adres(t, codes)); doe('plaats', t => adres(t, codes)); doe('tel', telefoon); doe('mail', t => t.trim().toLowerCase());
  return uit;
});
