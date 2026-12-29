// Maakt een QR-code (byte-modus, foutcorrectie M, versie 1 tot 8, tot 152 tekens) volgens ISO/IEC 18004, zonder extra pakketten.
const BLOK = [0, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2]]; // [ecc, blokken, data per blok, blokken met 1 meer]
const UITLIJN = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 0x11d : 0); }
const maal = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
const MASKER = [(r, k) => (r + k) % 2, r => r % 2, (r, k) => k % 3, (r, k) => (r + k) % 3, (r, k) => ((r >> 1) + Math.floor(k / 3)) % 2, (r, k) => r * k % 2 + r * k % 3, (r, k) => (r * k % 2 + r * k % 3) % 2, (r, k) => ((r + k) % 2 + r * k % 3) % 2];

function rest(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const h = [...g, 0]; g.forEach((x, j) => { h[j + 1] ^= maal(x, EXP[i]); }); g = h; }
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((x, j) => { r[i + j] ^= maal(x, f); }); }
  return r.slice(data.length);
}
const bch = (w, poly, n) => { let r = w << n; const lengte = x => 32 - Math.clz32(x); while (lengte(r) > n) r ^= poly << (lengte(r) - n - 1); return w << n | r; };

export function qr(tekst) {
  const b = [...new TextEncoder().encode(tekst)];
  const ruimte = v => { const [, n, d, m = 0] = BLOK[v]; return n * d + m * (d + 1); };
  let v = 1; while (v < 9 && ruimte(v) * 8 < 12 + b.length * 8) v++;
  if (v > 8) throw new Error('Te lang voor een QR-code');
  let bits = '0100' + b.length.toString(2).padStart(8, '0') + b.map(x => x.toString(2).padStart(8, '0')).join('');
  const vol = ruimte(v) * 8; bits += '0'.repeat(Math.min(4, vol - bits.length)); bits += '0'.repeat(-bits.length & 7);
  for (let i = 0; bits.length < vol; i++) bits += i % 2 ? '00010001' : '11101100';
  const woorden = bits.match(/.{8}/g).map(x => parseInt(x, 2)), [e, n1, d1, n2 = 0] = BLOK[v], delen = [];
  for (let i = 0, p = 0; i < n1 + n2; i++) { const l = d1 + (i >= n1); delen.push(woorden.slice(p, p += l)); }
  const fout = delen.map(d => rest(d, e)), rij = [];
  for (let i = 0; i <= d1; i++) for (const d of delen) if (i < d.length) rij.push(d[i]);
  for (let i = 0; i < e; i++) for (const f of fout) rij.push(f[i]);
  const N = 17 + 4 * v, stroom = rij.map(x => x.toString(2).padStart(8, '0')).join('') + '0000000';

  const M = Array.from({ length: N }, () => Array(N).fill(0)), vast = M.map(r => r.map(() => false));
  const zet = (r, k, x) => { if (r >= 0 && k >= 0 && r < N && k < N) { M[r][k] = +!!x; vast[r][k] = true; } };
  for (let i = 0; i < N; i++) { zet(6, i, i % 2 === 0); zet(i, 6, i % 2 === 0); }
  for (const [y, x] of [[3, 3], [3, N - 4], [N - 4, 3]]) for (let r = -4; r < 5; r++) for (let k = -4; k < 5; k++) { const a = Math.max(Math.abs(r), Math.abs(k)); zet(y + r, x + k, a !== 2 && a !== 4); }
  const U = UITLIJN[v], z = U.at(-1);
  for (const y of U) for (const x of U) if (!((y === 6 && x === 6) || (y === 6 && x === z) || (y === z && x === 6))) for (let r = -2; r < 3; r++) for (let k = -2; k < 3; k++) zet(y + r, x + k, Math.max(Math.abs(r), Math.abs(k)) !== 1);
  if (v > 6) { const w = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { zet(Math.floor(i / 3), N - 11 + i % 3, w >> i & 1); zet(N - 11 + i % 3, Math.floor(i / 3), w >> i & 1); } }
  const formaat = m => {
    const w = bch(m, 0x537, 10) ^ 0x5412, bit = i => w >> i & 1; // M is 00, dus enkel het masker
    for (let i = 0; i < 6; i++) zet(i, 8, bit(i)); zet(7, 8, bit(6)); zet(8, 8, bit(7)); zet(8, 7, bit(8)); for (let i = 9; i < 15; i++) zet(8, 14 - i, bit(i));
    for (let i = 0; i < 8; i++) zet(8, N - 1 - i, bit(i)); for (let i = 8; i < 15; i++) zet(N - 15 + i, 8, bit(i)); zet(N - 8, 8, 1);
  };
  formaat(0);
  let i = 0, op = true;
  for (let k = N - 1; k > 0; k -= 2, op = !op) {
    if (k === 6) k--; // de kolom met het tijdspatroon slaan we over
    for (let s = 0; s < N; s++) for (const x of [k, k - 1]) { const r = op ? N - 1 - s : s; if (!vast[r][x]) M[r][x] = +(stroom[i++] ?? 0); }
  }

  const straf = m => {
    let s = 0, donker = 0; const kolommen = m.map((_, k) => m.map(r => r[k]));
    for (const l of [...m, ...kolommen]) { const t = l.join(''); for (const x of t.match(/0{5,}|1{5,}/g) ?? []) s += x.length - 2; for (let i = 0; i <= N - 11; i++) { const q = t.substr(i, 11); if (q === '10111010000' || q === '00001011101') s += 40; } }
    for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) { donker += m[r][k]; if (r && k && m[r][k] === m[r - 1][k] && m[r][k] === m[r][k - 1] && m[r][k] === m[r - 1][k - 1]) s += 3; }
    return s + Math.floor(Math.abs(donker * 20 - N * N * 10) / (N * N)) * 10;
  };
  let best = null;
  MASKER.forEach((f, m) => {
    formaat(m); const p = M.map((r, y) => r.map((x, k) => vast[y][k] ? x : x ^ (f(y, k) === 0)));
    const s = straf(p); if (!best || s < best.s) best = { s, p };
  });
  return best.p;
}
export function qrSvg(tekst, kleur) {
  const m = qr(tekst), n = m.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="${kleur}" d="${m.map((r, y) => [...r.join('').matchAll(/1+/g)].map(x => `M${x.index} ${y}h${x[0].length}v1h-${x[0].length}z`).join('')).join('')}"/></svg>`;
}
