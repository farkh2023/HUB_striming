# FFmpeg Ingest Simulator - HUB_striming

Ce conteneur simule une source vidéo en direct à l'aide des générateurs virtuels de **FFmpeg** (`testsrc` pour la vidéo et `sine` pour l'audio).

Il convertit ces flux virtuels à la volée et les pousse en **RTMP** vers le serveur média MediaMTX.

## Commande FFmpeg utilisée
```bash
ffmpeg \
  -re \
  -f lavfi -i testsrc=size=1280x720:rate=25 \
  -f lavfi -i sine=frequency=440:sample_rate=44100 \
  -c:v libx264 -preset ultrafast -tune zerolatency -g 50 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -ar 44100 \
  -f flv rtmp://mediamtx:1935/live/demo-live-1
```

*   `-re` : Lit l'entrée à la vitesse de diffusion réelle (temps réel).
*   `-f lavfi -i testsrc` : Génère une mire vidéo colorée animée de résolution 1280x720 à 25 FPS.
*   `-f lavfi -i sine` : Génère un signal audio sinusoïdal de fréquence 440 Hz (Note La).
*   `-c:v libx264 -preset ultrafast` : Code en H.264 avec le profil le plus rapide possible pour minimiser la latence locale.
*   `-c:a aac` : Code l'audio en AAC standard.
*   `-f flv` : Format d'encapsulation pour l'envoi vers le serveur RTMP.
