import { h } from './dom';
import { ETATS, type Etat } from './couleurs';
import diagnostic from '../../../territoire/donnees/diagnostic.json';
import parcours from '../../../territoire/donnees/parcours.json';

// Fiches des couches « pêche » : parcours no-kill, réserves, tailles, points de vente.

export interface Troncon { id: string; type: string; taille?: number; nom?: string; texte?: string; verifie?: boolean }

const metres = (m: number) => `${m.toLocaleString('fr-FR')} m`;

function fiche(type: string, titre: string, lieu: string, ...suite: (Node | null)[]) {
  return h('article', { class: 'fiche', 'aria-labelledby': 'fiche-titre' },
    h('header', {}, h('p', { class: 'fiche__type' }, type), h('h2', { class: 'fiche__titre', id: 'fiche-titre' }, titre), lieu ? h('p', { class: 'fiche__lieu' }, lieu) : null),
    ...suite);
}

const SOURCE = (verifie = false) => h('p', { class: 'fiche__source' }, `Règles ${parcours.annee}. ${verifie ? 'Tracé vérifié par l’association. Sur place,' : 'Tracé approximatif :'} les panneaux et l’arrêté préfectoral font foi.`);

const secteurDe = (id: string) => diagnostic.secteurs.find((s) => `d-${s.id}` === id);
export const etatDe = (id: string) => (secteurDe(id)?.etat ?? 'conforme') as Etat;

function ficheSecteur(t: Troncon): HTMLElement {
  const s = secteurDe(t.id)!;
  const etat = ETATS[s.etat as Etat];
  const liste = (titre: string, lignes: string[]) => lignes.length
    ? [h('h3', { class: 'fiche__section' }, titre), h('ul', {}, ...lignes.map((l) => h('li', {}, l)))] : [];
  return fiche('Diagnostic officiel', s.nom, s.ou,
    h('p', { class: `etat etat--${s.etat}` }, etat.libelle), h('p', { class: 'fiche__regle' }, etat.sens),
    ...liste('Ce qui pose problème', s.causes), ...liste('Priorités', s.priorites),
    h('p', { class: 'fiche__source' }, `État : plan départemental 2024-2029. Causes et priorités : fiches de secteur de ${diagnostic.plan.anneeFiches}.`));
}

export function ficheTroncon(t: Troncon): HTMLElement {
  if (t.type === 'diagnostic') return ficheSecteur(t);
  if (t.type === 'no-kill' || t.type === 'reserve') {
    const p = [...parcours.noKill, ...parcours.reserves].find((x) => x.id === t.id);
    if (!p) return fiche('Cours d’eau', t.nom ?? t.id, '');
    const noKill = t.type === 'no-kill';
    return fiche(noKill ? 'Parcours no-kill' : 'Réserve de pêche', p.cours, p.commune,
      h('p', { class: 'fiche__regle' }, noKill
        ? 'Toutes techniques, hameçons simples sans ardillon. Tout poisson est remis à l’eau aussitôt.'
        : 'Pêche interdite toute l’année.'),
      h('dl', { class: 'fiche__infos' },
        h('dt', {}, 'Longueur'), h('dd', {}, metres(p.longueur)),
        p.aval ? h('dt', {}, 'Amont') : h('dt', {}, 'Lieu'), h('dd', {}, p.amont),
        p.aval ? h('dt', {}, 'Aval') : null, p.aval ? h('dd', {}, p.aval) : null),
      SOURCE(t.verifie));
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
