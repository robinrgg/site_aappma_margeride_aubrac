# Créer le site d'une autre AAPPMA

1. Copier ce dépôt dans un nouveau dépôt.
2. Dans `territoire/` : remplacer `reglages.json` (nom, couleurs, e-mails, espèces présentes, modules, fédération), le logo, les photos, les actualités, les projets et tous les fichiers de `donnees/`.
3. Déposer le contour dans `territoire/carte/territoire.geojson` (un ou plusieurs polygones, en longitude et latitude).
4. Écrire les limites officielles dans `territoire/carte/troncons.json`, puis lancer `npm run data:troncons` et `npm run data`.
5. Mettre à jour `territoire/donnees/debits-reference.csv` avec les stations du secteur (module, Q25, QMNA5).
6. Vérifier ces textes, encore propres à Margeride-Aubrac :
   - `src/pages/association.astro`, `src/pages/milieux/comprendre-la-riviere.astro`
   - la ligne « Chez nous » des fiches dans `src/content/especes/`
   - la règle de marche dans l'eau dans `src/scripts/carte/fiches-peche.ts`
   - les descriptions des photos dans les pages, et `src/data/credits.json`
   - les redirections de `public/.htaccess`, le dépôt et l'adresse dans `public/admin/config.yml`
7. Garder `"brouillon": true` jusqu'à la validation par l'association.

Quand une deuxième AAPPMA sera lancée, le dossier `src/` gagnera à devenir un module partagé, pour corriger tous les sites en une fois.
