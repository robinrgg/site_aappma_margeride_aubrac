# Mise en ligne

## Aperçu sur GitHub Pages

Avant PlanetHoster, chaque modification de `main` met à jour un aperçu à l'adresse <https://robinrgg.github.io/site_aappma_margeride_aubrac/>.

Réglage à faire une fois : **Settings**, **Pages**, **Source : GitHub Actions** (et non « Deploy from a branch », qui affiche le code au lieu du site).

Les formulaires et les redirections de l'ancien site n'y fonctionnent pas : ils demandent PlanetHoster. L'aperçu n'est plus mis à jour quand `DEPLOIEMENT_ACTIF` vaut `true`. Pensez alors à le retirer dans **Settings**, **Pages**.

# Chez PlanetHoster

Faites d'abord l'essai sur un sous-domaine, par exemple `test.aappma-margeride-aubrac.org`.

## 1. Avant de toucher à l'ancien site

- [ ] Sauvegarder les fichiers et la base de données du Joomla.
- [ ] Noter les adresses e-mail du domaine : elles ne sont pas concernées par le changement de site.

## 2. Formulaires

- [ ] Créer l'adresse d'envoi chez PlanetHoster (par exemple `site@aappma-margeride-aubrac.org`).
- [ ] Copier `deploy/envoi-config.exemple.php` sous le nom `envoi-config.php` dans le dossier qui **contient** le dossier public, et le compléter.
- [ ] Mettre `"formulairesActifs": true` dans `territoire/reglages.json`.
- [ ] Envoyer un message d'essai depuis chacun des trois formulaires.

## 3. Envoi automatique

Dans GitHub, **Settings**, **Secrets and variables**, **Actions** :

| Type | Nom | Valeur |
|---|---|---|
| Secret | `DEPLOY_HOTE` | serveur SSH indiqué par PlanetHoster |
| Secret | `DEPLOY_UTILISATEUR` | utilisateur SSH |
| Secret | `DEPLOY_CLE` | clé SSH privée créée pour cet usage |
| Secret | `DEPLOY_EMPREINTE` | ligne `known_hosts` du serveur (`ssh-keyscan -p PORT SERVEUR`) |
| Secret | `DEPLOY_DOSSIER` | chemin complet du dossier public |
| Variable | `DEPLOY_PORT` | port SSH |
| Variable | `SITE_URL` | adresse du site, ou du sous-domaine de test |
| Variable | `DEPLOIEMENT_ACTIF` | `true` |

**Attention :** l'envoi supprime du dossier public tout fichier absent du nouveau site. Utilisez un dossier vide pour l'essai, jamais celui du Joomla sans sauvegarde.

Sans envoi automatique, on peut aussi télécharger le site construit dans l'onglet **Actions** (fichier « site ») et le déposer par FTP.

## 4. Ouverture

- [ ] Traiter [les points à fournir](a-fournir.md).
- [ ] Mettre `"brouillon": false` : les repères jaunes disparaissent et les moteurs de recherche sont autorisés.
- [ ] Faire pointer le domaine vers le nouveau dossier, vérifier le HTTPS, puis activer la ligne HSTS de `public/.htaccess`.
- [ ] Ouvrir quelques anciennes adresses : elles doivent mener aux nouvelles pages.
- [ ] Changer les mots de passe du Joomla, puis le retirer du serveur.
