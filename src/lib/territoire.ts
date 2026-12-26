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
import partenairesBruts from '../../territoire/donnees/partenaires.json';

export interface Evenement { titre: string; date: string; horaires?: string; lieu?: string }
interface Agenda {
  ateliersJeunes: { presentation: string; lieu: string; places: number; dates: string[] };
  montageMouches: { presentation: string; lieu: string; dates: string[] };
  evenements: Evenement[];
}
const agenda = agendaBrut as Agenda;
const partenaires = (partenairesBruts as { partenaires: { nom: string; url?: string }[] }).partenaires;

export { reglages, alerte, tarifs, depositaires, parcours, reglementation, agenda, hebergements, lieux, partenaires };

const photos = import.meta.glob<{ default: ImageMetadata }>('/territoire/photos/*.{jpg,jpeg,png,webp}', { eager: true });
/** Photo du territoire, par son nom de fichier sans extension. */
export function photo(nom: string): ImageMetadata {
  const trouvee = Object.entries(photos).find(([chemin]) => chemin.split('/').at(-1)!.replace(/\.\w+$/, '') === nom);
  if (!trouvee) throw new Error(`Photo introuvable : territoire/photos/${nom}`);
  return trouvee[1].default;
}

const logos = import.meta.glob<{ default: ImageMetadata }>('/territoire/logo.{svg,png,jpg,webp}', { eager: true });
/** Logo de l'association ; vide tant que territoire/logo.* n'est pas fourni. */
export const logo = Object.values(logos)[0]?.default;

export const navigation = [
  { href: '/pecher/', label: 'Pêcher' },
  { href: '/ou-pecher/', label: 'Où pêcher' },
  { href: '/milieux/', label: 'Milieux aquatiques' },
  { href: '/actions/', label: 'Nos actions' },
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

/** Mètres écrits à la française : « 2 200 m ». */
export const metres = (m: number) => `${m.toLocaleString('fr-FR')} m`;
export const lienTel = (tel: string) => `tel:+33${tel.replace(/\D/g, '').replace(/^0/, '')}`;
