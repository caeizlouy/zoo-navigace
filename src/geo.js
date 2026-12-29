// Převod GPS (WGS84) <-> pixel na plánu Zoo Praha.
// Běží v prohlížeči i v Node (testy). Žádné závislosti.

const R = 6371008.8; // střední poloměr Země v metrech
export const STRED = { lat: 50.1175, lon: 14.4055 }; // počátek místní soustavy, střed areálu

// GPS -> místní metry: e na východ, s na jih (osa y obrázku míří dolů).
export function naMetry(lat, lon) {
  const rad = Math.PI / 180;
  return {
    e: (lon - STRED.lon) * rad * R * Math.cos(STRED.lat * rad),
    s: -(lat - STRED.lat) * rad * R,
  };
}

export function zMetru(e, s) {
  const rad = Math.PI / 180;
  return {
    lat: STRED.lat - s / (rad * R),
    lon: STRED.lon + e / (rad * R * Math.cos(STRED.lat * rad)),
  };
}

// Řešení soustavy 3×3 (Cramerovo pravidlo).
function res3(m, v) {
  const det = (a) =>
    a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) -
    a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) +
    a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
  const d = det(m);
  // Práh je poměrný k velikosti čísel v matici, aby zachytil i zaokrouhlovací šum.
  if (Math.abs(d) <= 1e-9 * Math.abs(m[0][0] * m[1][1] * m[2][2]) + 1e-12) throw new Error('Kontrolní body leží v přímce, převod nejde spočítat.');
  return [0, 1, 2].map((i) => det(m.map((radek, r) => radek.map((h, c) => (c === i ? v[r] : h)))) / d);
}

// Afinní převod metodou nejmenších čtverců: x = a·e + b·s + c, y = d·e + f·s + g.
// body: [{lat, lon, x, y}], aspoň 3 body mimo přímku.
export function spocitejPrevod(body) {
  if (body.length < 3) throw new Error('Na převod jsou potřeba aspoň 3 kontrolní body.');
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const vx = [0, 0, 0];
  const vy = [0, 0, 0];
  for (const b of body) {
    const { e, s } = naMetry(b.lat, b.lon);
    const r = [e, s, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) m[i][j] += r[i] * r[j];
      vx[i] += r[i] * b.x;
      vy[i] += r[i] * b.y;
    }
  }
  const [a, b, c] = res3(m, vx);
  const [d, f, g] = res3(m, vy);
  return { a, b, c, d, f, g };
}

export function naPlan(lat, lon, p) {
  const { e, s } = naMetry(lat, lon);
  return { x: p.a * e + p.b * s + p.c, y: p.d * e + p.f * s + p.g };
}

export function zPlanu(x, y, p) {
  const det = p.a * p.f - p.b * p.d;
  const e = (p.f * (x - p.c) - p.b * (y - p.g)) / det;
  const s = (-p.d * (x - p.c) + p.a * (y - p.g)) / det;
  return zMetru(e, s);
}

// Kolik metrů je jeden pixel plánu (průměr obou os).
export function metruNaPixel(p) {
  const sx = Math.hypot(p.a, p.d);
  const sy = Math.hypot(p.b, p.f);
  return 2 / (sx + sy);
}

// Úhel, o který je sever na plánu pootočený od svislice (stupně, kladně po směru hodin).
export function natoceniSeveru(p) {
  // jednotkový krok na sever = s −1  ->  posun na plánu (−b, −f)
  return (Math.atan2(-p.b, p.f) * 180) / Math.PI;
}

// Odchylka bodu v metrech: jak daleko je jeho poloha na plánu od místa, kam ho převod klade.
export function odchylkaMetry(bod, p) {
  const kde = naPlan(bod.lat, bod.lon, p);
  return Math.hypot(kde.x - bod.x, kde.y - bod.y) * metruNaPixel(p);
}

export function vzdalenostMetry(lat1, lon1, lat2, lon2) {
  const a = naMetry(lat1, lon1);
  const b = naMetry(lat2, lon2);
  return Math.hypot(a.e - b.e, a.s - b.s);
}
