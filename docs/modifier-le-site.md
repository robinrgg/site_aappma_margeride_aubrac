# Modifier le site

## Avec l'interface d'édition

1. Ouvrez `https://www.aappma-margeride-aubrac.org/admin/`.
2. Choisissez la connexion par jeton GitHub (« token »). Pour créer le jeton : GitHub, **Settings**, **Developer settings**, **Fine-grained tokens**. Limitez-le à ce dépôt, avec le droit **Contents : Read and write**. Gardez-le comme un mot de passe.
3. Modifiez, puis enregistrez. Le site est vérifié et mis à jour en quelques minutes.

Vous pouvez y changer les actualités, les actions, le bandeau, les photos de l'accueil, le bureau, l'agenda, les tarifs, les points de vente et les partenaires.
Si un collègue vous aide un jour, il lui faudra un compte GitHub invité sur le dépôt.

Si le site ne change pas, ouvrez l'onglet **Actions** du dépôt : une croix rouge indique ce qui bloque, souvent une description de photo oubliée.

## La page « Comprendre la rivière »

Elle affiche « Cette page est en préparation » tant qu'elle est vide. Son texte s'écrit dans **Pages à compléter**.

## Une alerte urgente

Dans **Infos pratiques**, **Bandeau en haut du site** : cochez « Afficher le bandeau », écrivez le texte, choisissez « Important », enregistrez. Décochez-le ensuite : sans alerte, le site n'affiche aucun bandeau.

## Photos

L'interface allège les photos et retire leur position GPS. En dehors d'elle, passez toujours par :

```sh
npm run photos -- ma-photo.jpg territoire/photos/nom-clair.jpg
```

Le diaporama et la galerie de l'accueil se changent dans **Infos pratiques**, **Photos de l'accueil**. Choisissez des photos horizontales, larges d'au moins 2 000 pixels, et indiquez la partie à garder visible : sur un téléphone, les bords sont coupés.

La photo en tête de chaque page se choisit dans `territoire/donnees/entetes.json`. La photo `accueil.jpg` sert aussi au partage sur les réseaux : gardez ce nom si vous la remplacez.

Pour chaque nouvelle photo, ajoutez l'auteur dans `src/data/credits.json` et retirez la ligne de l'ancienne photo.

## Règles et parcours

`territoire/donnees/reglementation.json` et `parcours.json` se modifient une fois par an, à la sortie de l'arrêté. Les limites des tracés sont dans `territoire/carte/troncons.json` : lancez ensuite `npm run data:troncons`.

Le PDF de l'arrêté va dans `public/documents/`, et son nom dans `reglementation.json`. Préparez-le pour le web avec `qpdf --linearize original.pdf arrete.pdf` : la première page s'affiche alors sans attendre la fin du téléchargement. Ne le recompressez pas en noir et blanc : les chiffres des annexes deviennent trompeurs.
