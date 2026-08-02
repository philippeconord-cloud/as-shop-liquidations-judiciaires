# AS Shop — Liquidations Judiciaires

## Objectif

Application web permettant de rechercher en temps réel les entreprises de biens
d'équipement en liquidation judiciaire, à destination de l'utilisatrice qui achète
des stocks d'entreprises liquidées pour les revendre. Cahier des charges complet :
`CAHIER DES CHARGES - AS SHOP - LIQUIDATIONS JUDICIAIRES.docx`. Voir aussi
`README.md` pour le déploiement.

## Statut du projet

V1 fonctionnelle développée le 2026-08-02 : authentification, recherche BODACC
(3 derniers mois, filtres source/catégorie de biens/région/secteur), popup de détail
avec carte, page admin (changement d'identifiants, ajout de sources en liste
d'attente). Notifications (fonctionnalité secondaire du cahier des charges) non
implémentées dans cette V1.

## Architecture

- **Frontend statique** : `login.html`, `index.html` (recherche), `admin.html` —
  HTML/CSS/JS vanilla, sans build ni framework (recommandation du cahier des
  charges : 3 pages, une seule utilisatrice, simplicité prime sur scalabilité).
- **Fonctions Netlify** (`netlify/functions/`) : uniquement pour l'authentification
  et l'administration (`login.js`, `change-credentials.js`, `sources.js`), avec
  utilitaires partagés dans `_lib/auth.js` (hash scrypt + jeton HMAC maison) et
  `_lib/store.js` (accès base de données, via `_lib/db.js`).
- **Recherche BODACC** : interrogée **directement depuis le navigateur** dans
  `js/app.js` — API ouverte, CORS autorisé, licence ouverte 2.0, pas de backend
  nécessaire pour cette partie.
- **Stockage** : Netlify Database (Postgres géré, propulsé par Neon), tables
  `credentials` (ligne unique, id=1) et `sources` (sources ajoutées manuellement
  depuis l'admin), créées à la volée par `_lib/db.js` (`CREATE TABLE IF NOT EXISTS`,
  pas d'outil de migration séparé — volume/complexité ne le justifient pas).
  **Netlify Blobs a été essayé en premier** (choix initial, cohérent avec « pas de
  compte tiers ») mais abandonné : `MissingBlobsEnvironmentError` persistant même
  en production sur ce site (`getStore()` ne trouvait jamais de contexte
  `NETLIFY_BLOBS_CONTEXT`), un problème déjà documenté par d'autres utilisateurs
  Netlify sur des sites neufs, sans solution self-service. Netlify Database
  (`@netlify/database`, `getDatabase().pool` — un `pg.Pool` standard en interne)
  a été tentée ensuite, provisionnée depuis l'onglet Database du site — mais son
  injection automatique de `NETLIFY_DB_URL` a échoué exactement de la même façon
  (`MissingDatabaseConnectionError`), sur ce même site. Contournement retenu :
  copier manuellement la chaîne de connexion « Lire et écrire » depuis l'onglet
  Database et la coller comme variable d'environnement `DATABASE_URL` — `_lib/db.js`
  la lit en priorité (repli sur `NETLIFY_DB_URL` si l'injection automatique finit
  par fonctionner). **Deux mécanismes d'auto-configuration Netlify différents ont
  échoué à l'identique sur ce site** : si un nouveau symptôme similaire apparaît,
  soupçonner un problème de provisionnement propre à ce site/compte plutôt que le
  code, et vérifier l'onglet concerné dans le tableau de bord avant de re-déboguer.

## Authentification

Amorçage au premier login via les variables d'environnement
`ADMIN_USERNAME_INITIAL` / `ADMIN_PASSWORD_INITIAL` (voir README) : le compte est
alors créé en base (table `credentials`) et ces variables ne sont plus utilisées
ensuite. Le
jeton de session est un JWT maison signé HMAC-SHA256 (`SESSION_SECRET`, 30 jours de
validité), stocké côté client dans `localStorage` (`js/auth-guard.js`). C'est une
protection suffisante pour un usage personnel mono-utilisatrice : la vraie frontière
de sécurité est côté serveur (les fonctions de mutation vérifient la signature du
jeton), le garde côté page n'est qu'un confort UX — un site statique ne peut de toute
façon pas cacher son contenu à qui connaît l'URL.

## Recherche BODACC

Dataset `annonces-commerciales` (`https://bodacc-datadila.opendatasoft.com`).
Requête : `q="Jugement d'ouverture de liquidation judiciaire" AND dateparution:[...]`,
`refine.familleavis_lib=Procédures collectives`, `refine.region_nom_officiel=<région>`
(omis pour « Toute la France »), pagination 100/page, garde-fou 150 pages (15 000
annonces) avec bouton Arrêter (`AbortController`).

Champs exploités par annonce (voir `js/app.js` → `parseRecord`) : `commercant` /
`listepersonnes.personne` (denomination ou nom+prenom, activite, formeJuridique,
adresseSiegeSocial/adressePP), `jugement` (nature, complementJugement — contient
parfois les coordonnées du liquidateur en texte libre, extraites au mieux par regex
dans `js/modal.js`), `cp`, `ville`, `numerodepartement`, `departement_nom_officiel`,
`region_nom_officiel`, `tribunal`, `url_complete` (lien direct vers l'avis officiel).

### Limite connue : pas de code NAF/secteur ni de nomenclature de biens structurés

BODACC ne fournit qu'un texte libre d'activité. Les filtres « Catégorie de biens »
et « Secteur d'activité » (`js/domains.js`, `GOODS_CATEGORIES` et `SECTORS`)
classent chaque annonce par détection de mots-clés dans ce texte — classification
approximative, assumée et documentée dans le pied de page de l'app.

### Recherche vs affinage

Un seul bandeau de filtres sert aux deux usages du cahier des charges : au clic sur
« Rechercher », si la région n'a pas changé et que des résultats existent déjà,
seuls les filtres catégorie/secteur sont réappliqués côté client (pas de nouvel
appel BODACC) — c'est l'« affinage ». Si la région change (ou qu'aucune recherche
n'a encore eu lieu), une nouvelle recherche BODACC est lancée.

## Popup de détail (`js/modal.js`)

Carte via Leaflet + tuiles OpenStreetMap, géocodée à l'ouverture via l'API Adresse
(`https://data.geopf.fr/geocodage/search/`, gratuite, sans clé, CORS ouvert — a
remplacé `api-adresse.data.gouv.fr`, en cours de décommission). Photos, documents et
contact structuré du liquidateur ne sont **pas** disponibles via BODACC : la popup
l'indique explicitement plutôt que d'afficher un faux placeholder silencieux, et
propose un lien vers l'avis officiel + un lien de recherche Interencheres.

## Sources de données

- **BODACC** : seule source active en V1 (API officielle, gratuite, légale).
- **Autres sources** (Interencheres, Agorastore...) : pas d'API publique légale
  connue à ce jour ; nécessiteraient du scraping, fragile et potentiellement
  contraire aux CGU des sites concernés. La page Admin permet de les référencer
  (`netlify/functions/sources.js`, table `sources`) mais elles restent
  inactives tant qu'aucune intégration technique n'est faite — à étudier au cas par
  cas, en vérifiant systématiquement l'existence d'une API légale avant tout
  scraping (contrainte explicite du cahier des charges).

## Points à clarifier / suite possible

- **Notifications** (fonctionnalité secondaire) : règles simples sur les filtres
  sauvegardés par l'utilisatrice, sans analyse IA (pour rester sans coût de
  traitement, comme spécifié). Nécessitera une tâche planifiée (ex. Netlify
  Scheduled Functions) pour re-interroger BODACC périodiquement et comparer aux
  critères enregistrés, plus un mécanisme d'envoi (email ?) — à cadrer avec
  l'utilisatrice avant implémentation.
- Faut-il un vrai code NAF/APE par entreprise (API Recherche d'Entreprises de
  l'État) plutôt que la classification par mots-clés ? Plus fiable mais nécessite
  un appel réseau supplémentaire par entreprise.
- Ancien prototype local (pré-cahier des charges, recherche 30 jours sans auth) :
  logique de pagination BODACC reprise et étendue dans `js/app.js` ; l'ancienne
  version n'est plus utilisée mais son historique reste dans le dépôt.

## Conventions de travail

- Mettre à jour ce fichier au fur et à mesure que les décisions techniques sont
  prises.
- Ne pas ajouter de scraping d'une nouvelle source sans avoir vérifié au préalable
  l'absence d'API légale équivalente (contrainte explicite du cahier des charges).
