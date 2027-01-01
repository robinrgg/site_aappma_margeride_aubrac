// Prépare le fond dessiné de la carte : rivières, plans d'eau, noms des rivières et des bourgs.
//
// Entrée  : territoire/carte/territoire.geojson
// Sortie  : public/data/carte/fond.json
// Source  : IGN BD TOPO (Licence Ouverte Etalab 2.0)
//
// Usage : npm run data:fond
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { distance } from './reseau.mjs';

const WFS = 'https://data.geopf.fr/wfs/ows';
const MARGE = 250; // mètres gardés autour du territoire : les rivières limites en font partie
const TOLERANCE = 5; // mètres ; de très près, le plan IGN prend le relais

const territoire = JSON.parse(await readFile('territoire/carte/territoire.geojson', 'utf8'));
const anneaux = territoire.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).map((p) => p[0]);
const lons = anneaux.flat().map((p) => p[0]);
const lats = anneaux.flat().map((p) => p[1]);
const zone = `${Math.min(...lons)},${Math.min(...lats)},${Math.max(...lons)},${Math.max(...lats)}`;

async function lire(couche, filtre) {
  const parametres = new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: `BDTOPO_V3:${couche}`,
    outputFormat: 'application/json', srsName: 'EPSG:4326', count: '5000', cql_filter: filtre,
  });
  const r = await fetch(`${WFS}?${parametres}`, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`IGN, ${couche} : erreur ${r.status}`);
  const d = await r.json();
  if (d.totalFeatures > d.features.length) throw new Error(`IGN, ${couche} : ${d.totalFeatures} objets, trop pour une seule demande`);
  return d.features;
}

function dedans([x, y]) {
  let oui = false;
  for (const a of anneaux) {
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      if (a[i][1] > y !== a[j][1] > y && x < ((a[j][0] - a[i][0]) * (y - a[i][1])) / (a[j][1] - a[i][1]) + a[i][0]) oui = !oui;
    }
  }
  return oui;
}
const k = Math.cos((lats.reduce((s, y) => s + y, 0) / lats.length / 180) * Math.PI);
/** Écart en mètres entre un point et un segment. */
function ecart(p, a, b) {
  const [bx, by] = [(b[0] - a[0]) * k, b[1] - a[1]];
  const [px, py] = [(p[0] - a[0]) * k, p[1] - a[1]];
  const f = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by || 1)));
  return Math.hypot(px - f * bx, py - f * by) * 111_195;
}
const auBord = (p) => anneaux.some((a) => a.some((q, i) => i > 0 && ecart(p, a[i - 1], q) < MARGE));
const garder = (p) => dedans(p) || auBord(p);

/** Allège une ligne (Douglas-Peucker). */
function alleger(l) {
  if (l.length < 3) return l;
  let pire = 0;
  let n = 0;
  for (let i = 1; i < l.length - 1; i++) {
    const d = ecart(l[i], l[0], l.at(-1));
    if (d > pire) { pire = d; n = i; }
  }
  if (pire <= TOLERANCE) return [l[0], l.at(-1)];
  return [...alleger(l.slice(0, n + 1)).slice(0, -1), ...alleger(l.slice(n))];
}
/** Écriture compacte : le premier point en cent-millièmes de degré, puis des écarts. */
function compacter(l) {
  const e = l.map(([x, y]) => [Math.round(x * 1e5), Math.round(y * 1e5)]);
  return e.flatMap(([x, y], i) => (i ? [x - e[i - 1][0], y - e[i - 1][1]] : [x, y]));
}

const [troncons, lacs, communes, habitations] = await Promise.all([
  lire('troncon_hydrographique', `BBOX(geometrie,${zone},'EPSG:4326') AND persistance='Permanent'`),
  lire('plan_d_eau', `BBOX(geometrie,${zone},'EPSG:4326')`),
  lire('commune', `BBOX(geometrie,${zone},'EPSG:4326')`),
  lire('zone_d_habitation', `BBOX(geometrie,${zone},'EPSG:4326') AND nature='Lieu-dit habité'`),
]);

