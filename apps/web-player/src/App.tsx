import { useEffect, useState } from 'react';
import { VideoPlayer } from './components/VideoPlayer';

interface Program {
  id: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
}

interface Channel {
  id: string;
  name: string;
  slug: string;
  currentProgram: Program | null;
}

interface FullChannel extends Channel {
  programs: Program[];
}

export default function App() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<FullChannel | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Remplace l'hôte si on tourne dans Docker pour attaquer l'API locale du navigateur
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  const fetchChannels = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${API_URL}/channels`);
      if (!res.ok) throw new Error('Impossible de joindre l\'API HUB_striming.');
      const data = await res.json();
      setChannels(data);

      if (data.length > 0) {
        await handleSelectChannel(data[0].id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de connexion au serveur API.');
      setLoading(false);
    }
  };

  const handleSelectChannel = async (channelId: string) => {
    try {
      setError(null);
      // 1. Récupérer les détails de la chaîne + EPG complet
      const detailRes = await fetch(`${API_URL}/channels/${channelId}`);
      if (!detailRes.ok) throw new Error('Échec du chargement du guide des programmes.');
      const channelDetail = await detailRes.json();
      setSelectedChannel(channelDetail);

      // 2. Récupérer le flux de diffusion
      const streamRes = await fetch(`${API_URL}/channels/${channelId}/stream`);
      if (!streamRes.ok) throw new Error('Échec de la récupération du flux de streaming.');
      const streamData = await streamRes.json();
      
      // Adaptation URL si besoin pour accéder depuis l'hôte local
      let url = streamData.streamUrl;
      if (url.includes('mediamtx:8888')) {
        url = url.replace('mediamtx:8888', 'localhost:8888');
      }
      setStreamUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec du chargement de la chaîne.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChannels();
  }, []);

  const formatTime = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="app-layout">
      {/* Barre d'en-tête */}
      <header className="app-header">
        <div className="brand">
          <span className="logo">HUB</span>
          <span className="logo-sub">striming</span>
        </div>
        <div className="status-badge">
          <span className="status-dot"></span>
          <span>Environnement Local Actif</span>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="app-main">
        {error && (
          <div className="global-error-banner">
            <span className="banner-icon">⚠️</span>
            <div className="banner-text">
              <p><strong>Erreur de communication :</strong> {error}</p>
            </div>
            <button className="banner-retry-btn" onClick={fetchChannels}>
              Réessayer
            </button>
          </div>
        )}

        {loading ? (
          <div className="loader-container">
            <div className="spinner large"></div>
            <p>Chargement du portail TV...</p>
          </div>
        ) : (
          <div className="grid-layout">
            {/* Colonne de gauche : Player et EPG */}
            <section className="left-panel">
              {selectedChannel && streamUrl ? (
                <>
                  <VideoPlayer streamUrl={streamUrl} channelName={selectedChannel.name} />

                  {/* EPG Widget */}
                  <div className="epg-widget">
                    <h4 className="widget-title">🗓️ Guide des Programmes</h4>
                    <div className="epg-list">
                      {selectedChannel.programs && selectedChannel.programs.length > 0 ? (
                        selectedChannel.programs.map((prog) => {
                          const now = new Date();
                          const isNow = new Date(prog.startTime) <= now && new Date(prog.endTime) >= now;

                          return (
                            <div key={prog.id} className={`epg-card ${isNow ? 'active' : ''}`}>
                              <div className="epg-time">
                                <span>{formatTime(prog.startTime)}</span>
                                <span className="time-divider"></span>
                                <span>{formatTime(prog.endTime)}</span>
                              </div>
                              <div className="epg-body">
                                <h5 className="prog-name">
                                  {prog.title} {isNow && <span className="onair-badge">EN DIRECT</span>}
                                </h5>
                                <p className="prog-desc">{prog.description}</p>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="no-programs">Aucun guide de programme disponible.</p>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="no-selection-box">
                  <p>Aucune chaîne sélectionnée ou aucun signal de diffusion détecté.</p>
                </div>
              )}
            </section>

            {/* Colonne de droite : Liste des chaînes */}
            <aside className="right-panel">
              <h4 className="sidebar-title">📺 Chaînes de TV</h4>
              <div className="sidebar-list">
                {channels.map((chan) => {
                  const isSelected = selectedChannel?.id === chan.id;
                  return (
                    <button
                      key={chan.id}
                      className={`channel-sidebar-item ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleSelectChannel(chan.id)}
                    >
                      <div className="chan-header">
                        <span className="chan-num">CH 01</span>
                        <h5 className="chan-name">{chan.name}</h5>
                      </div>
                      {chan.currentProgram ? (
                        <div className="chan-meta">
                          <span className="meta-label">Direct :</span>
                          <span className="meta-val">{chan.currentProgram.title}</span>
                        </div>
                      ) : (
                        <div className="chan-meta">
                          <span className="meta-val offline">Aucune émission</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
