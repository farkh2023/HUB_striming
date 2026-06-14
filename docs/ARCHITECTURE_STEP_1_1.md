# Architecture Technique - Étape 1.1

Ce document détaille l'organisation de la chaîne de diffusion locale et applicative mise en place lors de l'Étape 1.1.

## Schéma de flux de données

```text
 ┌─────────────────┐             ┌─────────────────┐             ┌─────────────────┐
 │   Simulateur    │   RTMP      │  Serveur Média  │   HLS         │   Web Player    │
 │     FFmpeg      ├────────────▶│    MediaMTX     ├────────────▶│      React      │
 │ (Mire de test)  │ (Port 1935) │ (Transmuxing)   │ (Port 8888) │ (Port 5173/HLS) │
 └─────────────────┘             └─────────────────┘             └────────┬────────┘
                                                                          │ Requêtes
                                                                          │ API
                                                                          ▼
                                                                 ┌─────────────────┐
                                                                 │   API Express   │
                                                                 │   (Port 3000)   │
                                                                 └────────┬────────┘
                                                                          │
                                                                          ▼
                                                                 ┌─────────────────┐
                                                                 │   PostgreSQL    │
                                                                 │   (Port 5432)   │
                                                                 └─────────────────┘
```

## Composants Applicatifs

1.  **PostgreSQL (Docker)** : Base de données relationnelle locale contenant les tables de base (User, Profile, Channel, Program).
2.  **Redis (Docker)** : Base de cache clés/valeurs (servira au rate limiting et session stockages en Étape 1.2).
3.  **MediaMTX (Docker)** : Serveur média multi-protocole recevant le flux RTMP d'ingest et le distribuant instantanément sous forme de segments HLS segmentés.
4.  **FFmpeg (Docker)** : Générateur de flux artificiel simulant une régie de télévision linéaire.
5.  **API Express (apps/api)** : Serveur d'API TypeScript interrogeant PostgreSQL via Prisma Client pour renvoyer la liste des chaînes, l'EPG actif et l'adresse de diffusion brute.
6.  **Web Player React (apps/web-player)** : Interface utilisateur moderne, sombre et responsive. Interroge l'API Express et décode le flux HLS vidéo en direct à l'aide de la bibliothèque `hls.js`.
