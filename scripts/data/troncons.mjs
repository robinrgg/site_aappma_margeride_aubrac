// Trace sur les cours d'eau les parcours, réserves et tailles légales du territoire.
//
// Entrée  : territoire/carte/troncons.json (deux limites par tronçon)
// Sortie  : public/data/carte/troncons.geojson
// Source  : IGN BD TOPO, tronçons hydrographiques (Licence Ouverte Etalab 2.0)
//
// Une limite s'écrit :
//   [lon, lat]                       un point, rattaché au cours d'eau
//   { "confluence": "la Rimeize" }   la confluence avec un autre cours d'eau
//   { "source": true }               la source du cours d'eau
// Quand une seule limite est connue, "longueur" (en mètres) donne l'autre.
// "decalage" (en mètres, positif vers l'aval) déplace la limite connue.
//
// "verifie" (mois) : position validée par l'association, signalée dans la fiche.
//
// Usage : npm run data:troncons
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { chemin, confluence, distance, graphe, inserer, plusProche, avancer } from './reseau.mjs';

const WFS = 'https://data.geopf.fr/wfs/ows';
const territoire = JSON.parse(await readFile('territoire/carte/territoire.geojson', 'utf8'));
const { troncons } = JSON.parse(await readFile('territoire/carte/troncons.json', 'utf8'));

const points = territoire.features.flatMap((f) => f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2));
const lons = points.map((p) => p[0]);
const lats = points.map((p) => p[1]);
const marge = 0.01;
const bbox = [Math.min(...lats) - marge, Math.min(...lons) - marge, Math.max(...lats) + marge, Math.max(...lons) + marge];

// Tronçons des cours d'eau utiles, avec leur largeur : un bras secondaire ne doit pas être suivi.
const noms = new Set(troncons.flatMap((t) => [t.cours, t.amont?.confluence, t.aval?.confluence].flat()).filter(Boolean));
const liste = [...noms].map((n) => `'${n.replaceAll("'", "''")}'`).join(',');
const url = `${WFS}?${new URLSearchParams({
  service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'BDTOPO_V3:troncon_hydrographique',
  outputFormat: 'application/json', srsName: 'EPSG:4326', count: '5000',
  cql_filter: `cpx_toponyme_de_cours_d_eau IN (${liste}) AND BBOX(geometrie,${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]},'EPSG:4326')`,
})}`;
const reponse = await fetch(url, { signal: AbortSignal.timeout(60_000) });
if (!reponse.ok) throw new Error(`IGN : erreur ${reponse.status}`);
const { features } = await reponse.json();

const LARGEUR = { 'Entre 0 et 5 m': 1.6, 'Entre 5 et 15 m': 1.2, 'Entre 15 et 50 m': 1 };
const poidsDe = (p) => (LARGEUR[p.classe_de_largeur] ?? 1.3) * (p.persistance === 'Intermittent' ? 3 : 1);

/** Lignes [lon, lat][] et leur poids, regroupés par nom de cours d'eau. */
const lignes = new Map();
for (const f of features) {
  const nom = f.properties.cpx_toponyme_de_cours_d_eau;
  const parts = f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates];
  const groupe = lignes.get(nom) ?? { traits: [], poids: [] };
  for (const l of parts) {
    groupe.traits.push(l.map((p) => p.slice(0, 2)));
    groupe.poids.push(poidsDe(f.properties));
  }
  lignes.set(nom, groupe);
}
const reseaux = new Map();
/** « cours » est un nom, ou une liste de noms quand un parcours passe d'un cours d'eau à l'autre. */
function lignesDe(nom) {
  const groupes = [nom].flat().map((n) => {
    if (!lignes.has(n)) throw new Error(`Cours d'eau introuvable dans la BD TOPO : « ${n} »`);
    return lignes.get(n);
  });
  return { traits: groupes.flatMap((g) => g.traits), poids: groupes.flatMap((g) => g.poids) };
}
function reseau(cours) {
  const nom = String(cours);
  if (!reseaux.has(nom)) {
    const { traits, poids } = lignesDe(cours);
    for (const t of troncons.filter((x) => String(x.cours) === nom)) {
      for (const l of [t.amont, t.aval]) if (Array.isArray(l)) inserer(traits, l);
    }
    reseaux.set(nom, graphe(traits, poids));
  }
  return reseaux.get(nom);
}

