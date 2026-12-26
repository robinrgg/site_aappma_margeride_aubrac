// Codes couleur partagés par la carte, sa légende et ses fiches.

/** Classes de qualité IPR, couleurs conventionnelles de l'état écologique (DCE). */
export const CLASSES_IPR = [
  { code: 1, libelle: 'Très bon', couleur: '#2e6fd1' },
  { code: 2, libelle: 'Bon', couleur: '#3ba55c' },
  { code: 3, libelle: 'Moyen', couleur: '#f2c200' },
  { code: 4, libelle: 'Médiocre', couleur: '#f08a24' },
  { code: 5, libelle: 'Mauvais', couleur: '#d63a2f' },
] as const;

/** État des secteurs dans le plan départemental (PDPG). Mêmes couleurs dans global.css. */
export const ETATS = {
  conforme: { libelle: 'Conforme', pluriel: 'conformes', couleur: '#2f7d4f', sens: 'La truite, ou l’espèce repère, y vit et s’y reproduit normalement.' },
  'peu-perturbe': { libelle: 'Peu perturbé', pluriel: 'peu perturbés', couleur: '#d98200', sens: 'L’espèce repère accomplit son cycle de vie, mais le milieu limite son nombre.' },
  'tres-perturbe': { libelle: 'Très perturbé', pluriel: 'très perturbés', couleur: '#b3261e', sens: 'L’espèce repère y accomplit difficilement son cycle de vie.' },
} as const;
export type Etat = keyof typeof ETATS;

export const COULEUR_SANS_IPR = '#8a99a6';
/** Stations hydrométriques : bleu « eau » soutenu, bien visible sur les deux fonds. */
export const COULEUR_HYDRO = '#1565c0';

export const couleurIpr = (classe: number | null) =>
  CLASSES_IPR.find((c) => c.code === classe)?.couleur ?? COULEUR_SANS_IPR;
