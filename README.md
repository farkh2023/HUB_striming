# HUB_striming - Plateforme de Streaming TV

Ce dépôt contient le projet **HUB_striming** initié pour l'industrialisation et la mise en production d'une plateforme de diffusion de chaînes TV en direct et de VOD.

L'Étape 1.1 implémente le **socle technique local minimal, propre et testable**, sans DRM, sans paiement, sans cloud et sans back-office d'administration complexe.

---

## 🏗️ Architecture du Projet

Le dépôt est structuré sous forme de **Monorepo** TypeScript :

```text
HUB_striming/
├── apps/
│   ├── api/                 # API Backend (Node.js + Express + TypeScript)
│   └── web-player/          # Client Web (React + Vite + TypeScript)
├── packages/
│   └── db/                  # Schéma de base de données, client Prisma & seed
├── infra/
│   ├── mediamtx/            # Serveur média local
│   └── ffmpeg/              # Simulateur de flux TV direct
└── docker-compose.yml       # Orchestration locale complète
```

---

## 🛠️ Prérequis

Avant de lancer le projet, assurez-vous d'avoir installé sur votre machine :
*   **Node.js** (v18 ou supérieur de préférence)
*   **Docker** & **Docker Compose**
*   **npm** (fourni avec Node.js)

---

## 🚀 Lancement Rapide (Tout sous Docker)

Pour démarrer l'ensemble des services (Base de données, Cache, Serveur Média, FFmpeg, API et Web Player) en une seule commande :

```powershell
docker compose up --build
```

---

## 💻 Lancement en Mode Développement (Recommandé)

Pour une expérience de développement optimale avec rechargement à chaud (*Hot Module Replacement*) sur le client et le serveur :

### 1. Démarrer l'infrastructure de base (Base, Cache, Média, FFmpeg)
```powershell
# Démarre Postgres, Redis, MediaMTX et FFmpeg en arrière-plan
docker compose up postgres redis mediamtx ffmpeg -d
```

### 2. Configurer et initialiser la Base de Données
Copiez le fichier de configuration d'environnement :
```powershell
cp .env.example .env
```
Installez les dépendances du monorepo :
```powershell
npm install
```
Générez le client Prisma et appliquez les migrations sur votre base de données locale Postgres :
```powershell
npm run db:migrate
```
Alimentez la base de données avec les données de test (Chaîne pilote, EPG de test) :
```powershell
npm run db:seed
```

### 3. Démarrer l'API et le Player Web en local
```powershell
npm run dev
```

---

## 🔗 Liens Utiles en local

Une fois démarré, vous pouvez accéder aux services suivants :

*   **Web Player (Interface Client)** : [http://localhost:5173](http://localhost:5173)
*   **API Express (Vérification Santé)** : [http://localhost:3000/health](http://localhost:3000/health)
*   **Flux direct brut HLS (Serveur Média)** : [http://localhost:8888/live/demo-live-1/index.m3u8](http://localhost:8888/live/demo-live-1/index.m3u8)

---

## ⚙️ Commandes de Validation

*   **Typecheck (TypeScript)** : `npm run typecheck`
*   **Build de production** : `npm run build`
