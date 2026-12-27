import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './carte.css';
import type { Feature, FeatureCollection, LineString } from 'geojson';
import { url } from '../../lib/url';
import { chargerHydro, chargerPoissons } from './donnees';
import { COULEUR_HYDRO, couleurIpr } from './couleurs';
import { ZOOM_PLAN, chargerFond, nommer } from './fond';
import { BANDES, BORD, COULEUR_TABLE, COULEUR_VENTE, MARCHE, RIVIERE, TRACES, pastille, type Glyphe } from './signes';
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
    pane: 'voile', // sous les rivières qui font la limite
    style: { color: '#1f3b2d', weight: 2, fill: false },
  });
  const limites = territoire.getBounds();
  const tactile = window.matchMedia('(pointer: coarse)').matches;
  const carte = L.map(conteneur, {
    dragging: !tactile,
    scrollWheelZoom: false,
    minZoom: 8,
    zoomSnap: 0.25,
    maxBounds: limites.pad(0.6),
  });
  carte.createPane('relief').classList.add('pane-relief');
  carte.createPane('papier').classList.add('pane-papier');
  carte.createPane('voile').classList.add('pane-voile');
  carte.createPane('rivieres').classList.add('pane-rivieres');
  carte.createPane('regles').style.zIndex = '320'; // bandes larges, sous les rivières
  carte.createPane('noms').classList.add('pane-noms');
  const relief = ign('ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW', 'estompage_grayscale', 'PM_0_15', 'image/png', { pane: 'relief', maxNativeZoom: 15 });
  const plan = L.layerGroup([relief]).addTo(carte);
  const planIgn = ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'PM_0_19', 'image/png', { className: 'fond-plan' });
  const photos = ign('ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'PM_0_19', 'image/jpeg');
  L.control.layers({ Plan: plan, 'Photos aériennes': photos }, undefined, { position: 'topright', collapsed: false }).addTo(carte);
  L.control.scale({ imperial: false }).addTo(carte);
  carte.attributionControl.setPrefix(false);
  carte.attributionControl.addAttribution(`Débits et poissons : ${lien('https://hubeau.eaufrance.fr/', 'Hub’Eau')}`);

  // Hors du territoire, la carte est voilée.
  const anneaux = (JSON.parse(territoireBrut) as FeatureCollection).features.flatMap((f) =>
    f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((p) => p[0]) : []);
  const voile = L.polygon(
    [[[-85, -180], [-85, 180], [85, 180], [85, -180]], ...anneaux.map((a) => a.map(([x, y]) => [y, x] as L.LatLngTuple))] as L.LatLngExpression[][],
    { pane: 'voile', stroke: false, fillColor: '#fff', fillOpacity: 0.5, interactive: false },
  ).addTo(carte);
  territoire.addTo(carte);
  // De loin, ce fond uni couvre le plan IGN à l'intérieur du territoire : on y voit la carte dessinée.
  const papier = L.polygon(anneaux.map((a) => [a.map(([x, y]) => [y, x] as L.LatLngTuple)]), { pane: 'papier', stroke: false, fillColor: '#e9eedd', fillOpacity: 1, interactive: false });

  // De loin, un fond dessiné dans le territoire ; de près, le plan IGN. Autour, un voile blanc transparent.
  let fondDessine = true;
  const surPlan = () => carte.hasLayer(plan);
  let renommer = () => {}; // replace les noms des cours d'eau
  function adapterFond() {
    const z = carte.getZoom();
    if (surPlan()) planIgn.addTo(carte);
    else planIgn.remove();
    if (surPlan() && z < ZOOM_PLAN && fondDessine) papier.addTo(carte);
    else papier.remove();
    voile.setStyle({ fillOpacity: z < ZOOM_PLAN ? 0.45 : z < 14 ? 0.35 : 0.15 });
    conteneur!.classList.toggle('carte--photos', !surPlan());
    conteneur!.classList.toggle('carte--loin', z < ZOOM_PLAN);
  }
  carte.on('zoomend baselayerchange', adapterFond);
  const legende = document.querySelector<HTMLElement>('.legende');
  const cadrer = () => carte.fitBounds(limites, {
    // La légende flotte sur la carte : le territoire se place à côté.
    paddingTopLeft: window.matchMedia('(min-width: 56rem)').matches && legende ? [legende.offsetLeft + legende.offsetWidth + 16, 16] : [10, 68],
    paddingBottomRight: [16, 24],
  });
  cadrer();
  adapterFond();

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
    renommer();
    panneau!.scrollTop = 0;
    fermer!.focus({ preventScroll: true });
  }
  function fermerFiche() {
    requete?.abort();
    deselectionner();
    deselectionner = () => {};
    panneau!.hidden = true;
    renommer();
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

  const PASTILLE = tactile ? 32 : 26;
  const points: { marque: L.Marker; couche: string }[] = [];
  function point(couche: string, lat: number, lon: number, nom: string, glyphe: Glyphe, couleur: string, construire: Construire) {
    // Seule la pastille répond au clic (voir carte.css) : deux points voisins restent faciles à distinguer.
    const icone = L.divIcon({ className: 'point', iconSize: [PASTILLE, PASTILLE], html: pastille(glyphe, couleur, PASTILLE) });
    const marque =     L.marker([lat, lon], { icon: icone, alt: nom, keyboard: true, riseOnHover: true })
      .bindTooltip(nom, { className: 'etiquette', direction: 'top', offset: [0, -14] })
      .on('add', (e) => (e.target as L.Marker).getElement()?.setAttribute('aria-label', nom))
      .on('click', () => ouvrir(construire))
      .on('keypress', (e) => {
        if ((e as L.LeafletKeyboardEvent).originalEvent.key !== 'Enter') return;
        retour = (e.target as L.Marker).getElement() ?? null;
        ouvrir(construire);
      })
      .addTo(couches.get(couche)!);
    points.push({ marque, couche });
  }
  /** Écarte les pastilles qui se couvrent, pour que chacune se voie et se choisisse. */
  function ecarter() {
    const vus = points.filter((p) => carte.hasLayer(couches.get(p.couche)!)).map((p) => {
      const o = carte.latLngToLayerPoint(p.marque.getLatLng());
      return { e: p.marque.getElement(), o, x: o.x, y: o.y };
    });
    const ecart = PASTILLE + 4;
    for (let tour = 0; tour < 24; tour++) {
      for (const [i, a] of vus.entries()) for (const b of vus.slice(i + 1)) {
        const [dx, dy] = [b.x - a.x || 0.1, b.y - a.y];
        const d = Math.hypot(dx, dy);
        if (d >= ecart) continue;
        const pousse = (ecart - d) / 2 / d;
        a.x -= dx * pousse; a.y -= dy * pousse; b.x += dx * pousse; b.y += dy * pousse;
      }
    }
    for (const v of vus) {
      const f = Math.min(1, (PASTILLE * 2) / (Math.hypot(v.x - v.o.x, v.y - v.o.y) || 1));
      const image = v.e?.querySelector('svg');
      if (image) image.style.transform = `translate(${((v.x - v.o.x) * f).toFixed(1)}px, ${((v.y - v.o.y) * f).toFixed(1)}px)`;
    }
  }
  carte.on('zoomend', ecarter);

  // Largeur des tracés selon l'échelle : fins de loin, francs de près.
  const largeur = () => { const z = carte.getZoom(); return z < 11 ? 5 : z < 12 ? 6 : z < 14 ? 7 : 8; };
  const COUCHE: Record<string, string> = { 'no-kill': 'no-kill', reserve: 'reserves', taille: 'tailles', 'categorie-2': 'tailles', 'marche-interdite': 'tailles', diagnostic: 'diagnostic' };
  const troncons = new Map<string, { bornes: L.LatLngBounds; couche: string; ligne: L.LatLng[]; ouvrir: () => void }>();

  function ajouterTroncon(f: Feature<LineString, Troncon>) {
    const p = f.properties;
    const couche = couches.get(COUCHE[p.type])!;
    const ligne = f.geometry.coordinates.map(([x, y]) => L.latLng(y, x));
    const trace = TRACES[p.type as keyof typeof TRACES];
    const pane = trace ? 'overlayPane' : 'regles';
    const traits: { l: L.Polyline; w: (n: number, choisi: boolean) => number }[] = [];
    const tracer = (w: (n: number, choisi: boolean) => number, options: L.PolylineOptions) => {
      const l = L.polyline(ligne, { pane, interactive: false, ...options }).addTo(couche);
      traits.push({ l, w });
      return l;
    };
    if (trace) {
      tracer((n, c) => n + (c ? 12 : 0), { color: '#07120f', opacity: 0.9 }); // contour du tracé choisi
      tracer((n) => n + 3.5, { color: BORD });
      tracer((n) => n, { color: trace.couleur });
      if (trace.ame) tracer((n) => (n < 6 ? 1 : n * 0.26), { color: '#fff' });
    } else if (p.type === 'marche-interdite') {
      tracer((n, c) => n + (c ? 5 : 2.5), { pane: 'overlayPane', color: BORD, dashArray: '0.1 13' });
      tracer((n, c) => n - (c ? 0 : 0.5), { pane: 'overlayPane', color: MARCHE, dashArray: '0.1 13' });
    } else {
      const couleur = BANDES[p.type === 'taille' ? `taille-${p.taille}` : p.type === 'diagnostic' ? `diagnostic-${etatDe(p.id)}` : p.type];
      tracer((n, c) => n * 2 + (c ? 9 : 2), { color: '#fff', opacity: 0.75 });
      tracer((n, c) => n * 1.8 + (c ? 4 : 0), { color: couleur, opacity: 0.92 });
      tracer((n) => (n > 7 ? 4 : n > 6 ? 3 : 0), { color: RIVIERE }); // de près, la rivière reste visible au milieu de la bande
    }
    let choisi = false;
    const adapter = () => { const n = largeur(); traits.forEach(({ l, w }) => l.setStyle({ weight: w(n, choisi) })); };
    carte.on('zoomend', adapter);
    adapter();
    const surligner = () => {
      choisi = true;
      adapter();
      traits.forEach(({ l }) => l.bringToFront());
      return () => { choisi = false; adapter(); };
    };
    const montrer = () => ouvrir(() => ficheTroncon(p), surligner);
    // Zone de clic invisible, plus large au doigt qu'à la souris.
    const fiche = ficheTroncon(p);
    const titre = [fiche.querySelector('h2'), fiche.querySelector('.fiche__type')].map((e) => e?.textContent).filter(Boolean).join(' · ');
    L.polyline(ligne, { weight: tactile ? 26 : 16, opacity: 0, pane })
      .bindTooltip(titre, { sticky: true, className: 'etiquette', direction: 'top', offset: [0, -8] })
      .on('click', montrer)
      .addTo(couche);
    troncons.set(p.id, { bornes: L.latLngBounds(ligne), couche: COUCHE[p.type], ligne, ouvrir: montrer });
  }

  for (const d of depositaires.depositaires) {
    if (d.lon && d.lat) point('depositaires', d.lat, d.lon, `${d.nom}, ${d.commune}`, 'carte', COULEUR_VENTE, () => ficheDepositaire(d));
  }
  for (const t of lieux.tables as { nom: string; lon?: number; lat?: number }[]) {
    if (t.lon && t.lat) point('tables', t.lat, t.lon, t.nom, 'table', COULEUR_TABLE, () => ficheTable(t));
  }

  const cases = [...document.querySelectorAll<HTMLInputElement>('input[name="couche"]')];
  function afficher(nom: string, oui: boolean) {
    const couche = couches.get(nom);
    if (!couche) return;
    if (oui) couche.addTo(carte);
    else couche.remove();
    const c = cases.find((x) => x.value === nom);
    if (c) c.checked = oui;
    ecarter();
    renommer();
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
    t.ouvrir();
    // Le tracé se place entre la légende et la fiche. Zoom entier : le plan IGN reste net.
    const large = window.matchMedia('(min-width: 56rem)').matches;
    const gauche = L.point(large && legende ? legende.offsetLeft + legende.offsetWidth + 40 : 40, 50);
    const droite = L.point(large ? panneau.offsetWidth + 50 : 40, 50);
    const zoom = Math.max(11, Math.min(15, Math.floor(carte.getBoundsZoom(t.bornes, false, gauche.add(droite)))));
    const centre = carte.project(t.bornes.getCenter(), zoom).add(droite.subtract(gauche).divideBy(2));
    carte.setView(carte.unproject(centre, zoom), zoom);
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
  const visibles = () => [...troncons.values()].filter((t) => carte.hasLayer(couches.get(t.couche)!)).map((t) => t.ligne);
  Promise.allSettled([chargerTroncons(), chargerPoissons(), chargerHydro(), chargerFond(carte, surPlan)]).then(([t, p, h, f]) => {
    const erreurs: string[] = [];
    if (t.status === 'fulfilled') t.value.features.forEach(ajouterTroncon);
    else erreurs.push('Parcours et réserves indisponibles.');
    if (p.status === 'fulfilled') p.value.stations.forEach((s) => point('poissons', s.lat, s.lon, s.nom, 'poisson', couleurIpr(s.iprClasse), (signal) => fichePoisson(s, signal)));
    else erreurs.push('Inventaires de poissons indisponibles.');
    if (h.status === 'fulfilled') h.value.stations.forEach((s) => point('debits', s.lat, s.lon, s.nom, 'vagues', COULEUR_HYDRO, (signal) => ficheHydro(s, signal)));
    else erreurs.push('Débits indisponibles.');
    if (f.status === 'fulfilled') renommer = nommer(carte, f.value, { traces: visibles, planVisible: surPlan });
    else { fondDessine = false; adapterFond(); }
    ecarter();
    etat.textContent = erreurs.join(' ');
    conteneur.dataset.pret = 'oui';
  });
}
