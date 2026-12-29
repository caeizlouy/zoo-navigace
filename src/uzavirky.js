// Kdy platí uzavírka opsaná z webu zoo (položka z data/uzavirky.json).
// Svátky: zákon č. 245/2000 Sb., § 1 (státní svátky) a § 2 (ostatní svátky): pevná data, Velký pátek a Velikonoční pondělí.

const PEVNE = new Set(['1.1', '1.5', '8.5', '5.7', '6.7', '28.9', '28.10', '17.11', '24.12', '25.12', '26.12']);

// Velikonoční neděle v gregoriánském kalendáři (algoritmus Meeus/Jones/Butcher). Vrací Date v místním čase.
export function velikonocniNedele(rok) {
  const a = rok % 19, b = Math.floor(rok / 100), c = rok % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mesic = Math.floor((h + l - 7 * m + 114) / 31), den = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(rok, mesic - 1, den);
}

export function jeSvatek(kdy) {
  if (PEVNE.has(kdy.getDate() + '.' + (kdy.getMonth() + 1))) return true;
  const nedele = velikonocniNedele(kdy.getFullYear());
  const posun = Math.round((new Date(kdy.getFullYear(), kdy.getMonth(), kdy.getDate()) - nedele) / 86400000);
  return posun === -2 || posun === 1;   // Velký pátek, Velikonoční pondělí
}

const datum = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Pole položky: do (poslední den platnosti, RRRR-MM-DD), mesice (1–12), dny (0 = neděle),
// mimoSvatky (o svátcích neplatí), svatekPosun (platí v pátek; když je v pátek svátek, platí už ve čtvrtek).
export function plati(u, kdy = new Date()) {
  if (u.do && datum(kdy) > u.do) return false;
  if (u.mesice && !u.mesice.includes(kdy.getMonth() + 1)) return false;
  if (u.svatekPosun) {
    const zitra = new Date(kdy.getFullYear(), kdy.getMonth(), kdy.getDate() + 1);
    return kdy.getDay() === 5 ? !jeSvatek(kdy) : kdy.getDay() === 4 && jeSvatek(zitra);
  }
  if (u.mimoSvatky && jeSvatek(kdy)) return false;
  return !u.dny || u.dny.includes(kdy.getDay());
}
