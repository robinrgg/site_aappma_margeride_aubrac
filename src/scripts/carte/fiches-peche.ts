import { h } from './dom';
import parcours from '../../../territoire/donnees/parcours.json';

// Fiches des couches « pêche » : parcours sans tuer, réserves, tailles, points de vente.

export interface Troncon { id: string; type: string; taille?: number; nom?: string; texte?: string }

const metres = (m: number) => `${m.toLocaleString('fr-FR')} m`;

function fiche(type: string, titre: string, lieu: string, ...suite: (Node | null)[]) {
  return h('article', { class: 'fiche', 'aria-labelledby': 'fiche-titre' },
    h('header', {}, h('p', { class: 'fiche__type' }, type), h('h2', { class: 'fiche__titre', id: 'fiche-titre' }, titre), lieu ? h('p', { class: 'fiche__lieu' }, lieu) : null),
    ...suite);
}

const SOURCE = () => h('p', { class: 'fiche__source' }, `Règles ${parcours.annee}. Tracé indicatif : les panneaux et l’arrêté préfectoral font foi.`);

export function ficheTroncon(t: Troncon): HTMLElement {
  if (t.type === 'sans-tuer' || t.type === 'reserve') {
    const p = [...parcours.sansTuer, ...parcours.reserves].find((x) => x.id === t.id);
    if (!p) return fiche('Cours d’eau', t.nom ?? t.id, '');
    const sansTuer = t.type === 'sans-tuer';
    return fiche(sansTuer ? 'Parcours sans tuer' : 'Réserve de pêche', p.cours, p.commune,
      h('p', { class: 'fiche__regle' }, sansTuer
        ? 'Toutes techniques, hameçons simples sans ardillon. Tout poisson est remis à l’eau aussitôt.'
        : 'Pêche interdite toute l’année.'),
      h('dl', { class: 'fiche__infos' },
        h('dt', {}, 'Longueur'), h('dd', {}, metres(p.longueur)),
        p.aval ? h('dt', {}, 'Amont') : h('dt', {}, 'Lieu'), h('dd', {}, p.amont),
        p.aval ? h('dt', {}, 'Aval') : null, p.aval ? h('dd', {}, p.aval) : null),
      SOURCE());
  }
  if (t.type === 'marche-interdite') {
    return fiche('Règle particulière', 'Pas de pêche en marchant dans l’eau', t.nom ?? '',
      h('p', { class: 'fiche__regle' }, 'Toute l’année, entre le pont du Moulin de la Folle et le pont des Moulins de Beauregard. La traversée reste autorisée.'), SOURCE());
  }
  const seconde = t.type === 'categorie-2';
  return fiche(seconde ? 'Deuxième catégorie' : 'Première catégorie', `Truite : ${t.taille} cm minimum`, t.nom ?? '',
    h('p', { class: 'fiche__regle' }, '5 salmonidés par jour et par pêcheur. Taille mesurée du museau au bout de la queue déployée.'), SOURCE());
}

export function ficheDepositaire(d: { commune: string; nom: string; adresse: string; telephone: string; horaires: string }): HTMLElement {
  return fiche('Point de vente des cartes', d.nom, d.commune,
    h('p', {}, d.adresse),
    h('p', {}, h('a', { href: `tel:+33${d.telephone.replace(/\D/g, '').slice(1)}` }, d.telephone)),
    d.horaires ? h('p', { class: 'fiche__note' }, d.horaires) : h('p', { class: 'fiche__note' }, 'Téléphonez pour connaître les horaires.'));
}

export const ficheTable = (t: { nom: string }): HTMLElement => fiche('Table de pique-nique', t.nom, 'Installée par l’association');
