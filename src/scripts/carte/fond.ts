import L from 'leaflet';
import { url } from '../../lib/url';
import { RIVIERE } from './signes';

// Fond dessiné : relief, rivières selon leur importance, plans d'eau et bourgs.
// De loin il remplace le plan IGN ; de près, le plan prend le relais.

interface Fond { rivieres: [number, ...number[][]][]; plans: number[][]; noms: string[]; bourgs: { nom: string; lon: number; lat: number; rang: number }[] }
export interface Riviere { nom: string; points: L.LatLng[] }

export const ZOOM_PLAN = 12; // le plan IGN apparaît : il dessine et nomme lui-même les rivières
const LARGEURS = [[2.6, 1.7, 1, 0.5], [3.4, 2.3, 1.4, 0.7], [4.4, 3, 1.9, 1], [5.4, 3.8, 2.4, 1.3]];

/** Points écrits en cent-millièmes de degré, chacun par rapport au précédent. */
function lire(n: number[]): L.LatLng[] {
  const p: L.LatLng[] = [];
  for (let i = 0, x = 0, y = 0; i < n.length; i += 2) p.push(L.latLng((y += n[i + 1]) / 1e5, (x += n[i]) / 1e5));
  return p;
}

export async function chargerFond(carte: L.Map, planVisible: () => boolean): Promise<Riviere[]> {
  const r = await fetch(url('/data/carte/fond.json'));
  if (!r.ok) throw new Error(String(r.status));
  const f = (await r.json()) as Fond;
  const rendu = L.canvas({ pane: 'rivieres', padding: 0.4 });
  const base = { pane: 'rivieres', renderer: rendu, interactive: false, color: RIVIERE } as const;

  const parRang: L.LatLng[][][] = [[], [], [], []];
  const nommees: Riviere[] = [];
  for (const [nom, ...morceaux] of f.rivieres) {
    const entiere: L.LatLng[] = [];
    for (const [rang, ...n] of morceaux) {
      const points = lire(n);
      parRang[rang].push(points);
      entiere.push(...points);
    }
    if (nom >= 0) nommees.push({ nom: f.noms[nom], points: entiere });
  }
  const traits = parRang.map((l) => L.polyline(l, { ...base, lineCap: 'round' })).reverse();
  const lacs = L.polygon(f.plans.map((p) => [lire(p)]), { ...base, stroke: false, fillColor: RIVIERE, fillOpacity: 1 });
  const dessin = L.layerGroup([...traits, lacs]);

  const bourgs = [0, 1].map((rang) => L.layerGroup(f.bourgs.filter((b) => b.rang === rang).map((b) =>
    L.marker([b.lat, b.lon], {
      pane: 'noms', interactive: false, keyboard: false,
      icon: L.divIcon({ className: `bourg bourg--${rang}`, iconSize: [0, 0], html: `<span aria-hidden="true">${b.nom}</span>`, iconAnchor: [0, 0] }),
    }))));

  const adapter = () => {
    const z = carte.getZoom();
    const l = LARGEURS[z < 11 ? 0 : z < 12 ? 1 : z < 13 ? 2 : 3];
    traits.forEach((t, i) => t.setStyle({ weight: l[3 - i] }));
    const poser = (g: L.Layer, oui: boolean) => (oui ? g.addTo(carte) : g.remove());
    poser(dessin, z < (planVisible() ? ZOOM_PLAN : 16));
    poser(bourgs[0], z < ZOOM_PLAN);
    poser(bourgs[1], z >= 11 && z < ZOOM_PLAN);
  };
  carte.on('zoomend baselayerchange', adapter);
  adapter();
  return nommees;
}

interface Contexte {
  /** Points des tracés affichés : les noms les évitent. */
  traces: () => L.LatLng[][];
  planVisible: () => boolean;
}
interface Essai { nom: string; p: L.Point; angle: number; largeur: number; note: number }

/**
 * Écrit en petit les noms des cours d'eau que le plan IGN ne montre pas : de loin et sur les photos,
 * où il est absent, et de près quand une longue bande de couleur cache les siens.
 */
