// Prépare les stations « débits » et « poissons » du territoire pour la carte.
//
// Source : Hub'Eau (Licence Ouverte Etalab 2.0). Code repris du site Anastomose,
// limité ici au contour de territoire/carte/territoire.geojson.
//  - Débits : stations en service ayant publié un débit sur les 15 derniers jours.
//  - Poissons : dernière pêche avec indice poisson rivière (IPR) de chaque site,
//    bases ASPE (OFB) et Naïades ; à moins de 300 m, on garde la plus récente.
//
// Usage : npm run data
import { readFile } from 'node:fs/promises';
import { HUBEAU, getAllPages, round5, writeJson } from './hubeau.mjs';
import { distance } from './reseau.mjs';

const territoire = JSON.parse(await readFile('territoire/carte/territoire.geojson', 'utf8'));
const polygones = territoire.features.flatMap((f) =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.coordinates.map((p) => p[0]));

function contient(poly, [x, y]) {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) dedans = !dedans;
  }
  return dedans;
}
/** Dans le territoire, ou à moins de 500 m de sa limite (rivières frontières). */
const proche = (p) => polygones.some((poly) => contient(poly, p) || poly.some((q) => distance(p, q) < 500));

const renommer = JSON.parse(await readFile('territoire/carte/noms.json', 'utf8')).stations;
const tous = polygones.flat();
const bbox = [Math.min(...tous.map((p) => p[0])), Math.min(...tous.map((p) => p[1])), Math.max(...tous.map((p) => p[0])), Math.max(...tous.map((p) => p[1]))].join(',');
const depuis = (jours) => new Date(Date.now() - jours * 86_400_000).toISOString().slice(0, 10);

// ------------------------------------------------------------------ Débits
const [entetes, ...lignes] = (await readFile('territoire/donnees/debits-reference.csv', 'utf8')).trim().split(/\r?\n/).map((l) => l.split(','));
const reference = new Map(lignes.map((l) => [l[0], Object.fromEntries(entetes.map((e, i) => [e, l[i]]))]));
const nombre = (v) => (v === undefined || v === '' ? null : Number(v));

const stations = (await getAllPages(`${HUBEAU}/v2/hydrometrie/referentiel/stations`, { en_service: 'true', bbox }, { size: 1000 }))
  .filter((s) => proche([s.longitude_station, s.latitude_station]));
const hydro = [];
for (const s of stations) {
  const mesures = await getAllPages(`${HUBEAU}/v2/hydrometrie/obs_elab`, { code_entite: s.code_station, grandeur_hydro_elab: 'QmnJ', date_debut_obs_elab: depuis(15) }, { size: 100 });
  if (!mesures.some((m) => m.resultat_obs_elab != null)) continue;
  const r = reference.get(s.code_station);
  hydro.push([s.code_station, round5(s.latitude_station), round5(s.longitude_station), renommer[s.libelle_station.trim()] ?? s.libelle_station.trim(), s.libelle_cours_eau ?? null, s.libelle_commune ?? null,
    nombre(r?.module_m3s), nombre(r?.q25_m3s), nombre(r?.qmna5_m3s), nombre(r?.nb_annees)]);
}
if (hydro.length === 0) throw new Error('Aucune station de débit : données précédentes conservées.');

// ---------------------------------------------------------------- Poissons
const CLASSES = [[5, 'Très bon'], [16, 'Bon'], [25, 'Moyen'], [36, 'Médiocre'], [Infinity, 'Mauvais']];
const arrondi = (n) => Math.round(n * 10) / 10;
const plusRecent = (rows, cle, date) => {
  const m = new Map();
  for (const r of rows) if (!m.has(cle(r)) || date(r) > date(m.get(cle(r)))) m.set(cle(r), r);
  return [...m.values()];
};
const aspe = plusRecent(
  (await getAllPages(`${HUBEAU}/v1/etat_piscicole/indicateurs`, { bbox }, { size: 5000 })).filter((r) => r.ipr_note != null && r.latitude != null),
  (r) => r.code_point_prelevement_aspe, (r) => r.date_operation,
).map((r) => ({
  code: String(r.code_point_prelevement_aspe), lat: round5(r.latitude), lon: round5(r.longitude), nom: (r.libelle_point_prelevement_wama || r.libelle_station || '').trim(),
  cours: r.libelle_entite_hydrographique ?? null, commune: r.libelle_commune ?? null, date: r.date_operation.slice(0, 10), op: String(r.code_operation),
  protocole: r.protocole_peche ?? null, note: arrondi(r.ipr_note), classe: Number(r.ipr_code_classe), libelle: r.ipr_libelle_classe, source: 'aspe',
}));
const naiades = plusRecent(
  (await getAllPages(`${HUBEAU}/v1/hydrobio/indices`, { bbox, code_indice: '7036' }, { size: 5000 })).filter((r) => r.resultat_indice != null && r.libelle_qualification !== 'incorrecte'),
  (r) => r.code_station_hydrobio, (r) => r.date_prelevement,
).map((r) => {
  const note = arrondi(r.resultat_indice);
  const i = CLASSES.findIndex(([seuil]) => note <= seuil);
  return { code: r.code_station_hydrobio, lat: round5(r.latitude), lon: round5(r.longitude), nom: (r.libelle_station_hydrobio ?? '').trim(), cours: r.libelle_cours_eau ?? null,
    commune: r.libelle_commune ?? null, date: r.date_prelevement.slice(0, 10), op: r.code_prelevement, protocole: null, note, classe: i + 1, libelle: CLASSES[i][1], source: 'naiades' };
});
const sites = [];
for (const s of [...aspe, ...naiades].sort((a, b) => b.date.localeCompare(a.date))) {
  if (proche([s.lon, s.lat]) && !sites.some((t) => distance([t.lon, t.lat], [s.lon, s.lat]) < 300)) sites.push(s);
}
if (sites.length === 0) throw new Error('Aucune station piscicole : données précédentes conservées.');

const genere = new Date().toISOString();
await writeJson('public/data/carte/hydrometrie.json', { genere, source: 'Hub’Eau, API Hydrométrie, Licence Ouverte Etalab', stations: hydro });
await writeJson('public/data/carte/poissons.json', {
  genere, source: 'Hub’Eau, API État piscicole (OFB) et Hydrobiologie (Naïades), Licence Ouverte Etalab',
  stations: sites.map((s) => [s.code, s.lat, s.lon, renommer[s.nom] ?? s.nom, s.cours, s.commune, s.date, s.op, s.protocole, s.note, s.classe, s.libelle, s.source]),
});
console.log(`${hydro.length} stations de débit, ${sites.length} stations piscicoles.`);
