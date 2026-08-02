# AS Shop — Liquidations Judiciaires

Application web de recherche en temps réel des entreprises en liquidation judiciaire
(source BODACC), à destination d'une utilisatrice qui achète des stocks d'entreprises
liquidées pour les revendre. Voir le cahier des charges complet :
`CAHIER DES CHARGES - AS SHOP - LIQUIDATIONS JUDICIAIRES.docx`.

## Stack

- **Frontend** : HTML/CSS/JS vanilla, aucun build, aucune dépendance de framework
  (recommandation du cahier des charges — 3 pages, une seule utilisatrice).
- **Backend** : fonctions serverless Netlify (`netlify/functions/`), utilisées
  uniquement pour l'authentification et l'administration (identifiant/mot de passe,
  liste des sources). La recherche BODACC est interrogée **directement depuis le
  navigateur** (API ouverte, CORS autorisé, licence ouverte 2.0) — pas de backend
  nécessaire pour cette partie.
- **Stockage** : [Netlify Database](https://docs.netlify.com/build/data-and-storage/netlify-database/)
  (Postgres géré, propulsé par Neon) — incluse avec l'hébergement Netlify, pas de
  compte supplémentaire à créer. À provisionner une fois depuis l'onglet
  **Database** du site (voir ci-dessous) ; la chaîne de connexion (`NETLIFY_DB_URL`)
  est alors injectée automatiquement dans les fonctions, sans variable à saisir
  manuellement. (Netlify Blobs a été essayé en premier, comme prévu à l'origine,
  mais son provisionnement automatique n'a pas fonctionné sur ce site — erreur
  `MissingBlobsEnvironmentError` persistante y compris en production, un problème
  déjà signalé par d'autres utilisateurs sur des sites neufs.)
- **Carte** : [Leaflet](https://leafletjs.com/) + fonds de carte OpenStreetMap
  (gratuit, sans clé), géocodage via l'API Adresse (Base Adresse Nationale, gratuite
  et sans clé).

## Déploiement sur Netlify

1. Poussez ce dossier dans un dépôt Git (GitHub, GitLab...).
2. Sur [netlify.com](https://app.netlify.com), « Add new site » → « Import an
   existing project » → connectez le dépôt. Netlify détecte `netlify.toml`
   automatiquement (pas de commande de build nécessaire, `publish = "."`).
3. Dans **Site configuration → Environment variables**, ajoutez :
   - `SESSION_SECRET` — une chaîne aléatoire longue et secrète (sert à signer les
     jetons de connexion). Générez-en une par exemple avec :
     ```bash
     openssl rand -hex 32
     ```
   - `ADMIN_USERNAME_INITIAL` — l'identifiant de connexion initial souhaité.
   - `ADMIN_PASSWORD_INITIAL` — le code confidentiel initial souhaité.

   Ces deux dernières variables ne servent qu'**une seule fois**, à la toute
   première connexion (elles créent le compte en base). Vous pouvez ensuite les
   supprimer, ou les laisser : elles ne sont plus utilisées une fois le compte
   créé. Le mot de passe est changeable ensuite depuis la page **Admin**.
4. Déployez une première fois.
5. Allez dans l'onglet **Database** du site et cliquez sur **"Create a database
   manually"** pour provisionner la base Postgres. Aucune variable d'environnement
   à saisir : `NETLIFY_DB_URL` est injectée automatiquement aux fonctions.
6. Redéployez (**Deploys → Trigger deploy → Clear cache and deploy site**) pour que
   les fonctions repartent avec la base fraîchement provisionnée. L'application est
   ensuite disponible à l'URL fournie par Netlify (ou un nom de domaine personnalisé
   configurable dans les paramètres du site).

## Développement local

```bash
npm install
npm run dev
```

`netlify dev` lance le site statique et les fonctions ensemble sur `http://localhost:8888`.
Créez un fichier `.env` local (non versionné, voir `.gitignore`) avec les mêmes
variables que ci-dessus :

```
SESSION_SECRET=une-valeur-aleatoire-longue
ADMIN_USERNAME_INITIAL=admin
ADMIN_PASSWORD_INITIAL=changez-moi
```

La recherche BODACC et l'affichage fonctionnent ainsi immédiatement en local. En
revanche, `NETLIFY_DB_URL` n'est injectée que pour un site lié à un vrai projet
Netlify : pour tester la connexion/l'admin en local, liez d'abord le dossier avec
`netlify link` (après `netlify login`) — sinon ces deux écrans afficheront une
erreur de connexion à la base, sans impact sur le reste de l'application.

## Gestion après mise en service

Conformément au cahier des charges, l'utilisatrice gère elle-même l'application
après développement : pas de serveur personnel à administrer, l'hébergement Netlify
est gratuit pour ce volume d'usage, et les mises à jour se font en poussant de
nouveaux commits sur le dépôt Git (déploiement automatique).

## Limites connues (V1)

- **Une seule source active : BODACC.** Les autres sources (Interencheres,
  Agorastore...) n'ont pas d'API publique légale connue à ce jour ; les ajouter
  nécessiterait du scraping, à étudier au cas par cas (voir annexe du cahier des
  charges). La page Admin permet de les référencer, mais elles restent inactives.
- **Pas de photos, documents ou contact structuré du liquidateur** : BODACC ne
  fournit pas ces informations. Le contact du liquidateur est extrait au mieux du
  texte libre de l'annonce quand il y figure ; sinon, un lien vers l'avis officiel
  et un lien de recherche Interencheres sont proposés en remplacement.
- **Catégorie de biens et secteur d'activité approximatifs** : déduits par
  mots-clés du texte d'activité libre BODACC (pas de code NAF/APE structuré).
- **Notifications** (fonctionnalité secondaire du cahier des charges) : pas encore
  implémentées dans cette V1, à ajouter dans une itération suivante (règles
  simples sur les filtres sauvegardés, sans IA).
