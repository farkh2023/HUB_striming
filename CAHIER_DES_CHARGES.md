# Cahier des charges — Plateforme de streaming TV en direct

> **Version** : 1.0  
> **Statut** : à valider  
> **Objet** : industrialisation et mise en production d'une plateforme de
> diffusion de chaînes TV en direct (live), films et séries, avec services
> personnalisés.

---

## Sommaire

1. [Contexte et objet](#1-contexte-et-objet)
2. [Existant (point de départ)](#2-existant-point-de-départ)
3. [Périmètre](#3-périmètre)
4. [Architecture cible](#4-architecture-cible)
5. [Lots de réalisation](#5-lots-de-réalisation)
   - [LOT 1 — Conformité juridique & DRM](#lot-1--conformité-juridique--drm)
   - [LOT 2 — Sécurité & authentification](#lot-2--sécurité--authentification)
   - [LOT 3 — Chaîne média & scalabilité](#lot-3--chaîne-média--scalabilité)
   - [LOT 4 — Infrastructure, déploiement & fiabilité](#lot-4--infrastructure-déploiement--fiabilité)
   - [LOT 5 — Données & EPG](#lot-5--données--epg)
   - [LOT 6 — Observabilité & qualité d'expérience](#lot-6--observabilité--qualité-dexpérience)
   - [LOT 7 — Applications clients](#lot-7--applications-clients)
   - [LOT 8 — Couche métier & monétisation](#lot-8--couche-métier--monétisation)
   - [LOT 9 — Back-office & administration](#lot-9--back-office--administration)
6. [Exigences non fonctionnelles (transverses)](#6-exigences-non-fonctionnelles-transverses)
7. [Phasage & feuille de route](#7-phasage--feuille-de-route)
8. [Livrables attendus](#8-livrables-attendus)
9. [Critères d'acceptation & indicateurs (KPI)](#9-critères-dacceptation--indicateurs-kpi)
10. [Postes de coûts](#10-postes-de-coûts)
11. [Risques & mitigations](#11-risques--mitigations)
12. [Hypothèses & prérequis](#12-hypothèses--prérequis)

---

## 1. Contexte et objet

Le projet consiste à transformer un prototype fonctionnel de streaming en un
service exploitable en production. Le service diffuse des chaînes TV en direct
(et, à terme, du catalogue VOD films/séries) avec une couche de personnalisation
(profils, favoris, historique, recommandations).

Ce document définit les exigences fonctionnelles et techniques, les contraintes
réglementaires, le phasage et les critères d'acceptation. Chaque lot est
autonome et peut être confié à une équipe ou un prestataire distinct.

**Conventions** : chaque exigence porte un identifiant unique (ex. `SEC-03`).
Niveau de priorité : **M** (Must / obligatoire), **S** (Should / souhaité),
**C** (Could / optionnel).

---

## 2. Existant (point de départ)

Prototype déjà réalisé, qui sert de socle fonctionnel mais **non** de socle de
production :

- **Ingest / serveur média** : MediaMTX (RTMP entrant → sorties HLS et WebRTC/WHEP).
- **Chaînes** : flux simulés via FFmpeg (mire + son en boucle).
- **API** : Express + PostgreSQL, exposant chaînes, EPG, profils, favoris,
  historique et recommandations (affinité de genre).
- **Player web** : HTML + hls.js + client WHEP, sélecteur de transport HLS/WebRTC.
- **Base de données** : schéma chaînes / EPG / utilisateurs / profils / favoris /
  historique / affinités de genre.
- **Orchestration** : `docker-compose` mono-hôte.

**Limites connues à lever** : aucune authentification, aucun DRM, mono-instance
sans CDN, secrets en clair, pas de monitoring, pas de migrations, `init.sql`
manuel.

---

## 3. Périmètre

### 3.1 Dans le périmètre

- Diffusion de chaînes en direct (linéaire) en HLS et faible latence.
- Catalogue VOD (films/séries) — à partir de la Phase 2.
- Personnalisation : comptes, profils multiples, favoris, reprise de lecture,
  historique, recommandations.
- Applications web, mobile (iOS/Android) et TV.
- Conformité juridique (droits, DRM, géoblocage) et RGPD.
- Monétisation (abonnement et/ou publicité).
- Back-office d'administration et de gestion de contenu.

### 3.2 Hors périmètre (sauf avenant)

- Production de contenu original (tournage, post-production).
- Régie publicitaire propriétaire (on s'appuiera sur des SSP/ad servers tiers).
- Distribution sur box opérateurs (négociations carriage spécifiques).

---

## 4. Architecture cible

Vue d'ensemble des composants de production :

```
                          ┌──────────────────────────────────────────┐
   Sources chaînes ──────▶│  Ingest redondant (SRT/RTMP + bascule)    │
   (satellite, fichiers,  └───────────────┬──────────────────────────┘
    flux distants)                        │
                                          ▼
                          ┌──────────────────────────────────────────┐
                          │  Transcodage ABR (échelle multi-débits)   │
                          │  + Packaging (LL-HLS / DASH) + Chiffrement │
                          └───────────────┬──────────────────────────┘
                                          │
                  ┌───────────────────────┼───────────────────────┐
                  ▼                       ▼                         ▼
          ┌──────────────┐       ┌─────────────────┐       ┌──────────────┐
          │ License DRM   │       │  Origine média  │──────▶│     CDN      │──▶ Clients
          │ (Widevine,    │       │  (HLS/DASH)     │       │ (edge cache) │   (web / mobile / TV)
          │  FairPlay…)   │       └─────────────────┘       └──────────────┘
          └──────────────┘
                  ▲                                                 │
                  └────────────── clés de déchiffrement ────────────┘

   ┌─────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐
   │ API métier  │──▶│  PostgreSQL  │   │ Cache (Redis)│   │ Pipeline EPG     │
   │ (auth, perso│   │  (managé,    │   │ sessions,    │   │ (ingestion XMLTV)│
   │  catalogue) │   │  réplicas)   │   │ rate limit)  │   └──────────────────┘
   └─────────────┘   └──────────────┘   └──────────────┘
          │
          ▼
   ┌──────────────────────────────────────────────────────────────────────┐
   │ Observabilité : logs centralisés · métriques · traces · QoE player    │
   └──────────────────────────────────────────────────────────────────────┘
```

---

## 5. Lots de réalisation

---

### LOT 1 — Conformité juridique & DRM

**Priorité absolue : conditionne le droit d'exploiter. À traiter en premier.**

#### Objectifs
Sécuriser le droit de diffusion des contenus et protéger ceux-ci contre la
copie, conformément aux exigences contractuelles des ayants droit.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| LEG-01 | Obtenir et tracer les **licences de diffusion** pour chaque chaîne / contenu (contrats, territoires, fenêtres de droits, dates d'expiration). | M |
| LEG-02 | Mettre en place un **registre des droits** (qui, quoi, où, quand) interrogeable par le moteur de diffusion. | M |
| LEG-03 | **Géoblocage** par contenu selon les territoires licenciés (résolution IP + contrôle au niveau de la délivrance du flux). | M |
| LEG-04 | **Fenêtrage temporel** : activer/désactiver automatiquement un contenu selon sa fenêtre de droits. | M |
| LEG-05 | Conditions Générales d'Utilisation, politique de confidentialité, mentions légales. | M |
| LEG-06 | Conformité **RGPD** (voir NFR-RGPD). | M |
| DRM-01 | Chiffrement des flux et délivrance de clés via **multi-DRM** : Widevine (Android/Chrome), FairPlay (Apple), PlayReady (Windows/Edge/Xbox). | M |
| DRM-02 | Intégration d'un **fournisseur de licences DRM** (ex. service multi-DRM managé) ou serveur de licences propre. | M |
| DRM-03 | Packaging chiffré **CENC** (Common Encryption) pour DASH, **SAMPLE-AES** pour HLS. | M |
| DRM-04 | **Watermarking** (forensique et/ou visible) pour le contenu premium. | S |
| DRM-05 | Politiques de sortie : restriction HDCP, blocage de capture d'écran sur clients natifs, niveau de sécurité Widevine (L1/L3). | S |

#### Étapes de mise en œuvre
1. Cartographier les contenus et leurs droits ; formaliser le registre des droits.
2. Choisir un fournisseur multi-DRM (managé recommandé au démarrage).
3. Intégrer le chiffrement au packaging (LOT 3) et le serveur de licences à l'auth (LOT 2).
4. Implémenter le géoblocage et le fenêtrage au point de délivrance du manifeste.
5. Tests de lecture protégée sur chaque plateforme cible (DRM cross-device).

#### Critères d'acceptation
- Aucun contenu protégé n'est lisible sans licence DRM valide.
- Un contenu hors territoire/fenêtre n'est pas délivré (manifeste refusé).
- Lecture DRM validée sur Chrome, Safari/iOS, Android, et au moins une plateforme TV.

---

### LOT 2 — Sécurité & authentification

#### Objectifs
Protéger les comptes, les données personnelles, les API et les flux contre les
accès non autorisés et les abus.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| SEC-01 | **Authentification** des utilisateurs (email/mot de passe + idéalement OAuth2/OIDC social et SSO). | M |
| SEC-02 | Hachage des mots de passe avec **bcrypt** ou **argon2** (jamais en clair). | M |
| SEC-03 | Jetons **JWT** courts + **refresh tokens** rotatifs et révocables (stockés/serveur ou cookie httpOnly+secure). | M |
| SEC-04 | **Autorisation** : toutes les routes perso vérifient que le profil appartient à l'utilisateur authentifié (actuellement ouvertes). | M |
| SEC-05 | **HTTPS/TLS** obligatoire de bout en bout, redirection HTTP→HTTPS, HSTS. | M |
| SEC-06 | **Rate limiting** et protection anti-brute-force sur l'auth et les API sensibles. | M |
| SEC-07 | **Validation et assainissement** systématiques des entrées (schémas, types, tailles). | M |
| SEC-08 | **URLs de flux signées** et expirantes (token HLS/WHEP) pour empêcher le hotlinking et le partage. | M |
| SEC-09 | **Gestion des secrets** via coffre (Vault, AWS/GCP Secrets Manager) — aucun secret en clair dans le code ou les images. | M |
| SEC-10 | En-têtes de sécurité (CSP, X-Frame-Options, etc.) et CORS restreint aux domaines connus (actuellement `*`). | M |
| SEC-11 | Vérification d'email, réinitialisation de mot de passe, **2FA** optionnelle. | S |
| SEC-12 | Audit de sécurité / pentest avant lancement public. | S |
| SEC-13 | Détection d'abus : partage de compte, sessions concurrentes au-delà du plan. | S |

#### Étapes de mise en œuvre
1. Introduire une couche auth (middleware) et migrer les routes perso derrière elle.
2. Mettre en place le cycle JWT + refresh + révocation (Redis pour la liste de révocation).
3. Signer les URLs de flux et brancher la vérification sur l'origine média / CDN.
4. Externaliser les secrets, durcir CORS et en-têtes, activer le rate limiting.
5. Pentest et corrections.

#### Critères d'acceptation
- Aucune route perso n'est accessible sans jeton valide et propriétaire.
- Un flux n'est lisible qu'avec une URL signée non expirée.
- Aucun secret présent dans le dépôt, les images ou les logs.

---

### LOT 3 — Chaîne média & scalabilité

#### Objectifs
Garantir une diffusion fluide, multi-débit, faible latence et capable de
monter en charge sur de larges audiences.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| MED-01 | **Ingest redondant** par chaîne (double flux + bascule automatique en cas de perte). Protocole **SRT** privilégié (fiable sur réseaux non maîtrisés), RTMP en repli. | M |
| MED-02 | **Transcodage ABR** : échelle de débits/résolutions (ex. 240p / 360p / 480p / 720p / 1080p, +4K si pertinent), accélération **GPU** pour le live. | M |
| MED-03 | **Packaging** standardisé **LL-HLS** et **DASH**, segments courts (≤ 2 s, partial segments pour la faible latence). | M |
| MED-04 | **CDN** en façade du HLS/DASH (cache edge multi-PoP) — l'origine ne sert jamais directement la masse. | M |
| MED-05 | Architecture **origine / edge** avec plusieurs nœuds média redondants et stateless. | M |
| MED-06 | **Faible latence** : LL-HLS pour la masse, WebRTC réservé aux usages ultra-faible latence (la diffusion WebRTC à grande échelle nécessite un **SFU** dédié). | S |
| MED-07 | **Time-shift / DVR** (revenir en arrière sur le direct) et **catch-up** (replay des programmes passés). | S |
| MED-08 | **Encodage VOD** à la demande pour le catalogue films/séries (file de jobs). | M (Phase 2) |
| MED-09 | Sous-titres (WebVTT), pistes audio multiples, métadonnées de timing. | S |
| MED-10 | Insertion publicitaire serveur **SSAI** (server-side ad insertion) si modèle AVOD. | C |

#### Étapes de mise en œuvre
1. Mettre en place l'ingest redondant (SRT) avec health-check et bascule.
2. Déployer un pipeline de transcodage scalable (GPU) générant l'échelle ABR.
3. Packager en LL-HLS/DASH chiffré (intègre DRM du LOT 1).
4. Brancher un CDN devant l'origine, configurer le cache et la purge.
5. Tester la montée en charge (load test sur N spectateurs simultanés).
6. (Phase 2) Pipeline d'encodage VOD + stockage objet.

#### Critères d'acceptation
- La perte d'un flux source ne coupe pas la diffusion (bascule < quelques secondes).
- Le démarrage de lecture et le rebuffering respectent les KPI QoE (LOT 6).
- Test de charge validé à l'objectif de spectateurs simultanés défini.

---

### LOT 4 — Infrastructure, déploiement & fiabilité

#### Objectifs
Industrialiser l'hébergement, le déploiement et la résilience ; sortir du
`docker-compose` mono-hôte.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| INF-01 | **Orchestration** des conteneurs (Kubernetes ou équivalent managé) avec autoscaling horizontal. | M |
| INF-02 | **Infrastructure as Code** (Terraform / Pulumi) — environnements reproductibles. | M |
| INF-03 | **CI/CD** : build, tests, scan de vulnérabilités d'images, déploiements automatisés (staging → prod). | M |
| INF-04 | Environnements séparés : **dev / staging / prod**. | M |
| INF-05 | **Base de données managée** (RDS / Cloud SQL) avec backups automatiques, PITR, réplicas en lecture, **pooling** de connexions. | M |
| INF-06 | **Migrations versionnées** (Flyway, Prisma Migrate, etc.) — remplacement de `init.sql`. | M |
| INF-07 | **Cache / sessions** : Redis (rate limiting, révocation de jetons, cache catalogue/EPG). | M |
| INF-08 | **Health checks**, liveness/readiness probes, redémarrage et autoscaling automatiques. | M |
| INF-09 | **Stockage objet** (S3/GCS) pour VOD, vignettes, segments d'archive. | M (Phase 2) |
| INF-10 | **Plan de reprise** (DR) : RTO/RPO définis, sauvegardes testées, multi-AZ (voire multi-région). | S |
| INF-11 | **Secrets & config** gérés hors image (voir SEC-09), variables par environnement. | M |
| INF-12 | Gestion **DNS / certificats** automatisée (Let's Encrypt / ACM). | M |

#### Étapes de mise en œuvre
1. Décrire l'infra en IaC ; provisionner dev/staging/prod.
2. Conteneuriser proprement chaque service ; définir les manifests d'orchestration.
3. Mettre en place la CI/CD avec scans et déploiements progressifs (rolling / canary).
4. Migrer la base vers un service managé + migrations versionnées.
5. Définir et tester le plan de reprise.

#### Critères d'acceptation
- Un déploiement se fait sans interruption de service (zero-downtime).
- Restauration d'une sauvegarde testée avec succès (respect RTO/RPO).
- Aucune dérive de config manuelle entre environnements (tout en IaC).

---

### LOT 5 — Données & EPG

#### Objectifs
Modéliser, alimenter et exploiter les données de manière fiable et automatisée.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| DAT-01 | Schéma relationnel consolidé (chaînes, programmes/EPG, contenus VOD, utilisateurs, profils, favoris, historique, affinités, droits). | M |
| DAT-02 | **Pipeline EPG automatisé** : ingestion périodique de flux **XMLTV** (ou API fournisseurs), normalisation, déduplication, gestion des mises à jour. | M |
| DAT-03 | Catalogue VOD : métadonnées (titres, genres, casting, visuels, classifications), recherche full-text. | M (Phase 2) |
| DAT-04 | **Moteur de recommandation** évolutif : à partir de l'historique et des affinités, puis collaboratif/contenu (au-delà du score de genre actuel). | S |
| DAT-05 | Reprise de lecture (resume) et « reprendre où vous en étiez » par profil. | S |
| DAT-06 | Anonymisation / pseudonymisation des données analytiques. | M |
| DAT-07 | Politique de **rétention** et purge des données (historique, logs) conforme RGPD. | M |
| DAT-08 | Exposition d'événements (watch, favori, recherche) vers un entrepôt analytique. | S |

#### Étapes de mise en œuvre
1. Geler le modèle de données et le versionner (migrations).
2. Construire le connecteur EPG (planificateur + parser XMLTV + upsert).
3. Étendre le catalogue VOD et la recherche.
4. Faire évoluer la reco au-delà de l'affinité de genre simple.
5. Mettre en place rétention/purge et flux analytiques.

#### Critères d'acceptation
- L'EPG se met à jour automatiquement sans intervention manuelle.
- Les recommandations se réordonnent en fonction de l'usage réel d'un profil.
- Les données sont purgées selon la politique de rétention définie.

---

### LOT 6 — Observabilité & qualité d'expérience

#### Objectifs
Mesurer la santé technique du service et la qualité réellement perçue par les
utilisateurs.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| OBS-01 | **Logs centralisés** et structurés (corrélés par requête/trace). | M |
| OBS-02 | **Métriques système et applicatives** (Prometheus/Grafana ou équivalent). | M |
| OBS-03 | **Traçage distribué** (OpenTelemetry) entre API, média et base. | S |
| OBS-04 | **Métriques QoE côté player** : temps de démarrage, taux et durée de rebuffering, erreurs de lecture, débit moyen, abandons. | M |
| OBS-05 | **Alerting** (astreinte) sur seuils critiques : indispo, latence, taux d'erreur, saturation. | M |
| OBS-06 | **Tableaux de bord** temps réel : audience concurrente, santé des chaînes, état CDN. | M |
| OBS-07 | **SLO/SLI** définis et suivis (disponibilité, démarrage de lecture, taux d'erreur). | S |
| OBS-08 | **Tracking analytique produit** (engagement, rétention, chaînes/contenus populaires). | S |

#### Étapes de mise en œuvre
1. Instrumenter les services (logs, métriques, traces).
2. Embarquer un SDK QoE dans les players.
3. Construire les tableaux de bord et définir les seuils d'alerte.
4. Formaliser les SLO et le processus d'astreinte.

#### Critères d'acceptation
- Toute panne majeure déclenche une alerte avant signalement utilisateur.
- Les KPI QoE sont mesurés en continu et consultables par chaîne.

---

### LOT 7 — Applications clients

#### Objectifs
Offrir une expérience native et fiable sur tous les écrans, au-delà du player web.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| CLI-01 | **Web** : application responsive, lecteur HLS/DASH avec DRM (EME), ABR, sous-titres. | M |
| CLI-02 | **Mobile** : applications **iOS** et **Android** (natives ou cross-platform), lecture DRM (FairPlay/Widevine), lecture en arrière-plan, PiP, téléchargement offline (VOD). | M |
| CLI-03 | **TV** : Android TV, Apple TV (tvOS), Smart TV (Tizen/webOS) — navigation télécommande, grille EPG « 10-foot UI ». | M |
| CLI-04 | **Reprise multi-appareils** : favoris, historique et reprise synchronisés via l'API. | M |
| CLI-05 | Gestion d'erreurs et **reconnexion automatique** (perte réseau, bascule de qualité). | M |
| CLI-06 | Sélecteur de **profils** au lancement, contrôle parental (profils enfants). | S |
| CLI-07 | **Accessibilité** (sous-titres, navigation clavier/lecteur d'écran, contrastes). | M |
| CLI-08 | **Internationalisation** (i18n) de l'interface. | S |
| CLI-09 | **Chromecast / AirPlay**. | C |

#### Étapes de mise en œuvre
1. Stabiliser le player web de référence (DRM, ABR, QoE).
2. Décliner sur mobile, puis TV, en réutilisant l'API et le modèle de données.
3. Implémenter synchronisation cross-device, profils et contrôle parental.
4. Recette d'accessibilité et i18n.

#### Critères d'acceptation
- Lecture DRM fonctionnelle sur chaque plateforme cible.
- Favoris/historique cohérents entre web, mobile et TV pour un même profil.
- Conformité accessibilité validée (voir NFR).

---

### LOT 8 — Couche métier & monétisation

#### Objectifs
Permettre la monétisation et la gestion commerciale du service.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| BIZ-01 | **Plans d'abonnement** (SVOD) : offres, périodes d'essai, paliers (qualité, nombre d'écrans). | M |
| BIZ-02 | Intégration **paiement / facturation** (ex. Stripe) : prélèvements récurrents, factures, relances, gestion d'échec. | M |
| BIZ-03 | **Gestion du cycle de vie** abonnement : souscription, upgrade/downgrade, pause, résiliation, remboursement. | M |
| BIZ-04 | **Paywall / entitlements** : l'accès au contenu dépend du plan actif (vérifié à la délivrance du flux). | M |
| BIZ-05 | **Publicité (AVOD)** : intégration ad server/SSP, SSAI (voir MED-10), respect du consentement. | C |
| BIZ-06 | **Codes promo / parrainage / cadeaux**. | C |
| BIZ-07 | Limitation des **sessions concurrentes** par plan. | S |
| BIZ-08 | Conformité fiscale (TVA par pays) et **PCI-DSS** (déléguée au prestataire de paiement). | M |

#### Étapes de mise en œuvre
1. Modéliser plans et entitlements ; lier au moteur d'accès aux flux.
2. Intégrer le prestataire de paiement et les webhooks de facturation.
3. Implémenter le cycle de vie complet de l'abonnement.
4. (Optionnel) Brancher la monétisation publicitaire.

#### Critères d'acceptation
- Un utilisateur sans abonnement actif n'accède pas au contenu payant.
- Les changements de plan se reflètent immédiatement sur les droits d'accès.
- Les paiements récurrents, échecs et résiliations sont gérés de bout en bout.

---

### LOT 9 — Back-office & administration

#### Objectifs
Donner aux équipes internes les outils de gestion du contenu, des chaînes et des
utilisateurs.

#### Exigences

| ID | Exigence | Prio |
|----|----------|------|
| ADM-01 | **CMS** : création/édition des chaînes, métadonnées VOD, visuels, classifications. | M |
| ADM-02 | Gestion de l'**EPG** (correction manuelle, override des données importées). | S |
| ADM-03 | **Gestion des utilisateurs** : recherche, support, suspension, remboursement. | M |
| ADM-04 | **Tableau de bord exploitation** : état des chaînes, audiences, incidents (lien LOT 6). | M |
| ADM-05 | Gestion des **droits & territoires** (lien LOT 1) : saisie des fenêtres et géo-restrictions. | M |
| ADM-06 | **Rôles & permissions** internes (RBAC) + journal d'audit des actions admin. | M |
| ADM-07 | Outils de **modération / mise en avant** (carrousels, recommandations éditoriales). | S |

#### Étapes de mise en œuvre
1. Concevoir le modèle de rôles internes (RBAC) et le journal d'audit.
2. Construire le CMS chaînes/VOD et l'éditeur de droits.
3. Brancher les tableaux de bord d'exploitation.

#### Critères d'acceptation
- Une chaîne/contenu peut être publié, modifié et dépublié sans déploiement.
- Toute action admin sensible est tracée et attribuable.

---

## 6. Exigences non fonctionnelles (transverses)

| ID | Domaine | Exigence | Prio |
|----|---------|----------|------|
| NFR-DISP | Disponibilité | SLA cible **99,9 %** sur les services critiques (à confirmer). | M |
| NFR-PERF | Performance | Démarrage de lecture < 3 s (P75) ; rebuffering < 1 % du temps de visionnage. | M |
| NFR-SCAL | Scalabilité | Supporter le pic d'audience concurrente cible sans dégradation (objectif chiffré à définir). | M |
| NFR-LAT | Latence | LL-HLS ≈ 3–6 s ; WebRTC < 1 s pour les usages dédiés. | S |
| NFR-RGPD | Conformité | RGPD : consentement, droit d'accès/portabilité/effacement, registre des traitements, DPO si requis, hébergement conforme. | M |
| NFR-A11Y | Accessibilité | Conformité **WCAG 2.1 AA** sur les interfaces. | M |
| NFR-SEC | Sécurité | Voir LOT 2 ; chiffrement en transit et au repos ; principe du moindre privilège. | M |
| NFR-I18N | Internationalisation | Multilingue interface + métadonnées ; gestion des fuseaux horaires (EPG). | S |
| NFR-MAINT | Maintenabilité | Code testé (couverture cible définie), documenté, conventions partagées. | M |
| NFR-COMPAT | Compatibilité | Matrice navigateurs/OS/appareils TV cible définie et testée. | M |

---

## 7. Phasage & feuille de route

> Le séquencement privilégie d'abord ce qui **conditionne le droit d'opérer**
> (légal/DRM, sécurité), puis la **scalabilité**, enfin l'**enrichissement**.

### Phase 0 — Socle (existant)
Prototype : ingest, HLS/WebRTC, API+DB, player web. *Fait.*

### Phase 1 — MVP exploitable (fondations non négociables)
- LOT 1 : droits + DRM (au moins une chaîne pilote sous licence).
- LOT 2 : authentification, URLs signées, secrets, durcissement.
- LOT 4 : orchestration, CI/CD, base managée, migrations.
- LOT 3 (partiel) : ingest redondant, ABR, CDN.
- LOT 6 (partiel) : logs, métriques, alerting, QoE de base.
- LOT 7 (partiel) : player web de production.

### Phase 2 — Bêta enrichie
- LOT 3 : faible latence avancée, time-shift/catch-up, encodage VOD.
- LOT 5 : pipeline EPG automatisé, catalogue VOD, reco évoluée.
- LOT 7 : apps mobiles, profils, contrôle parental.
- LOT 8 : abonnements & facturation, paywall.
- LOT 9 : CMS et back-office.

### Phase 3 — Production à l'échelle
- LOT 7 : applications TV, Chromecast/AirPlay.
- LOT 3 : SSAI, multi-région.
- LOT 4 : plan de reprise multi-région, optimisation des coûts.
- LOT 6 : SLO/SLI complets, analytics produit.
- LOT 8 : monétisation publicitaire, promos/parrainage.

---

## 8. Livrables attendus

- Code source versionné (mono-repo ou multi-repos) + documentation technique.
- Infrastructure as Code (environnements dev/staging/prod).
- Pipelines CI/CD documentés.
- Modèle de données + scripts de migration.
- Applications : web, mobile (iOS/Android), TV.
- Back-office / CMS.
- Documentation d'exploitation (runbooks, procédure d'astreinte, plan de reprise).
- Tableaux de bord d'observabilité et QoE.
- Dossier de conformité (droits, RGPD) et rapport de pentest.
- Plan et résultats des tests de charge.

---

## 9. Critères d'acceptation & indicateurs (KPI)

**Critères de recette globale**
- Lecture protégée (DRM) fonctionnelle sur toutes les plateformes cibles.
- Aucune route ou flux accessible sans authentification/autorisation valide.
- Bascule d'ingest sans coupure perceptible.
- Déploiement zero-downtime ; restauration de sauvegarde testée.
- Conformité RGPD et accessibilité validées.

**Indicateurs en exploitation**
- Disponibilité (vs SLA), MTBF / MTTR.
- QoE : temps de démarrage (P50/P75/P95), taux de rebuffering, taux d'erreur de lecture.
- Audience concurrente max supportée.
- Coût par heure de visionnage diffusée (efficience CDN/transcodage).
- Rétention, conversion d'essai, churn (LOT 8).

---

## 10. Postes de coûts

> Les montants dépendent fortement de l'audience, de la géographie et des
> contrats ; ce cahier liste les **postes** plutôt que des chiffres.

**OPEX (récurrents)**
- **Licences de contenu** : généralement le poste dominant.
- **CDN** : facturé au volume sortant (€/Go) — croît avec l'audience et la qualité.
- **Transcodage / compute** : instances GPU pour le live, jobs d'encodage VOD.
- **DRM** : souvent au flux/licence délivrée ou forfait.
- **Stockage objet** : catalogue VOD, archives, vignettes.
- **Base de données managée, cache, observabilité** (souvent à l'usage).
- **Paiement** : commission par transaction (LOT 8).

**CAPEX / one-shot**
- Développement (web, mobile, TV, back-office).
- Audit de sécurité / pentest.
- Mise en conformité juridique et RGPD.

**Leviers d'optimisation** : échelle ABR adaptée, mise en cache CDN agressive,
choix codec (HEVC/AV1 pour réduire le débit), réservations de capacité.

---

## 11. Risques & mitigations

| Risque | Impact | Mitigation |
|--------|--------|------------|
| Absence/insuffisance de droits de diffusion | Blocage légal, retrait du service | Sécuriser les licences avant tout lancement (LOT 1) ; registre des droits. |
| Coûts CDN qui explosent avec l'audience | Modèle économique non viable | Optimisation codec/cache, suivi du coût/heure, négociation de tarifs au volume. |
| Latence/qualité insuffisante | Churn utilisateur | KPI QoE suivis (LOT 6), ABR + LL-HLS, tests de charge. |
| Faille de sécurité / fuite de données | Sanctions RGPD, réputation | Pentest, gestion des secrets, durcissement (LOT 2), chiffrement. |
| Piratage / partage de flux | Perte de revenus, litiges ayants droit | DRM, URLs signées, watermarking, détection d'abus. |
| Dépendance à un fournisseur (CDN/DRM/cloud) | Verrouillage, rupture de service | Standards ouverts (HLS/DASH/CENC), abstraction, plan multi-fournisseurs. |
| Panne d'ingest source | Coupure d'antenne | Ingest redondant + bascule automatique (LOT 3). |

---

## 12. Hypothèses & prérequis

- Les droits de diffusion sont (ou seront) obtenus avant la mise en production du
  contenu concerné.
- Un fournisseur cloud et un CDN sont sélectionnés en début de Phase 1.
- Les volumes cibles (audience concurrente, catalogue, territoires) sont précisés
  pour dimensionner l'infrastructure et les coûts.
- Les obligations réglementaires locales (au-delà du RGPD) sont identifiées selon
  les territoires de diffusion.

---

*Fin du cahier des charges — v1.0.*
