import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './carte.css';
import type { Feature, FeatureCollection, LineString } from 'geojson';
import { url } from '../../lib/url';
import { chargerHydro, chargerPoissons } from './donnees';
import { COULEUR_HYDRO, ETATS, couleurIpr } from './couleurs';
import { ficheHydro, fichePoisson } from './fiches';
import { etatDe, ficheDepositaire, ficheTable, ficheTroncon, type Troncon } from './fiches-peche';
import territoireBrut from '../../../territoire/carte/territoire.geojson?raw';
import depositaires from '../../../territoire/donnees/depositaires.json';
import lieux from '../../../territoire/donnees/lieux.json';

// Carte interactive du territoire. Base reprise du site Anastomose (fonds IGN,
// fiches Hub'Eau, gestes), avec les couches « pêche » en plus. Plusieurs couches
// peuvent être affichées ensemble ; data-couches donne celles de départ.

const conteneur = document.getElementById('carte');
const panneau = document.getElementById('fiche');
const contenu = document.getElementById('fiche-contenu');
const fermer = document.getElementById('fiche-fermer');
const etat = document.getElementById('carte-etat');

type Construire = (signal: AbortSignal) => HTMLElement;

if (conteneur && panneau && contenu && fermer && etat) {
  // ---------------------------------------------------------------- Fonds IGN
  const lien = (href: string, texte: string) =>
    `<a href="${href}" target="_blank" rel="noopener noreferrer">${texte}<span class="visually-hidden"> (nouvel onglet)</span></a>`;
  const ign = (couche: string, style: string, matrices: string, format: string, options: L.TileLayerOptions = {}) =>
    L.tileLayer(
      `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=${style}&TILEMATRIXSET=${matrices}&FORMAT=${format}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`,
      { maxZoom: 18, attribution: `© ${lien('https://www.ign.fr/', 'IGN')}`, ...options },
    );

  const territoire = L.geoJSON(JSON.parse(territoireBrut) as FeatureCollection, {
    interactive: false,
    style: { color: '#1f3b2d', weight: 2.5, fill: false },
  });
  const limites = territoire.getBounds();
  const tactile = window.matchMedia('(pointer: coarse)').matches;
  const carte = L.map(conteneur, {
    dragging: !tactile,
    scrollWheelZoom: false,
    minZoom: 8,
    zoomSnap: 0.5,
    maxBounds: limites.pad(0.6),
  });
  carte.createPane('relief').classList.add('pane-relief');
  carte.createPane('rivieres').classList.add('pane-rivieres');
  carte.createPane('regles').style.zIndex = '390'; // sous les parcours et réserves
  const plan = L.layerGroup([
    ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'PM_0_19', 'image/png', { className: 'fond-plan' }),
    ign('ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW', 'estompage_grayscale', 'PM_0_15', 'image/png', { pane: 'relief', maxNativeZoom: 15, attribution: '' }),
    ign('HYDROGRAPHY.HYDROGRAPHY', 'normal', 'PM_6_18', 'image/png', { pane: 'rivieres', attribution: '' }),
  ]).addTo(carte);
  const photos = ign('ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'PM_0_19', 'image/jpeg');
  L.control.layers({ 'Plan IGN': plan, 'Photos aériennes': photos }, undefined, { position: 'topright' }).addTo(carte);
  L.control.scale({ imperial: false }).addTo(carte);
  carte.attributionControl.setPrefix(false);
  carte.attributionControl.addAttribution(`Débits et poissons : ${lien('https://hubeau.eaufrance.fr/', 'Hub’Eau')}`);

  // Hors du territoire, la carte est voilée.
  const anneaux = (JSON.parse(territoireBrut) as FeatureCollection).features.flatMap((f) =>
    f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((p) => p[0]) : []);
  L.polygon(
    [[[-85, -180], [-85, 180], [85, 180], [85, -180]], ...anneaux.map((a) => a.map(([x, y]) => [y, x] as L.LatLngTuple))] as L.LatLngExpression[][],
    { stroke: false, fillColor: '#f4f1ea', fillOpacity: 0.55, interactive: false },
  ).addTo(carte);
  territoire.addTo(carte);
  const cadrer = () => carte.fitBounds(limites, {
    paddingTopLeft: window.matchMedia('(min-width: 56rem)').matches ? [330, 12] : [8, 8],
    paddingBottomRight: [12, 12],
  });
  cadrer();

  // ---------------------------------------------------------------- Fiche
  let requete: AbortController | null = null;
  let retour: HTMLElement | null = null;
  let deselectionner = () => {};

  function ouvrir(construire: Construire, surligner?: () => () => void) {
    requete?.abort();
    deselectionner();
    deselectionner = surligner?.() ?? (() => {});
    requete = new AbortController();
    contenu!.replaceChildren(construire(requete.signal));
    panneau!.hidden = false;
    panneau!.scrollTop = 0;
    fermer!.focus({ preventScroll: true });
  }
  function fermerFiche() {
    requete?.abort();
    deselectionner();
    deselectionner = () => {};
    panneau!.hidden = true;
    (retour ?? conteneur!).focus({ preventScroll: true });
    retour = null;
  }
  fermer.addEventListener('click', fermerFiche);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panneau.hidden) fermerFiche();
  });

  // ---------------------------------------------------------------- Couches
  const couches = new Map<string, L.LayerGroup>();
  for (const nom of ['diagnostic', 'tailles', 'no-kill', 'reserves', 'depositaires', 'tables', 'debits', 'poissons']) couches.set(nom, L.layerGroup());

  function point(couche: string, lat: number, lon: number, nom: string, couleur: string, construire: Construire, carre = false) {
    const taille = 18;
    const icone = L.divIcon({
      className: '',
      iconSize: [44, 44],
      html: `<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">${carre
        ? `<rect x="${22 - taille / 2}" y="${22 - taille / 2}" width="${taille}" height="${taille}" rx="2" fill="${couleur}" stroke="#fff" stroke-width="2.5"/>`
        : `<circle cx="22" cy="22" r="${taille / 2}" fill="${couleur}" stroke="#fff" stroke-width="2.5"/>`}</svg>`,
    });
    L.marker([lat, lon], { icon: icone, title: nom, alt: nom, keyboard: true })
      .on('click', () => ouvrir(construire))
      .on('keypress', (e) => {
        if ((e as L.LeafletKeyboardEvent).originalEvent.key !== 'Enter') return;
        retour = (e.target as L.Marker).getElement() ?? null;
        ouvrir(construire);
      })
      .addTo(couches.get(couche)!);
  }

  const STYLES: Record<string, L.PathOptions> = {
    'no-kill': { color: '#c2410c', weight: 7 },
    reserve: { color: '#7a1230', weight: 7, dashArray: '9 7', lineCap: 'butt' },
    'taille-25': { color: '#5b2a86', weight: 5 },
    'taille-23': { color: '#2f7fb5', weight: 5 },
    'categorie-2': { color: '#1b1b1b', weight: 5 },
    'marche-interdite': { color: '#e0a100', weight: 4, dashArray: '2 8' },
    ...Object.fromEntries(Object.entries(ETATS).map(([etat, e]) => [`diagnostic-${etat}`, { color: e.couleur, weight: 6 }])),
  };
  const COUCHE: Record<string, string> = { 'no-kill': 'no-kill', reserve: 'reserves', taille: 'tailles', 'categorie-2': 'tailles', 'marche-interdite': 'tailles', diagnostic: 'diagnostic' };
  const troncons = new Map<string, { bornes: L.LatLngBounds; couche: string; ouvrir: () => void }>();

  function ajouterTroncon(f: Feature<LineString, Troncon>) {
    const p = f.properties;
    const style = STYLES[p.type === 'taille' ? `taille-${p.taille}` : p.type === 'diagnostic' ? `diagnostic-${etatDe(p.id)}` : p.type];
    const couche = couches.get(COUCHE[p.type])!;
    const ligne = f.geometry.coordinates.map(([x, y]) => [y, x] as L.LatLngTuple);
    const net = p.type === 'no-kill' || p.type === 'reserve';
    // Liseré blanc sous les parcours et réserves, pour les détacher du fond.
    if (net) L.polyline(ligne, { color: '#fff', weight: 11, opacity: 0.9, interactive: false }).addTo(couche);
    const pane = net ? 'overlayPane' : 'regles';
    const trait = L.polyline(ligne, { opacity: 0.95, ...style, pane, interactive: false }).addTo(couche);
    // De loin, les pointillés d'une courte réserve disparaîtraient : trait plein sous le niveau 13.
    if (p.type === 'reserve') {
      const adapter = () => trait.setStyle(carte.getZoom() < 13 ? { dashArray: '', lineCap: 'round' } : { dashArray: style.dashArray, lineCap: style.lineCap });
      carte.on('zoomend', adapter);
      adapter();
    }
    const surligner = () => {
      trait.setStyle({ weight: (style.weight ?? 5) + 5 });
      return () => trait.setStyle({ weight: style.weight });
    };
    const montrer = () => ouvrir(() => ficheTroncon(p), surligner);
    // Zone de clic large et invisible : utilisable au doigt.
    L.polyline(ligne, { weight: 26, opacity: 0, pane })
      .bindTooltip(ficheTroncon(p).querySelector('h2')!.textContent!, { sticky: true })
      .on('click', montrer)
      .addTo(couche);
    troncons.set(p.id, { bornes: L.latLngBounds(ligne), couche: COUCHE[p.type], ouvrir: montrer });
  }

  for (const d of depositaires.depositaires) {
    if (d.lon && d.lat) point('depositaires', d.lat, d.lon, `${d.nom}, ${d.commune}`, '#1f3b2d', () => ficheDepositaire(d), true);
  }
  for (const t of lieux.tables as { nom: string; lon?: number; lat?: number }[]) {
    if (t.lon && t.lat) point('tables', t.lat, t.lon, t.nom, '#8a5a1c', () => ficheTable(t), true);
  }

  const cases = [...document.querySelectorAll<HTMLInputElement>('input[name="couche"]')];
  function afficher(nom: string, oui: boolean) {
    const couche = couches.get(nom);
    if (!couche) return;
    if (oui) couche.addTo(carte);
    else couche.remove();
    const c = cases.find((x) => x.value === nom);
    if (c) c.checked = oui;
  }
  for (const c of cases) {
    c.addEventListener('change', () => {
      if (!panneau.hidden && !c.checked) fermerFiche();
      afficher(c.value, c.checked);
    });
    afficher(c.value, c.checked);
  }

  // Boutons « Voir sur la carte » des tableaux.
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-troncon]');
    const t = b && troncons.get(b.dataset.troncon!);
    if (!b || !t) return;
    afficher(t.couche, true);
    conteneur.scrollIntoView({ block: 'start' });
    carte.fitBounds(t.bornes, { maxZoom: 15, padding: [60, 60] });
    t.ouvrir();
    retour = b;
  });

  // ---------------------------------------------------------------- Gestes
  const aide = document.createElement('div');
  aide.className = 'carte-aide';
  aide.setAttribute('aria-hidden', 'true');
  conteneur.append(aide);
  let minuterie: number | undefined;
  function montrerAide(texte: string) {
    aide.textContent = texte;
    aide.classList.add('is-visible');
    window.clearTimeout(minuterie);
    minuterie = window.setTimeout(() => aide.classList.remove('is-visible'), 1500);
  }
  if (tactile) {
    conteneur.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) montrerAide('Utilisez deux doigts pour déplacer la carte');
    }, { passive: true });
  }
  let cumul = 0;
  conteneur.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) {
      montrerAide('Ctrl + molette pour zoomer sur la carte');
      return;
    }
    e.preventDefault();
    cumul += e.deltaY;
    if (Math.abs(cumul) < 50) return;
    const sens = cumul > 0 ? -1 : 1;
    cumul = 0;
    carte.setZoomAround(carte.mouseEventToContainerPoint(e), carte.getZoom() + sens * 0.5);
  }, { passive: false });

  // ---------------------------------------------------------------- Chargement
  const chargerTroncons = async () => {
    const r = await fetch(url('/data/carte/troncons.geojson'));
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as FeatureCollection<LineString, Troncon>;
  };
  Promise.allSettled([chargerTroncons(), chargerPoissons(), chargerHydro()]).then(([t, p, h]) => {
    const erreurs: string[] = [];
    if (t.status === 'fulfilled') t.value.features.forEach(ajouterTroncon);
    else erreurs.push('Parcours et réserves indisponibles.');
    if (p.status === 'fulfilled') p.value.stations.forEach((s) => point('poissons', s.lat, s.lon, s.nom, couleurIpr(s.iprClasse), (signal) => fichePoisson(s, signal)));
    else erreurs.push('Inventaires de poissons indisponibles.');
    if (h.status === 'fulfilled') h.value.stations.forEach((s) => point('debits', s.lat, s.lon, s.nom, COULEUR_HYDRO, (signal) => ficheHydro(s, signal)));
    else erreurs.push('Débits indisponibles.');
    etat.textContent = erreurs.join(' ');
    conteneur.dataset.pret = 'oui';
  });
}
