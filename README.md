# Site de l'AAPPMA Margeride-Aubrac

Site statique, sans base de données, construit avec [Astro](https://astro.build) et hébergé chez PlanetHoster.
Le même code peut servir à une autre AAPPMA : tout ce qui est propre au territoire est dans `territoire/`.

| Je veux… | Voir |
|---|---|
| Savoir ce qu'il reste à fournir | [docs/a-fournir.md](docs/a-fournir.md) |
| Publier une actualité, changer un tarif ou une date | [docs/modifier-le-site.md](docs/modifier-le-site.md) |
| Mettre le site en ligne | [docs/mise-en-ligne.md](docs/mise-en-ligne.md) |
| Créer le site d'une autre AAPPMA | [docs/nouvelle-aappma.md](docs/nouvelle-aappma.md) |

## Travailler en local

```sh
npm install
npm run dev      # http://localhost:4321
npm run check    # vérifier le code
npm test         # tests (tracés de la carte, formulaires)
npm run build    # site final dans dist/
```

## Organisation

```
territoire/            Tout ce qui est propre à l'association
  reglages.json        Nom, couleurs, e-mails, modules, mode brouillon
  logo.svg (ou .png)   Logo, affiché dès qu'il est présent
  photos/              Photos du site
  actualites/ projets/ Un dossier par article ou par action
  donnees/             Tarifs, points de vente, règles, parcours, agenda…
  carte/               Contour du territoire et limites des tronçons
src/                   Socle commun : pages, composants, carte, fiches espèces
public/                Fichiers copiés tels quels : .htaccess, documents, éditeur, envoi des formulaires
scripts/               Préparation des photos et des données de la carte, contrôles
```

## Carte interactive

Reprise de la carte du site Anastomose : fonds IGN, débits et inventaires Hub'Eau, fiches et graphiques.
S'y ajoutent les parcours sans tuer, les réserves, les tailles légales et les points de vente.

- `territoire/carte/troncons.json` donne les limites officielles de chaque tronçon ; `npm run data:troncons` les trace sur les cours d'eau de la BD TOPO.
- `npm run data` met à jour les stations du territoire. GitHub le fait chaque lundi avant de reconstruire le site.

## Sécurité et données personnelles

- Aucune ressource extérieure, sauf les fonds IGN et Hub'Eau (carte, débits). La politique de sécurité (CSP) est dans `astro.config.mjs` ; les exceptions sont déclarées dans les composants `Carte` et `Debits`.
- L'éditeur `/admin/` charge des modules depuis unpkg.com. Il n'est utilisé que par les personnes qui modifient le site.
- Les formulaires partent par e-mail (`public/api/envoi.php`), sans enregistrement. Les réglages restent hors du dépôt.
- Aucun mot de passe ni donnée privée de membre dans ce dépôt.
