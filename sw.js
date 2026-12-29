// Provoz bez signálu. Vlastní soubory: nejdřív síť (ať dorazí nová verze), při výpadku nebo po 4 s uložená kopie.
// Obrázek plánu z webu zoo: nejdřív uložená kopie, je velký a pod jednou adresou se nemění.
const SKLAD = 'zoo-navigace-v1';
const SOUBORY = ['./', 'src/geo.js', 'src/trasa.js', 'src/qr.js', 'data/prevod.json', 'data/sit.json', 'data/cile.json',
  'data/schody.json', 'data/uzavirky.json', 'manifest.webmanifest', 'ikony/ikona-180.png', 'ikony/ikona-192.png'];

self.addEventListener('install', (u) => {
  u.waitUntil(caches.open(SKLAD).then((sklad) => sklad.addAll(SOUBORY)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (u) => {
  u.waitUntil(caches.keys()
    .then((nazvy) => Promise.all(nazvy.filter((n) => n !== SKLAD).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function vlastni(pozadavek) {
  const adresa = new URL(pozadavek.url);
  let klic = adresa.origin + adresa.pathname;   // bez parametrů: poloha ze zkušební adresy se do skladu neukládá
  if (klic.endsWith('/index.html')) klic = klic.slice(0, -'index.html'.length);
  const sklad = await caches.open(SKLAD);
  const zeSite = fetch(pozadavek).then((odpoved) => {
    if (odpoved.ok) sklad.put(klic, odpoved.clone());
    return odpoved;
  });
  const ulozene = await sklad.match(klic);
  if (!ulozene) return zeSite;
  const cas = new Promise((hotovo) => setTimeout(hotovo, 4000));
  return Promise.race([zeSite, cas]).then((odpoved) => (odpoved && odpoved.ok ? odpoved : ulozene), () => ulozene);
}

async function obrazek(pozadavek) {
  const sklad = await caches.open(SKLAD);
  const ulozene = await sklad.match(pozadavek.url);
  if (ulozene) return ulozene;
  const odpoved = await fetch(pozadavek);
  if (odpoved.ok || odpoved.type === 'opaque') sklad.put(pozadavek.url, odpoved.clone());
  return odpoved;
}

self.addEventListener('fetch', (u) => {
  const pozadavek = u.request;
  if (pozadavek.method !== 'GET') return;
  const adresa = new URL(pozadavek.url);
  if (adresa.origin === self.location.origin) u.respondWith(vlastni(pozadavek));
  else if (pozadavek.destination === 'image') u.respondWith(obrazek(pozadavek));
});