function limite(definition, cours) {
  const g = reseau(cours);
  if (Array.isArray(definition)) return plusProche(g, definition);
  if (definition.confluence) return confluence(g, reseau(definition.confluence));
  if (definition.source) return { noeud: g.source, ecart: 0 };
  throw new Error(`Limite inconnue : ${JSON.stringify(definition)}`);
}

/** Allège une ligne (Douglas-Peucker) : écart maximal de quelques mètres, invisible sur la carte. */
function alleger(ligne, tolerance) {
  if (ligne.length < 3) return ligne;
  const [a, b] = [ligne[0], ligne.at(-1)];
  const k = Math.cos((a[1] * Math.PI) / 180);
  const [bx, by] = [(b[0] - a[0]) * k, b[1] - a[1]];
  let pire = 0;
  let indice = 0;
  for (let i = 1; i < ligne.length - 1; i++) {
    const [px, py] = [(ligne[i][0] - a[0]) * k, ligne[i][1] - a[1]];
    const f = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by || 1)));
    const d = Math.hypot(px - f * bx, py - f * by) * 111_195;
    if (d > pire) { pire = d; indice = i; }
  }
  if (pire <= tolerance) return [a, b];
  return [...alleger(ligne.slice(0, indice + 1), tolerance).slice(0, -1), ...alleger(ligne.slice(indice), tolerance)];
}

const sorties = [];
for (const t of troncons) {
  let g = reseau(t.cours);
  let amont = t.amont && limite(t.amont, t.cours);
  let aval = t.aval && limite(t.aval, t.cours);
  const ecart = Math.max(amont?.ecart ?? 0, aval?.ecart ?? 0);
  if (ecart > 500) throw new Error(`${t.id} : limite à ${Math.round(ecart)} m du cours d'eau`);
  if (t.decalage) {
    const point = avancer(g, (amont ?? aval).noeud, t.decalage).at(-1);
    inserer(lignesDe(t.cours).traits, point);
    reseaux.delete(String(t.cours)); // le réseau est refait avec ce point
    g = reseau(t.cours);
    if (amont) amont = plusProche(g, point);
    else aval = plusProche(g, point);
  }
  let ligne;
  if (amont && aval) ligne = chemin(g, amont.noeud, aval.noeud);
  else if (amont) ligne = avancer(g, amont.noeud, t.longueur);
  else ligne = avancer(g, aval.noeud, -t.longueur).reverse();
  const metres = ligne.slice(1).reduce((s, p, i) => s + distance(ligne[i], p), 0);
  if (t.longueur && t.amont && t.aval && Math.abs(metres - t.longueur) / t.longueur > 0.35) {
    console.warn(`  ${t.id} : ${Math.round(metres)} m tracés pour ${t.longueur} m annoncés`);
  }
  console.log(`${t.id.padEnd(28)} ${String(Math.round(metres)).padStart(6)} m  écart ${Math.round(ecart)} m`);
  sorties.push({
    type: 'Feature',
    properties: { id: t.id, type: t.type, ...(t.taille ? { taille: t.taille } : {}), ...(t.nom ? { nom: t.nom } : {}), ...(t.texte ? { texte: t.texte } : {}), ...(t.verifie ? { verifie: true } : {}) },
    geometry: { type: 'LineString', coordinates: alleger(ligne, t.type === 'no-kill' || t.type === 'reserve' ? 1 : 4).map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]) },
  });
}
await mkdir('public/data/carte', { recursive: true });
await writeFile('public/data/carte/troncons.geojson', JSON.stringify({ type: 'FeatureCollection', features: sorties }));
console.log(`${sorties.length} tronçons enregistrés dans public/data/carte/troncons.geojson`);
