import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';

interface VideoPlayerProps {
  streamUrl: string;
  channelName: string;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ streamUrl, channelName }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Reset error & loading states
    setErrorMsg(null);
    setIsBuffering(true);

    // Destroy any existing Hls.js instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
        maxBufferLength: 10,
        manifestLoadingTimeOut: 15000,
        manifestLoadingMaxRetry: 5,
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsBuffering(false);
        video.play().catch(() => {
          console.log('Autoplay prevented by browser. Waiting for user interaction.');
        });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        console.error('HLS Error Event:', data);
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              setErrorMsg('Erreur de réseau : Le serveur HLS ne répond pas. Vérifiez que MediaMTX et FFmpeg sont démarrés.');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              setErrorMsg('Erreur de décodage média : Impossible de lire les segments vidéo.');
              hls.recoverMediaError();
              break;
            default:
              setErrorMsg('Erreur critique : La lecture a échoué.');
              hls.destroy();
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Fallback native iOS / Safari
      video.src = streamUrl;
      video.addEventListener('loadedmetadata', () => {
        setIsBuffering(false);
        video.play().catch(() => {});
      });
      video.addEventListener('error', () => {
        setErrorMsg('Erreur de lecture native du flux HLS (Safari).');
      });
    } else {
      setErrorMsg('Votre navigateur ne prend pas en charge la lecture HLS.');
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [streamUrl]);

  return (
    <div className="player-container">
      <div className="player-header">
        <div className="live-pill">
          <span className="live-dot"></span>
          <span>DIRECT</span>
        </div>
        <h3 className="player-title">{channelName}</h3>
      </div>

      <div className="video-wrapper">
        <video
          ref={videoRef}
          controls
          autoPlay
          playsInline
          className="video-element"
        />

        {isBuffering && !errorMsg && (
          <div className="player-overlay buffering">
            <div className="spinner"></div>
            <p>Chargement du flux vidéo en direct...</p>
          </div>
        )}

        {errorMsg && (
          <div className="player-overlay error">
            <div className="error-icon">⚠️</div>
            <h4>Problème de lecture</h4>
            <p className="error-text">{errorMsg}</p>
            <button className="retry-btn" onClick={() => window.location.reload()}>
              Actualiser la page
            </button>
          </div>
        )}
      </div>

      <div className="player-footer">
        <span className="info-icon">💡</span>
        <p className="player-hint">
          Ce flux est généré localement par FFmpeg (mire colorée de test avec oscillateur audio à 440Hz).
        </p>
      </div>
    </div>
  );
};
