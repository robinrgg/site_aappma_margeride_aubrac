// Petit réseau de cours d'eau : distances, plus court chemin, déplacement vers l'aval.
// Les points sont des couples [lon, lat]. Les lignes BD TOPO sont dessinées vers l'aval.

const RAYON = 6_371_000;
const rad = (d) => (d * Math.PI) / 180;

/** Distance en mètres entre deux points proches. */
export function distance([x1, y1], [x2, y2]) {
  const dx = rad(x2 - x1) * Math.cos(rad((y1 + y2) / 2));
  return RAYON * Math.hypot(dx, rad(y2 - y1));
}

const cle = ([x, y]) => `${x.toFixed(6)},${y.toFixed(6)}`;

/**
 * Réseau à partir de lignes. "poids" (une valeur par ligne, 1 par défaut) rend un bras moins
 * attirant : là où la rivière se divise, le chemin suit le bras principal, pas le plus court.
 */
export function graphe(lignes, poids = []) {
  const points = new Map();
  const voisins = new Map(); // dans les deux sens
  const vers = new Map(); // sens de l'écoulement
  const recus = new Set();
  const lier = (m, a, b, d) => m.set(a, [...(m.get(a) ?? []), [b, d]]);
  for (const [n, ligne] of lignes.entries()) {
    for (let i = 0; i < ligne.length; i++) {
      points.set(cle(ligne[i]), ligne[i]);
      if (i === 0) continue;
      const [a, b] = [cle(ligne[i - 1]), cle(ligne[i])];
      if (a === b) continue;
      const d = distance(ligne[i - 1], ligne[i]) * (poids[n] ?? 1);
      lier(voisins, a, b, d);
      lier(voisins, b, a, d);
      lier(vers, a, b, d);
      recus.add(b);
    }
  }
  const g = { points, voisins, vers };
  // Source : départ sans amont le plus éloigné de l'exutoire.
  const departs = [...vers.keys()].filter((k) => !recus.has(k));
  const exutoires = [...recus].filter((k) => !vers.has(k));
  let meilleur = -1;
  for (const e of exutoires) {
    const { dist } = dijkstra(g, e);
    for (const s of departs) {
      const d = dist.get(s) ?? -1;
      if (d > meilleur) { meilleur = d; g.source = s; g.exutoire = e; }
    }
  }
  return g;
}

function dijkstra(g, depart, arrivee) {
  const dist = new Map([[depart, 0]]);
  const avant = new Map();
  const file = [[0, depart]];
  const faits = new Set();
  while (file.length) {
    let min = 0;
    for (let i = 1; i < file.length; i++) if (file[i][0] < file[min][0]) min = i;
    const [d, n] = file.splice(min, 1)[0];
    if (faits.has(n)) continue;
    faits.add(n);
    if (n === arrivee) break;
    for (const [v, w] of g.voisins.get(n) ?? []) {
      if (d + w < (dist.get(v) ?? Infinity)) {
        dist.set(v, d + w);
        avant.set(v, n);
        file.push([d + w, v]);
      }
    }
  }
  return { dist, avant };
}

/** Ajoute aux lignes le point de la rivière le plus proche d'une limite donnée, sans attendre un sommet. */
export function inserer(lignes, point) {
  const k = Math.cos(rad(point[1]));
  let choix = null;
  for (const ligne of lignes) {
    for (let i = 1; i < ligne.length; i++) {
      const [a, b] = [ligne[i - 1], ligne[i]];
      const [dx, dy] = [(b[0] - a[0]) * k, b[1] - a[1]];
      const f = Math.max(0, Math.min(1, ((point[0] - a[0]) * k * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const p = [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
      const d = distance(p, point);
      if (!choix || d < choix.d) choix = { d, ligne, i, f, p };
    }
  }
  if (choix && choix.f > 0 && choix.f < 1) choix.ligne.splice(choix.i, 0, choix.p);
}

export function plusProche(g, point) {
  let noeud = null;
  let ecart = Infinity;
  for (const [k, p] of g.points) {
    const d = distance(p, point);
    if (d < ecart) { ecart = d; noeud = k; }
  }
  return { noeud, ecart };
}

/** Point du cours d'eau g le plus proche de l'extrémité aval d'un affluent (ou l'inverse). */
export function confluence(g, autre) {
  const fin = autre.points.get(autre.exutoire);
  const a = plusProche(g, fin);
  const b = plusProche(autre, g.points.get(g.exutoire));
  return a.ecart <= b.ecart ? a : { noeud: g.exutoire, ecart: b.ecart };
}

/** Ligne la plus directe entre deux nœuds, par les bras principaux. */
export function chemin(g, depart, arrivee) {
  const { avant } = dijkstra(g, depart, arrivee);
  const cles = [arrivee];
  while (cles[0] !== depart) {
    const p = avant.get(cles[0]);
    if (!p) throw new Error('Limites non reliées par le cours d’eau');
    cles.unshift(p);
  }
  return cles.map((k) => g.points.get(k));
}

/**
 * Parcourt le cours d'eau sur une longueur donnée depuis un nœud, le long de l'axe
 * source → exutoire (vers l'aval si positif, vers l'amont si négatif).
 * Renvoie des points ; le dernier est ajouté au réseau pour pouvoir en repartir.
 */
export function avancer(g, depart, metres) {
  const axe = chemin(g, depart, metres >= 0 ? g.exutoire : g.source);
  let reste = Math.abs(metres);
  const ligne = [axe[0]];
  for (let i = 1; i < axe.length && reste > 0; i++) {
    const d = distance(axe[i - 1], axe[i]);
    if (d <= reste) {
      ligne.push(axe[i]);
      reste -= d;
    } else {
      const f = reste / d;
      const p = [axe[i - 1][0] + f * (axe[i][0] - axe[i - 1][0]), axe[i - 1][1] + f * (axe[i][1] - axe[i - 1][1])];
      ligne.push(p);
      reste = 0;
    }
  }
  return ligne;
}
