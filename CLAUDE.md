# Consignes pour Claude

- Site statique Astro, entièrement en français. Lire README.md avant de modifier.
- Tout ce qui est propre à l'association va dans `territoire/`, lu uniquement par `src/lib/territoire.ts` (et par la carte).
- Liens internes : toujours via `url()` de `src/lib/url.ts`.
- Règles de pêche : seul l'arrêté préfectoral fait foi. Ne jamais compléter une règle de mémoire.
- Information manquante : composant `AFournir` et ligne dans `docs/a-fournir.md`. Ne rien inventer.
- Pas de nom, numéro ou adresse personnels de membres ou de propriétaires.
- Photos réelles uniquement, avec l'auteur dans `src/data/credits.json`. Pas d'illustration générée.
- Les deux missions, « Pêcher » et « Gestion des milieux », restent à égalité dans le menu et sur l'accueil.
- Diagnostic des secteurs : uniquement le plan départemental. Ne pas nommer d'entreprise ni de commune comme cause d'une pollution. Ne jamais localiser les espèces protégées.
- Apparence « Sous la surface » : fond sombre, grandes photos, Instrument Serif et Instrument Sans. Couleurs dans `reglages.json`, photos d'accueil et d'en-tête dans `territoire/donnees/`. Pas de style en ligne (`style=`) : la politique de sécurité le bloque.
- Mouvement : toujours désactivé si le visiteur a réduit les animations.
- Vocabulaire : « parcours no-kill », jamais « sans tuer ».
- Frayères : présenter le recensement et renvoyer vers l'outil d'Anastomose. Ne jamais afficher leur position sur ce site.
- Anastomose : mention discrète, le site reste celui de l'association.
- Avant de pousser : `npm run check`, `npm test`, `npm run check:images`, `npm run build`, `npm run check:liens`.
