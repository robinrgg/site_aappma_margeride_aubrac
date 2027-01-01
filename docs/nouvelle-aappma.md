# Créer le site d'une autre AAPPMA

1. Copier ce dépôt dans un nouveau dépôt.
2. Dans `territoire/` : remplacer `reglages.json` (nom, couleurs, e-mails, espèces présentes, modules, fédération), le logo, les photos, les actualités, les projets et tous les fichiers de `donnees/`, dont `photos-accueil.json` (diaporama, galerie) et `entetes.json` (photo de chaque page). Le site a un fond sombre : choisir un `accent` et une couleur `eau` clairs, bien lisibles dessus.
3. Déposer le contour dans `territoire/carte/territoire.geojson` (un ou plusieurs polygones, en longitude et latitude).
4. Écrire les limites officielles dans `territoire/carte/troncons.json`, puis lancer `npm run data:troncons`, `npm run data:fond` (rivières, bourgs et noms du fond de carte) et `npm run data`.
5. Remplir `territoire/donnees/diagnostic.json` avec le plan départemental (PDPG) : secteurs, états, modes de gestion, températures. Chaque secteur `x` a son tracé `d-x` dans `troncons.json`.
6. Mettre à jour `territoire/donnees/debits-reference.csv` avec les stations du secteur (module, Q25, QMNA5).
7. Vérifier ces textes, encore propres à Margeride-Aubrac :
   - `src/pages/association.astro`, `territoire/pages/` (textes des pages à compléter)
   - le recensement des frayères : `frayeresUrl` dans `reglages.json`, `photos/application-frayeres.png` (capture du téléphone) et `territoire/qr-frayeres.svg` (QR code, facultatif), ou `"frayeres": false`
   - les textes de `src/pages/gestion-des-milieux/` (PKD, plan de gestion)
   - la ligne « Chez nous » des fiches dans `src/content/especes/`
   - `territoire/carte/noms.json` : les noms de rivières et de stations à corriger dans les données de l'IGN et de Hub'Eau (vider `cours` et `stations` si tout convient)
   - la règle de marche dans l'eau dans `src/scripts/carte/fiches-peche.ts`
   - les descriptions des photos dans les pages, et `src/data/credits.json`
   - les redirections de `public/.htaccess`, le dépôt et l'adresse dans `public/admin/config.yml`
8. Garder `"brouillon": true` jusqu'à la validation par l'association.

Quand une deuxième AAPPMA sera lancée, le dossier `src/` gagnera à devenir un module partagé, pour corriger tous les sites en une fois.
