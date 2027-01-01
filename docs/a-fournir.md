# Ce qu'il reste à fournir ou à valider

Sur le site, ces points apparaissent en jaune tant que `"brouillon": true` dans `territoire/reglages.json`.

## À fournir

| N° | Quoi | Où ça va |
|---|---|---|
| 1 | Logo en version vectorielle (SVG, AI ou PDF), si elle existe : l'image reçue fait 640 pixels, assez pour le site mais pas pour imprimer | `territoire/logo.svg` |
| 2 | Photos horizontales, larges d'au moins 2 000 pixels, avec l'accord des auteurs et des personnes : rivières du territoire, pêcheurs, chantiers. À remplacer en premier, car prises hors du territoire : `riviere-gorges`, `riviere-foret`, `passe-a-poissons`, `foret-automne`, `tourbiere` | `territoire/photos/` |
| 3 | Adresses e-mail, et qui reçoit les messages de contact et les signalements de pollution | `reglages.json`, puis réglages du serveur |
| 4 | Emplacement de cinq réserves non dessinées : las Chantagnes amont (300 m, pont du chemin communal, sans doute entre le chemin à 1,2 km en amont de Grandvals et le chemin du Carroc), la Cabre (700 m), les Salhiens (1 000 m), le Piourrat (800 m, nom inconnu de l'IGN) et le béal de la Mézère (250 m). À demander à la fédération | `territoire/carte/troncons.json` |
| 5 | Dates 2027 : assemblée générale, chantiers | `donnees/agenda.json` |
| 6 | Rôle des autres membres du conseil, et accord de chacun pour figurer sur le site | `donnees/equipe.json` |
| 7 | Liste des partenaires | `donnees/partenaires.json` |
| 8 | Position GPS des tables de pique-nique | `donnees/lieux.json` |
| 9 | Données de température et d'inventaires | carte |
| 10 | Projets en cours ou prévus, même modestes : lieu, objectif, date, partenaires, photos | `territoire/projets/` |
| 11 | Plan de gestion piscicole : calendrier, accord du bureau, document s'il existe | page Plan de gestion |
| 12 | Mode de gestion suivi par l'association, secteur par secteur, s'il diffère de celui du plan départemental | `donnees/diagnostic.json` |
| 12 bis | Texte de la page « Comprendre la rivière », vide pour l'instant | éditeur, **Pages à compléter** |

## À valider

| N° | Quoi |
|---|---|
| 13 | Les 7 parcours no-kill et 20 réserves, repris de l'arrêté 2026 |
| 14 | Limites du no-kill de Nasbinals : l'arrêté ne les donne pas, le tracé va de l'entrée du village au pont de la rue du Commerce. Les 6 autres no-kill et 15 réserves ont été validés un par un en décembre 2026 |
| 15 | Points de vente : les 9 figurent dans la brochure officielle « Passion Pêche 2026 » et sont en activité au registre des entreprises (vérifié le 1er janvier 2027). À revoir avec la brochure 2027 |
| 16 | Durées de conservation des données et textes légaux |

## En janvier 2027

- Tarifs 2027 : `donnees/tarifs.json`.
- Arrêté 2027 : `donnees/reglementation.json`, `donnees/parcours.json`, PDF dans `public/documents/`, bandeau dans `donnees/alerte.json`.
