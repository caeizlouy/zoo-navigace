// QR kód pro krátký text (odkaz na stránku). Bajtový režim, úroveň oprav L, verze 1–5 (do 106 bajtů),
// vždy jeden blok Reed–Solomon. Vrací čtvercovou matici true/false (true = tmavý modul).

const DAT = [0, 19, 34, 55, 80, 108];   // datových kódových slov podle verze
const OPRAV = [0, 7, 10, 15, 20, 26];   // opravných kódových slov podle verze

// Násobení v tělese GF(256) s polynomem x^8 + x^4 + x^3 + x^2 + 1.
function krat(a, b) {
  let v = 0;
  for (let i = 7; i >= 0; i--) {
    v = (v << 1) ^ ((v >>> 7) * 0x11d);
    v ^= ((b >>> i) & 1) * a;
  }
  return v;
}

// Opravná slova Reed–Solomon: zbytek po dělení generujícím polynomem stupně `stupen`.
export function opravnaSlova(data, stupen) {
  const delitel = new Array(stupen).fill(0);
  delitel[stupen - 1] = 1;
  let koren = 1;
  for (let i = 0; i < stupen; i++) {
    for (let j = 0; j < stupen; j++) {
      delitel[j] = krat(delitel[j], koren);
      if (j + 1 < stupen) delitel[j] ^= delitel[j + 1];
    }
    koren = krat(koren, 2);
  }
  const zbytek = new Array(stupen).fill(0);
  for (const b of data) {
    const f = b ^ zbytek.shift();
    zbytek.push(0);
    delitel.forEach((k, i) => { zbytek[i] ^= krat(k, f); });
  }
  return zbytek;
}

// 15 bitů formátu pro úroveň L a danou masku (BCH kód a maska 0x5412).
export function formatBity(maska) {
  const data = (1 << 3) | maska;   // úroveň L má kód 01
  let zb = data;
  for (let i = 0; i < 10; i++) zb = (zb << 1) ^ ((zb >>> 9) * 0x537);
  return ((data << 10) | zb) ^ 0x5412;
}

export const MASKY = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// Kostra kódu: pevné vzory. Vrací { n, m (moduly), pevne (které moduly nejsou data) }.
export function kostra(verze) {
  const n = verze * 4 + 17;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const pevne = Array.from({ length: n }, () => new Array(n).fill(false));
  const dej = (x, y, tmavy) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = tmavy; pevne[y][x] = true; } };
  for (let i = 0; i < n; i++) { dej(6, i, i % 2 === 0); dej(i, 6, i % 2 === 0); }                  // časování
  for (const [sx, sy] of [[3, 3], [n - 4, 3], [3, n - 4]])                                         // tři rohové vzory s okrajem
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      dej(sx + dx, sy + dy, d !== 2 && d !== 4);
    }
  if (verze >= 2) {                                                                                // zarovnávací vzor
    const p = verze * 4 + 10;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) dej(p + dx, p + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // místa pro formát (hodnoty se doplní podle masky) a tmavý modul
  for (let i = 0; i <= 8; i++) { if (i !== 6) { dej(8, i, false); dej(i, 8, false); } }
  for (let i = 0; i < 8; i++) { dej(n - 1 - i, 8, false); dej(8, n - 1 - i, false); }
  dej(8, n - 8, true);
  return { n, m, pevne };
}

function zapisFormat(m, n, maska) {
  const bity = formatBity(maska), bit = (i) => ((bity >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
  m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
  for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
  for (let i = 0; i < 8; i++) m[8][n - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) m[n - 15 + i][8] = bit(i);
  m[n - 8][8] = true;
}

// Pořadí datových modulů: sloupce po dvou zprava, střídavě nahoru a dolů, sloupec 6 se přeskakuje.
export function poradiModulu(n, pevne) {
  const poradi = [];
  for (let vpravo = n - 1; vpravo >= 1; vpravo -= 2) {
    if (vpravo === 6) vpravo = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = vpravo - j, nahoru = ((vpravo + 1) & 2) === 0, y = nahoru ? n - 1 - k : k;
      if (!pevne[y][x]) poradi.push([x, y]);
    }
  }
  return poradi;
}

// Trestné body masky: dlouhé řady stejné barvy, bloky 2×2 a nevyváženost tmavých a světlých.
function trest(m, n) {
  let body = 0, tmavych = 0;
  for (let smer = 0; smer < 2; smer++) for (let a = 0; a < n; a++) {
    let delka = 1;
    for (let b = 1; b <= n; b++) {
      const stejny = b < n && (smer ? m[b][a] === m[b - 1][a] : m[a][b] === m[a][b - 1]);
      if (stejny) delka++; else { if (delka >= 5) body += delka - 2; delka = 1; }
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (m[y][x]) tmavych++;
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) body += 3;
  }
  return body + Math.floor(Math.abs(tmavych * 20 - n * n * 10) / (n * n)) * 10;
}

export function qr(text) {
  const bajty = [...new TextEncoder().encode(text)];
  const verze = DAT.findIndex((d, v) => v > 0 && bajty.length <= d - 2);
  if (verze < 0) throw new Error('Text je na QR kód moc dlouhý.');
  // datová slova: režim 0100, délka na 8 bitů, bajty, ukončení a výplň 0xEC, 0x11
  const bity = [];
  const pridej = (hodnota, pocet) => { for (let i = pocet - 1; i >= 0; i--) bity.push((hodnota >>> i) & 1); };
  pridej(4, 4); pridej(bajty.length, 8);
  for (const b of bajty) pridej(b, 8);
  pridej(0, Math.min(4, DAT[verze] * 8 - bity.length));
  while (bity.length % 8) bity.push(0);
  const data = [];
  for (let i = 0; i < bity.length; i += 8) data.push(bity.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let vypln = 0xec; data.length < DAT[verze]; vypln ^= 0xec ^ 0x11) data.push(vypln);
  const slova = [...data, ...opravnaSlova(data, OPRAV[verze])];

  const { n, m, pevne } = kostra(verze);
  const poradi = poradiModulu(n, pevne);
  poradi.forEach(([x, y], i) => { m[y][x] = i < slova.length * 8 && ((slova[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; });
  let nej = null;
  for (let maska = 0; maska < 8; maska++) {
    const zkus = m.map((radek) => radek.slice());
    for (const [x, y] of poradi) if (MASKY[maska](x, y)) zkus[y][x] = !zkus[y][x];
    zapisFormat(zkus, n, maska);
    const body = trest(zkus, n);
    if (!nej || body < nej.body) nej = { body, moduly: zkus, maska };
  }
  return Object.assign(nej.moduly, { verze, maska: nej.maska });
}

// SVG s tichou zónou 4 moduly.
export function qrSvg(text) {
  const m = qr(text), n = m.length, cesta = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) cesta.push(`M${x + 4} ${y + 4}h1v1h-1z`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR kód s odkazem"><rect width="100%" height="100%" fill="#fff"/><path d="${cesta.join('')}" fill="#000"/></svg>`;
}
