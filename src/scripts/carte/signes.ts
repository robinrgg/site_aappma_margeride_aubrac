// Signes de la carte : une seule source pour la carte et sa légende.
import { CLASSES_IPR, COULEUR_HYDRO, ETATS } from './couleurs';

export const RIVIERE = '#4a9cc0';
export const BORD = '#fff';

/** Tracés étroits, posés sur la rivière. « ame » : filet clair au milieu, pour reconnaître une réserve sans la couleur. */
export const TRACES = {
  'no-kill': { couleur: '#e8590c', ame: false },
  reserve: { couleur: '#9b1239', ame: true },
} as const;

/** Bandes larges, sous la rivière : ce qui vaut pour tout un secteur. */
export const BANDES: Record<string, string> = {
  'taille-25': '#7b4bb3',
  'taille-23': '#12908a',
  'categorie-2': '#7a5a2f',
  ...Object.fromEntries(Object.entries(ETATS).map(([id, e]) => [`diagnostic-${id}`, e.couleur])),
};
export const MARCHE = '#a34a00';

const GLYPHES = {
  carte: (c: string) => `<rect x="5" y="7.2" width="14" height="9.6" rx="1.6" fill="#fff"/><circle cx="8.7" cy="10.9" r="1.5" fill="${c}"/><path d="M12 10.2h4.6M12 12.4h4.6M7.2 14.5h9.4" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/>`,
  vagues: () => '<path d="M5 10q1.75-2 3.5 0t3.5 0 3.5 0 3.5 0M5 14.4q1.75-2 3.5 0t3.5 0 3.5 0 3.5 0" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>',
  poisson: (c: string, encre: string) => `<path d="M4.6 12c2.6-3.9 7.6-4.3 11-1l3.6-2.7v7.4L15.600 13c-3.400 3.300-8.400 2.900-11-1z" fill="${encre}"/><circle cx="8" cy="11.300" r=".95" fill="${c}"/>`,
  table: () => '<path d="M6 8.600h12M4.800 12.600h14.400M9.200 8.800 6.800 16.600M14.800 8.800l2.400 7.800" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>',
};
export type Glyphe = keyof typeof GLYPHES;
export const COULEUR_VENTE = '#1d4a3a';
export const COULEUR_TABLE = '#8a5a1c';

/** Pastille ronde avec son pictogramme, en SVG. */
export function pastille(glyphe: Glyphe, couleur: string, taille: number): string {
  // Sur les classes claires (bon, moyen, médiocre), le poisson est sombre pour rester lisible.
  const clair = CLASSES_IPR.some((c) => c.couleur === couleur && c.code >= 2 && c.code <= 4);
  return `<svg viewBox="0 0 24 24" width="${taille}" height="${taille}" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${couleur}" stroke="#fff" stroke-width="1.8"/>${GLYPHES[glyphe](couleur, clair ? '#07120f' : '#fff')}</svg>`;
}

const COURBE = 'M3 10C11 3 21 17 33 7';
const trait = (couleur: string, largeur: number, plus = '') => `<path d="${COURBE}" fill="none" stroke="${couleur}" stroke-width="${largeur}" stroke-linecap="round"${plus}/>`;
/** Le même signe que sur la carte, dessiné pour la légende. */
export function signe(type: string): string {
  const bande = BANDES[type];
  const dedans = type in TRACES
    ? trait(BORD, 8.5) + trait(TRACES[type as keyof typeof TRACES].couleur, 5.5) + (TRACES[type as keyof typeof TRACES].ame ? trait('#fff', 1.6) : '')
    : bande ? trait(bande, 10) + trait('#fff', 3.4) + trait(RIVIERE, 2)
    : type === 'marche-interdite' ? trait(BORD, 3) + trait(RIVIERE, 2) + trait(BORD, 7.5, ' stroke-dasharray="0.1 9.500"') + trait(MARCHE, 5, ' stroke-dasharray="0.1 9.500"')
    : trait(RIVIERE, 3);
  return `<svg class="signe" viewBox="0 0 36 17" width="36" height="17" aria-hidden="true">${dedans}</svg>`;
}
export const pastilleHydro = (taille: number) => pastille('vagues', COULEUR_HYDRO, taille);