export function nommer(carte: L.Map, rivieres: Riviere[], { traces, planVisible }: Contexte) {
  const couche = L.layerGroup().addTo(carte);
  const crayon = document.createElement('canvas').getContext('2d')!;
  const PAS = 6;

  /** Position à l'écran, sans l'arrondi au pixel de Leaflet, qui confond les points voisins de loin. */
  const ecran = (g: L.LatLng) => carte.project(g).subtract(carte.getPixelOrigin()).add(carte.layerPointToContainerPoint([0, 0]));

  /** Partie visible d'une rivière, en points réguliers à l'écran. */
  function parties(points: L.LatLng[], cadre: L.Bounds): L.Point[][] {
    const suites: L.Point[][] = [[]];
    let avant: L.Point | null = null;
    let reste = 0;
    for (const g of points) {
      const p = ecran(g);
      if (avant) {
        const d = avant.distanceTo(p);
        if (d === 0) continue;
        if (cadre.intersects(L.bounds(avant, p))) {
          for (; reste <= d; reste += PAS) suites.at(-1)!.push(avant.add(p.subtract(avant).multiplyBy(reste / d)));
          reste -= d;
        } else if (suites.at(-1)!.length) { suites.push([]); reste = 0; }
      }
      avant = p;
    }
    return suites.filter((x) => x.length > 2);
  }

  /** Longues portions d'une rivière cachées par un tracé. Sous un tracé court, le nom de l'IGN se lit juste à côté. */
  function cachees(pas: L.Point[], ecart: (p: L.Point) => number): L.Point[][] {
    const suites: L.Point[][] = [[]];
    pas.forEach((p, i) => {
      if (ecart(pas[i - (i % 4)]) < 9) suites.at(-1)!.push(p);
      else if (suites.at(-1)!.length) suites.push([]);
    });
    return suites.filter((x) => x.length * PAS > 420);
  }

  /** Place le nom de chaque bourg là où il ne gêne rien, les plus peuplés d'abord ; sinon, garde seulement le point. */
  function placerBourgs(obstacles: L.Bounds[], cadre: L.Bounds) {
    for (const e of carte.getPane('noms')!.querySelectorAll<HTMLElement>('.bourg')) {
      const texte = e.querySelector('span')!;
      const { x, y } = carte.layerPointToContainerPoint(L.DomUtil.getPosition(e));
      const [l, h] = [texte.offsetWidth, texte.offsetHeight];
      const places = [0, 16].flatMap((d) => [[x - l / 2, y - h - 5 - d], [x + 8 + d, y - h / 2], [x - l - 8 - d, y - h / 2], [x - l / 2, y + 6 + d]]);
      const libre = places.find(([gauche, haut]) => {
        const b = L.bounds([gauche - 3, haut], [gauche + l + 3, haut + h]);
        return cadre.contains(b) && !obstacles.some((o) => o.overlaps(b));
      });
      texte.style.visibility = libre ? 'visible' : 'hidden';
      if (!libre) continue;
      texte.style.left = `${libre[0] - x}px`;
      texte.style.top = `${libre[1] - y}px`;
      obstacles.push(L.bounds([libre[0] - 4, libre[1] - 2], [libre[0] + l + 4, libre[1] + h + 2]));
    }
  }

  function ecrire() {
    couche.clearLayers();
    const z = carte.getZoom();
    const taille = 13;
    crayon.font = `italic 600 ${taille}px "Instrument Sans Variable"`;
    const cadre = L.bounds([0, 0], carte.getSize());
    const pres = planVisible() && z >= ZOOM_PLAN;
    const recouverts = traces().map((t) => t.map(ecran)).map((t) => ({ t, b: L.bounds(t) })).filter(({ t, b }) => t.length > 1 && b.intersects(cadre))
      .map(({ t, b }) => ({ t, b: L.bounds(b.min!.subtract([40, 40]), b.max!.add([40, 40])) }));
    /** Distance au tracé le plus proche ; infinie au-delà de 40 pixels, pour aller vite. */
    const ecartTrace = (p: L.Point) => {
      let m = Infinity;
      for (const { t, b } of recouverts) if (b.contains(p)) for (let i = 1; i < t.length; i++) m = Math.min(m, L.LineUtil.pointToSegmentDistance(p, t[i - 1], t[i]));
      return m;
    };

    const essais: Essai[] = [];
    for (const { nom, points } of rivieres) {
      const largeur = crayon.measureText(nom).width + 8;
      const n = Math.round(largeur / PAS);
      for (const pas of parties(points, cadre).flatMap((x) => (pres ? cachees(x, ecartTrace) : [x]))) {
        if (pas.length < n * (z < 11 ? 2.2 : 1.2)) continue;
        const portee = Math.min(n, pas.length - 1);
        for (let i = 0; i + portee < pas.length; i += Math.max(3, portee >> 2)) {
          const [a, b, m] = [pas[i], pas[i + portee], pas[i + (portee >> 1)]];
          let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          if (angle > 90) angle -= 180;
          if (angle < -90) angle += 180;
          const bout = pas.slice(i, i + portee + 1);
          const bosse = Math.max(...bout.map((q) => L.LineUtil.pointToSegmentDistance(q, a, b)));
          if (bosse > 30) continue;
          const couvert = pres || ecartTrace(m) < 9;
          const h = ((angle - 90) * Math.PI) / 180;
          const vers = L.point(Math.cos(h), Math.sin(h));
          // Au-dessus de la rivière si possible, sinon en dessous ; toujours au-delà de son bord le plus saillant.
          for (const cote of [1, -1]) {
            const saillie = Math.max(...bout.map((q) => cote * ((q.x - m.x) * vers.x + (q.y - m.y) * vers.y)));
            if (saillie > 22) continue;
            essais.push({
              nom, angle, largeur,
              p: m.add(vers.multiplyBy(cote * (saillie + taille * 0.55 + (couvert ? 8 : 3)))),
              note: bosse * 2 + (portee * PAS - a.distanceTo(b)) + Math.abs(angle) / 5 + (cote < 0 ? 5 : 0) - Math.min(points.length, 600) / 60,
            });
          }
        }
      }
    }
    essais.sort((a, b) => a.note - b.note);

    const boite = carte.getContainer().getBoundingClientRect();
    const obstacles = [...document.querySelectorAll('#carte .point svg, .legende, .fiche-panneau:not([hidden]), #carte .leaflet-control')].map((e) => {
      const r = e.getBoundingClientRect();
      return L.bounds([r.left - boite.left - 5, r.top - boite.top - 5], [r.right - boite.left + 5, r.bottom - boite.top + 5]);
    });
    placerBourgs(obstacles, cadre);
    const pris: { p: L.Point; nom: string }[] = [];
    let essayes = 0;
    for (const e of essais) {
      if (e.note > 75 || essayes++ > 4000) break;
      if (pris.some((x) => x.nom === e.nom && x.p.distanceTo(e.p) < 460)) continue;
      const a = (e.angle * Math.PI) / 180;
      const reperes = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((k) => e.p.add([(Math.cos(a) * e.largeur * k) / 2, (Math.sin(a) * e.largeur * k) / 2]));
      if (reperes.some((q) => !cadre.contains(q) || obstacles.some((b) => b.contains(q)) || pris.some((x) => q.distanceTo(x.p) < 24))) continue;
      if (reperes.some((q) => ecartTrace(q) < taille * 0.5 + 4)) continue;
      pris.push(...reperes.map((p) => ({ p, nom: e.nom })));
      L.marker(carte.containerPointToLatLng(e.p), {
        pane: 'noms', interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'nom-riviere', iconSize: [0, 0], html: `<svg width="1" height="1" aria-hidden="true"><text font-size="${taille}" text-anchor="middle" dominant-baseline="central" transform="rotate(${e.angle.toFixed(1)})">${e.nom}</text></svg>` }),
      }).addTo(couche);
    }
  }
  let attente = 0;
  const bientot = () => { window.clearTimeout(attente); attente = window.setTimeout(ecrire, 80); };
  carte.on('moveend zoomend baselayerchange', bientot);
  document.fonts.load('600 13px "Instrument Sans Variable"').finally(bientot);
  return bientot;
}
