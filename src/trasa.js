// Hledání pěší trasy v síti cest. Síť je seznam lomených čar [[lat, lon], …].
// Vzdálenosti se počítají v metrech v místní rovině (naMetry z geo.js).
import { naMetry } from './geo.js';

const KROK = 6; // dlouhé úseky se dělí na kousky nejvýš po 6 m, aby šlo přichytit polohu k nejbližšímu uzlu

export function postavSit(cary) {
  const uzly = [];          // { lat, lon, e, s, sousede: [[index, metry], …] }
  const podleKlice = new Map();
  const uzel = (lat, lon) => {
    const klic = lat.toFixed(6) + ',' + lon.toFixed(6);
    let i = podleKlice.get(klic);
    if (i === undefined) {
      const m = naMetry(lat, lon);
      i = uzly.length;
      uzly.push({ lat, lon, e: m.e, s: m.s, sousede: [] });
      podleKlice.set(klic, i);
    }
    return i;
  };
  const spoj = (a, b) => {
    if (a === b) return;
    const d = Math.hypot(uzly[a].e - uzly[b].e, uzly[a].s - uzly[b].s);
    uzly[a].sousede.push([b, d]);
    uzly[b].sousede.push([a, d]);
  };
  for (const cara of cary) {
    for (let k = 1; k < cara.length; k++) {
      const [la1, lo1] = cara[k - 1], [la2, lo2] = cara[k];
      const a = naMetry(la1, lo1), b = naMetry(la2, lo2);
      const dilu = Math.max(1, Math.ceil(Math.hypot(a.e - b.e, a.s - b.s) / KROK));
      let pred = uzel(la1, lo1);
      for (let d = 1; d <= dilu; d++) {
        const t = d / dilu;
        const dalsi = d === dilu ? uzel(la2, lo2) : uzel(la1 + (la2 - la1) * t, lo1 + (lo2 - lo1) * t);
        spoj(pred, dalsi);
        pred = dalsi;
      }
    }
  }
  return uzly;
}

// Nejbližší uzel sítě k bodu. Vrací { index, metry }. Uzly v množině zakazane přeskočí.
export function nejblizsiUzel(uzly, lat, lon, zakazane = null) {
  const m = naMetry(lat, lon);
  let index = -1, nej = Infinity;
  for (let i = 0; i < uzly.length; i++) {
    if (zakazane && zakazane.has(i)) continue;
    const d = (uzly[i].e - m.e) ** 2 + (uzly[i].s - m.s) ** 2;
    if (d < nej) { nej = d; index = i; }
  }
  return { index, metry: Math.sqrt(nej) };
}

// Vzdálenosti po síti od cíle ke všem uzlům (Dijkstra s binární haldou).
// Vrací { metry: Float64Array, dalsi: Int32Array }; dalsi[i] je uzel o krok blíž k cíli.
// Přes uzly v množině zakazane trasa nevede.
export function odCile(uzly, cil, zakazane = null) {
  const metry = new Float64Array(uzly.length).fill(Infinity);
  const dalsi = new Int32Array(uzly.length).fill(-1);
  const halda = [[0, cil]];
  metry[cil] = 0;
  const nahoru = (i) => { while (i > 0) { const r = (i - 1) >> 1; if (halda[r][0] <= halda[i][0]) break; [halda[r], halda[i]] = [halda[i], halda[r]]; i = r; } };
  const dolu = (i) => {
    for (;;) {
      const l = 2 * i + 1, p = l + 1;
      let m = i;
      if (l < halda.length && halda[l][0] < halda[m][0]) m = l;
      if (p < halda.length && halda[p][0] < halda[m][0]) m = p;
      if (m === i) break;
      [halda[m], halda[i]] = [halda[i], halda[m]];
      i = m;
    }
  };
  while (halda.length) {
    const [d, u] = halda[0];
    const posledni = halda.pop();
    if (halda.length) { halda[0] = posledni; dolu(0); }
    if (d > metry[u]) continue;
    for (const [v, delka] of uzly[u].sousede) {
      if (zakazane && zakazane.has(v)) continue;
      const nove = d + delka;
      if (nove < metry[v]) { metry[v] = nove; dalsi[v] = u; halda.push([nove, v]); nahoru(halda.length - 1); }
    }
  }
  return { metry, dalsi };
}

// Uzly trasy od startu k cíli podle výsledku odCile. Prázdné pole, když cesta v síti není.
export function trasaOd(start, vysledek) {
  if (!Number.isFinite(vysledek.metry[start])) return [];
  const trasa = [start];
  for (let u = start; vysledek.dalsi[u] !== -1;) { u = vysledek.dalsi[u]; trasa.push(u); }
  return trasa;
}
