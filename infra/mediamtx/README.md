# Configuration MediaMTX - HUB_striming

Ce fichier configure explicitement les protocoles requis pour l'Étape 1.1 :
*   **RTMP (Port 1935)** : Ingestion du flux simulé généré par FFmpeg.
*   **HLS (Port 8888)** : Serveur de distribution de manifestes (.m3u8) et segments (.ts) lus par le Web Player.

```yaml
# MediaMTX configuration
api: yes
apiAddress: :9997

rtmp: yes
rtmpAddress: :1935

hls: yes
hlsAddress: :8888
hlsAlwaysRemux: yes
```
