# Blossom

Application web de listes de lecture partagées entre amies : on range ses livres, on les note, on écrit des critiques et on se recommande des lectures. Elle est pensée pour le téléphone et s'installe sur l'écran d'accueil (PWA).

<p align="center">
  <img src="docs/blossom-bibliotheque.png" alt="Blossom : la page Ma bibliothèque" width="800">
</p>

## Fonctionnalités

- **Bibliothèque** : étagères À lire / En cours / Lu / Abandonné, collections par tags, tri, progression en pages ou en %, série de jours de lecture, journal de lecture.
- **Recherche** par titre ou auteur, scan du code-barres, parcours par genre : tendances, populaires, mieux notés, nouveautés.
- **Fiche livre** : note en demi-étoiles, critique (spoilers masqués), citations, avis et réactions des amies, livres de la même série, du même auteur et similaires.
- **Social** : fil d'activité, posts et sondages, recommandations, demandes « envie de… », lectures communes, prêts.
- **Pour toi** : suggestions selon ses lectures, celles de ses amies et l'envie du moment.
- **Profil** : étagère illustrée à décorer, objectif de l'année, bilan annuel, genres et livres préférés.
- **Import** depuis Goodreads ou Babelio, mode clair et sombre, tutoriel au premier lancement.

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