// ------------------------------------------------------------ Rivières
// Le rang donne l'épaisseur du trait : 0 pour les plus grandes, 3 pour les ruisselets.
const rang = (ordre) => (ordre >= 5 ? 0 : ordre === 4 ? 1 : ordre === 3 ? 2 : 3);
const parNom = new Map();
for (const f of troncons) {
  const l = f.geometry.coordinates.map((p) => p.slice(0, 2));
  const nom = f.properties.cpx_toponyme_de_cours_d_eau ?? '';
  // Coupe au bord du territoire : on ne garde que les suites de points à l'intérieur.
  let suite = [];
  for (const p of [...l, null]) {
    if (p && garder(p)) { suite.push(p); continue; }
    if (suite.length > 1) parNom.set(nom, [...(parNom.get(nom) ?? []), { l: suite, r: rang(Number(f.properties.numero_d_ordre) || 1) }]);
    suite = [];
  }
}
/** Met bout à bout les morceaux qui se suivent. */
function enchainer(morceaux) {
  const cle = (p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
  const debuts = new Map();
  const fins = new Set(morceaux.map((m) => cle(m.l.at(-1))));
  for (const m of morceaux) debuts.set(cle(m.l[0]), [...(debuts.get(cle(m.l[0])) ?? []), m]);
  const faits = new Set();
  const chaines = [];
  for (const depart of [...morceaux.filter((m) => !fins.has(cle(m.l[0]))), ...morceaux]) {
    if (faits.has(depart)) continue;
    const c = [];
    for (let m = depart; m; m = (debuts.get(cle(m.l.at(-1))) ?? []).find((x) => !faits.has(x))) {
      faits.add(m);
      if (c.at(-1)?.r === m.r) c.at(-1).l.push(...m.l.slice(1));
      else c.push({ r: m.r, l: [...m.l] });
    }
    chaines.push(c);
  }
  return chaines;
}
const majuscule = (t) => t.replace(/'/g, '’').replace(/^./, (x) => x.toUpperCase());
/** « Ruisseau de la Cabre » devient « La Cabre » ; « Ruisseau de Nasbinals » reste entier, pour ne pas le confondre avec le bourg. */
const renommer = JSON.parse(await readFile('territoire/carte/noms.json', 'utf8')).cours;
const court = (nom) => {
  if (/^lac /i.test(nom)) return '';
  const n = majuscule(nom.split('/')[0].replace(/^(ruisseau|rivière) de (?=la |las |l['’])/i, ''));
  return renommer[n] ?? n;
};
const noms = [...new Set([...parNom.keys()].map(court).filter(Boolean))];
// Une rivière : [numéro du nom ou -1, [rang, points…], [rang, points…]…], de l'amont vers l'aval.
const rivieres = [...parNom].flatMap(([nom, m]) => enchainer(m).map((c) => [noms.indexOf(court(nom)), ...c.map((x) => [x.r, ...compacter(alleger(x.l))])]));

// ------------------------------------------------------------ Plans d'eau
const plans = lacs.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
  .map((p) => p[0].map((q) => q.slice(0, 2))).filter((a) => garder(a[0])).map(alleger).filter((a) => a.length > 3).map(compacter);

// ------------------------------------------------------------ Bourgs : chefs-lieux des communes
const lieux = new Map(habitations.map((h) => [h.properties.cleabs, h]));
const centre = (g) => {
  const c = g.coordinates.flat(g.type === 'MultiPolygon' ? 2 : g.type === 'Polygon' ? 1 : 0);
  return typeof c[0] === 'number' ? c.slice(0, 2) : [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];
};
const bourgs = [];
for (const c of [...communes].sort((a, b) => b.properties.population - a.properties.population)) {
  const h = [c.properties.lien_vers_chef_lieu].flat().map((id) => lieux.get(id)).find(Boolean);
  if (!h || /^mairie/i.test(h.properties.toponyme)) continue;
  const p = centre(h.geometry);
  if (!dedans(p)) continue;
  // De loin, seulement les plus peuplés et assez éloignés les uns des autres.
  const loin = !bourgs.some((b) => b.rang === 0 && distance([b.lon, b.lat], p) < 6500);
  bourgs.push({ nom: majuscule(h.properties.toponyme), lon: +p[0].toFixed(4), lat: +p[1].toFixed(4), rang: loin ? 0 : 1 });
}

await mkdir('public/data/carte', { recursive: true });
const texte = JSON.stringify({ rivieres, plans, noms, bourgs });
await writeFile('public/data/carte/fond.json', texte);
console.log(`${rivieres.length} rivières, ${noms.length} noms ; ${plans.length} plans d'eau ; ${bourgs.length} bourgs ; ${Math.round(texte.length / 1024)} Ko`);
console.log('Bourgs :', bourgs.map((b) => `${b.nom}${b.rang ? '' : '*'}`).join(', '));
