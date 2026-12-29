// Provoz bez signálu. Soubor sw.js z této šablony skládá src/verejne.mjs: doplní otisk verze a seznam souborů.
// Soubory jedné verze se stáhnou a uloží najednou a stránka je pak bere jen z uložené sady,
// takže se nikdy nesmíchá nová stránka se starým skriptem a na slabém signálu se na nic nečeká.
// Nová verze se stáhne na pozadí; jakmile je celá, stránka se jednou načte znovu (hlídá index.html).
const VERZE = '413d0c8cfb65';
const SKLAD = 'zoo-navigace-' + VERZE;
const SKLAD_PLANU = 'zoo-navigace-plan';   // obrázek plánu z webu zoo, na verzi stránky nezávisí
const SOUBORY = ["./","src/geo.js","src/trasa.js","src/qr.js","src/uzavirky.js","data/prevod.json","data/sit.json","data/cile.json","data/schody.json","data/uzavirky.json","manifest.webmanifest","ikony/ikona-180.png","ikony/ikona-192.png"];

self.addEventListener('install', (u) => {
  u.waitUntil(caches.open(SKLAD)
    .then((sklad) => sklad.addAll(SOUBORY.map((soubor) => new Request(soubor, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (u) => {
  // Maže jen starší sklady této stránky; na stejné adrese github.io můžou běžet i jiné stránky.
  u.waitUntil(caches.keys()
    .then((nazvy) => Promise.all(nazvy.filter((n) => n.startsWith('zoo-navigace-') && n !== SKLAD && n !== SKLAD_PLANU).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function vlastni(pozadavek) {
  const adresa = new URL(pozadavek.url);
  let klic = adresa.origin + adresa.pathname;   // bez parametrů: poloha ze zkušební adresy se nikam neukládá
  if (klic.endsWith('/index.html')) klic = klic.slice(0, -'index.html'.length);
  const sklad = await caches.open(SKLAD);
  return (await sklad.match(klic, { ignoreVary: true })) || fetch(pozadavek);
}

// Obrázek plánu: nejdřív uložená kopie. Odpověď z cizího webu je neprůhledná a nejde poznat, jestli není chybová;
// když se z ní plán nenačte, stránka ji ze skladu smaže a příští otevření ji stáhne znovu.
async function obrazek(pozadavek) {
  const sklad = await caches.open(SKLAD_PLANU);
  const ulozene = await sklad.match(pozadavek.url);
  if (ulozene) return ulozene;
  const odpoved = await fetch(pozadavek);
  if (odpoved.ok || odpoved.type === 'opaque') sklad.put(pozadavek.url, odpoved.clone());
  return odpoved;
}

self.addEventListener('fetch', (u) => {
  const pozadavek = u.request;
  if (pozadavek.method !== 'GET') return;
  if (pozadavek.url.startsWith(self.registration.scope)) u.respondWith(vlastni(pozadavek));
  else if (pozadavek.destination === 'image' && new URL(pozadavek.url).origin !== self.location.origin) u.respondWith(obrazek(pozadavek));
});
