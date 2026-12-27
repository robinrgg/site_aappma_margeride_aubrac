// Point d'accès unique aux données de l'AAPPMA (dossier territoire/).
// Les pages n'importent jamais ces fichiers directement : pour une autre
// association, seul le contenu de territoire/ change.
import type { ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';
import reglages from '../../territoire/reglages.json';
import alerte from '../../territoire/donnees/alerte.json';
import tarifs from '../../territoire/donnees/tarifs.json';
import depositaires from '../../territoire/donnees/depositaires.json';
import parcours from '../../territoire/donnees/parcours.json';
import reglementation from '../../territoire/donnees/reglementation.json';
import agendaBrut from '../../territoire/donnees/agenda.json';
import hebergements from '../../territoire/donnees/hebergements.json';
import lieux from '../../territoire/donnees/lieux.json';
import diagnosticBrut from '../../territoire/donnees/diagnostic.json';
import type { Etat } from '../scripts/carte/couleurs';
import equipe from '../../territoire/donnees/equipe.json';
import entetes from '../../territoire/donnees/entetes.json';
import photosAccueil from '../../territoire/donnees/photos-accueil.json';
import partenairesBruts from '../../territoire/donnees/partenaires.json';

export interface Evenement { titre: string; date: string; horaires?: string; lieu?: string }
interface Agenda {
  ateliersJeunes: { presentation: string; lieu: string; places: number; dates: string[] };
  montageMouches: { presentation: string; lieu: string; dates: string[] };
  evenements: Evenement[];
}
const agenda = agendaBrut as Agenda;
const partenaires = (partenairesBruts as { partenaires: { nom: string; url?: string }[] }).partenaires;

export interface Secteur { id: string; nom: string; ou: string; etat: Etat; causes: string[]; priorites: string[]; fiche: string }
const diagnostic = diagnosticBrut as Omit<typeof diagnosticBrut, 'secteurs'> & { secteurs: Secteur[] };

export { reglages, diagnostic, alerte, tarifs, depositaires, parcours, reglementation, agenda, hebergements, lieux, partenaires, equipe };

const photos = import.meta.glob<{ default: ImageMetadata }>('/territoire/photos/*.{jpg,jpeg,png,webp}', { eager: true });
/** Photo du territoire, par son nom de fichier (avec ou sans dossier et extension). */
export function photo(chemin: string): ImageMetadata {
  const nom = chemin.split('/').at(-1)!.replace(/\.\w+$/, '');
  const trouvee = Object.entries(photos).find(([fichier]) => fichier.split('/').at(-1)!.replace(/\.\w+$/, '') === nom);
  if (!trouvee) throw new Error(`Photo introuvable : territoire/photos/${nom}`);
  return trouvee[1].default;
}

/** Photos du diaporama et de la galerie de l'accueil. */
export const diaporama = photosAccueil.diaporama.map((d) => ({ ...d, photo: photo(d.photo) }));
export const galerie = photosAccueil.galerie.map((g) => ({ ...g, photo: photo(g.photo) }));

/** Photo d'en-tête d'une page : la sienne, sinon celle de sa rubrique, sinon aucune. */
export function entete(page: string): { image: ImageMetadata; cadrage: string } | undefined {
  const trouvee = entetes.entetes.filter((e) => page.startsWith(e.page)).sort((a, b) => b.page.length - a.page.length)[0];
  return trouvee && { image: photo(trouvee.photo), cadrage: trouvee.cadrage };
}

const logos = import.meta.glob<{ default: ImageMetadata }>('/territoire/logo.{svg,png,jpg,webp}', { eager: true });
/** Logo de l'association ; vide tant que territoire/logo.* n'est pas fourni. */
export const logo = Object.values(logos)[0]?.default;

export const navigation = [
  { href: '/pecher/', label: 'Pêcher' },
  { href: '/gestion-des-milieux/', label: 'Gestion des milieux' },
  { href: '/jeunes-et-ateliers/', label: 'Jeunes et ateliers' },
  { href: '/association/', label: 'L’association' },
  { href: '/actualites/', label: 'Actualités' },
  { href: '/contact/', label: 'Contact' },
] as const;

/** Fiches des espèces présentes sur le territoire, dans l'ordre d'affichage. */
export async function especesDuTerritoire() {
  const fiches = await getCollection('especes');
  const inconnue = reglages.especes.find((id) => !fiches.some((f) => f.id === id));
  if (inconnue) throw new Error(`Espèce sans fiche dans src/content/especes/ : ${inconnue}`);
  return fiches.filter((f) => reglages.especes.includes(f.id)).sort((a, b) => a.data.ordre - b.data.ordre);
}

/** Sous-pages des deux grandes rubriques, affichées sous leur titre. */
export const rubriques: { href: string; label: string; pages: { href: string; label: string }[] }[] = [
  { href: '/pecher/', label: 'Pêcher', pages: [
    { href: '/pecher/carte-de-peche/', label: 'Carte de pêche' },
    { href: '/pecher/depositaires/', label: 'Points de vente' },
    { href: '/pecher/reglementation/', label: 'Réglementation' },
    { href: '/pecher/ou-pecher/', label: 'Où pêcher' },
    { href: '/pecher/bons-gestes/', label: 'Bons gestes' },
    ...(reglages.modules.hebergements ? [{ href: '/pecher/hebergements/', label: 'Hébergements' }] : []),
  ] },
  { href: '/gestion-des-milieux/', label: 'Gestion des milieux', pages: [
    { href: '/gestion-des-milieux/etat-des-rivieres/', label: 'État des rivières' },
    { href: '/gestion-des-milieux/plan-de-gestion/', label: 'Plan de gestion' },
    { href: '/gestion-des-milieux/suivis/', label: 'Suivis' },
    { href: '/gestion-des-milieux/restauration/', label: 'Restauration' },
    { href: '/gestion-des-milieux/veille/', label: 'Veille' },
    { href: '/gestion-des-milieux/comprendre-la-riviere/', label: 'Comprendre' },
    { href: '/gestion-des-milieux/especes/', label: 'Espèces' },
  ] },
];

/** Page de la gestion des milieux où chaque type d'action est présenté. */
export const rubriqueAction: Record<string, { href: string; label: string }> = {
  Suivi: { href: '/gestion-des-milieux/suivis/', label: 'Suivis' },
  Animation: { href: '/gestion-des-milieux/suivis/', label: 'Suivis' },
  Restauration: { href: '/gestion-des-milieux/restauration/', label: 'Restauration' },
  Aménagement: { href: '/gestion-des-milieux/restauration/', label: 'Restauration' },
  Sauvetage: { href: '/gestion-des-milieux/veille/', label: 'Veille' },
};

/** Actions publiées d'une page (Suivis, Restauration ou Veille), de la plus récente à la plus ancienne. */
export async function actionsDe(href?: string) {
  return (await getCollection('projets', (p) => !p.data.draft && (!href || rubriqueAction[p.data.type].href === href)))
    .sort((a, b) => +b.data.ordre - +a.data.ordre);
}

/** Mètres écrits à la française : « 2 200 m ». */
export const metres = (m: number) => `${m.toLocaleString('fr-FR')} m`;
export const lienTel = (tel: string) => `tel:+33${tel.replace(/\D/g, '').replace(/^0/, '')}`;
