# Ce qu'il reste à fournir ou à valider

Sur le site, ces points apparaissent en jaune tant que `"brouillon": true` dans `territoire/reglages.json`.

## À fournir

| N° | Quoi | Où ça va |
|---|---|---|
| 1 | Logo d'origine (SVG, AI, PDF ou grand PNG) | `territoire/logo.svg` ou `.png` |
| 2 | Photos en grand format, pour remplacer aussi `riviere-gorges.jpg` et `passe-a-poissons.jpg`, prises hors du territoire : rivières, chantiers, ateliers, avec l'accord des auteurs et des personnes | `territoire/photos/` |
| 3 | Adresses e-mail, et qui reçoit contact, pollutions et inscriptions | `reglages.json`, puis réglages du serveur |
| 4 | Tracés exacts des parcours et réserves (GeoJSON, GPX ou points) | `territoire/carte/` |
| 5 | Dates 2027 : ateliers jeunes, montage de mouches (et lieu), assemblée générale, chantiers | `donnees/agenda.json` |
| 6 | Composition du nouveau bureau, avec l'accord de chacun | page L'association |
| 7 | Siège, numéro RNA ou SIRET, responsable de publication, coordonnées de PlanetHoster | Mentions légales |
| 8 | Liste des partenaires | `donnees/partenaires.json` |
| 9 | Position GPS des tables de pique-nique | `donnees/lieux.json` |
| 10 | Données de température et d'inventaires | carte |
| 11 | Autres actions à présenter | `territoire/projets/` |

## À valider

| N° | Quoi |
|---|---|
| 12 | Les 7 parcours sans tuer et 20 réserves, repris de l'arrêté 2026 |
| 13 | Les positions calculées sur la carte. Les moins sûres : Lile, Fournels, Nasbinals, Le Malzieu, réserve de Serverette |
| 14 | Points de vente : L'Occitan, Astro Marché, Aubrac Rando et l'épicerie de Serverette vendent-ils toujours la carte ? |
| 15 | Durées de conservation des données et textes légaux |

## En janvier 2027

- Tarifs 2027 : `donnees/tarifs.json`.
- Arrêté 2027 : `donnees/reglementation.json`, `donnees/parcours.json`, PDF dans `public/documents/`, bandeau dans `donnees/alerte.json`.
