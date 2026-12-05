# Blossom

Application mobile de listes de lecture partagées entre amies : on range ses livres, on les note, on écrit des critiques et on se recommande des lectures.

Blossom est une **PWA (Progressive Web App)** conçue d'abord pour le téléphone : elle s'installe sur l'écran d'accueil et s'utilise comme une application, sur iPhone comme sur Android, sans passer par les stores.

<p align="center">
  <img src="docs/blossom-apercu.png" alt="Aperçu de Blossom : bibliothèque, fil d’activité et profil" width="900">
</p>

## Fonctionnalités

- **Bibliothèque** : étagères À lire / En cours / Lu / Abandonné, collections par tags, tri, progression en pages ou en %, série de jours de lecture, journal de lecture.
- **Recherche** par titre ou auteur, scan du code-barres, parcours par genre : tendances, populaires, mieux notés, nouveautés.
- **Fiche livre** : note en demi-étoiles, critique (spoilers masqués), citations, avis et réactions des amies, livres de la même série, du même auteur et similaires.
- **Social** : fil d'activité, posts et sondages, recommandations, demandes « envie de… », lectures communes, prêts.
- **Pour toi** : suggestions selon ses lectures, celles de ses amies et l'envie du moment.
- **Profil** : étagère illustrée à décorer, objectif de l'année, bilan annuel, genres et livres préférés.
- **Import** depuis Goodreads ou Babelio, mode clair et sombre, tutoriel au premier lancement.

## Une application mobile, sous forme de PWA

Blossom n'est pas une application native (Swift / Kotlin) publiée sur l'App Store ou Google Play. C'est une application web qui se comporte comme une application mobile :

- **Installable** : depuis le navigateur du téléphone (*Ajouter à l'écran d'accueil*), avec son icône, son nom et son écran de démarrage.
- **Plein écran** : elle s'ouvre sans barre d'adresse, comme une application.
- **Pensée pour le tactile** : barre de navigation en bas, panneaux qui montent du bas de l'écran, glisser-déposer pour décorer l'étagère, scan du code-barres avec l'appareil photo.
- **Rapide au lancement** : un service worker met l'application en cache.
- **Adaptée aux grands écrans** : le même code s'affiche aussi sur ordinateur, avec une mise en page sur deux colonnes.

**Pourquoi une PWA ?** Un seul code pour iPhone, Android et ordinateur. Pas de compte développeur payant ni de validation par les stores. Une mise à jour arrive chez tout le monde dès qu'elle est déployée. L'application reste gratuite à héberger (Firebase, offre gratuite).

**Les limites** : l'accès au téléphone est plus restreint que pour une application native. Par exemple, il n'y a pas de notifications push sans serveur, et sur iPhone elles exigent que l'application soit installée.

## Stack

- **Front** : React 19, TypeScript, Vite, React Router, TanStack Query
- **Backend** : Firebase (Authentication Google, Firestore, Hosting). Il n'y a pas de serveur : les règles `firestore.rules` décident qui peut lire et écrire quoi.
- **Données livres** : Google Books, Open Library, Hardcover
- **CI** : un job GitLab planifié chaque nuit (`nightly/`)

## Lancer en local

Prérequis : Node 22 (`nvm use`), un projet Firebase avec Authentication (fournisseur Google) et Firestore.

```bash
npm install
cp .env.example .env.local   # puis remplir la config Firebase
npm run dev
```

L'accès est réservé à une liste d'adresses : dans Firestore, chaque amie est un document de la collection `allowedEmails` dont l'identifiant est son adresse Gmail, en minuscules.

## Déployer

```bash
npm run build && firebase deploy --only firestore:rules,hosting
```

## Calcul de nuit

Le script `nightly/` tourne chaque nuit dans un pipeline GitLab planifié. Il prépare dans Firestore les statistiques du groupe, ainsi que les tendances et les listes par genre tirées de Hardcover. Chaque étape est indépendante : si une source ne répond pas, l'app garde les résultats de la veille.

Variables GitLab (Settings → CI/CD → Variables) :

| Variable | Contenu |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | clé de compte de service Firebase (type *Fichier*, protégée). Elle ne doit jamais être dans le dépôt. |
| `HARDCOVER_TOKEN` | jeton de l'API Hardcover (masqué, protégé), à renouveler chaque 1er janvier |

Pour le lancer à la main : `cd nightly && npm ci && FIREBASE_SERVICE_ACCOUNT=cle.json HARDCOVER_TOKEN=… npm start`

## Structure

```
src/
  pages/        un fichier par écran
  components/   composants réutilisables (book/ : sections de la fiche livre)
  books/        sources de livres, recherche, genres
  shelves/      bibliothèque : entrées, progression, sessions de lecture
  shelf/        étagère illustrée et décorations
  social/       posts, recommandations, citations, lectures communes…
  suggestions/  « Pour toi »
  import/       import Goodreads / Babelio
nightly/        calcul de nuit (Node, firebase-admin)
firestore.rules règles de sécurité
public/         manifest, service worker et icônes de la PWA
```
