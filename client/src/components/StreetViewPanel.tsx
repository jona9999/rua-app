/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/StreetViewPanel.tsx
 * O que é: Street View do local do problema; sem chave do Google abre panorama oficial.
 * ⚠️ CUIDADO: chave só por cartão seguro, nunca no código.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { ExternalLink, MapPin } from "lucide-react";

interface StreetViewPanelProps {
  lat: number;
  lng: number;
  zoom: number;
}

const embedKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_API_KEY?.trim();

export default function StreetViewPanel({ lat, lng, zoom }: StreetViewPanelProps) {
  const location = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  const fov = Math.max(35, Math.min(100, 115 - zoom * 4));
  const embedUrl = embedKey
    ? `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(embedKey)}&location=${encodeURIComponent(location)}&heading=0&pitch=0&fov=${fov}`
    : null;
  const panoramaUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(location)}`;

  return (
    <section className="street-view-panel" aria-label="Panorama de rua">
      {embedUrl ? (
        <>
          <iframe
            title={`Street View em ${location}`}
            src={embedUrl}
            loading="lazy"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <a className="street-view-open-link" href={panoramaUrl} target="_blank" rel="noreferrer">
            <ExternalLink /> Se o panorama não carregar, abrir no Google Maps
          </a>
        </>
      ) : (
        <div className="street-view-unavailable">
          <MapPin />
          <b>Street View para {location}</b>
          <p>O panorama depende da cobertura do Google para este ponto. Para exibi-lo dentro do RUA, configure VITE_GOOGLE_MAPS_EMBED_API_KEY; sem chave, abra a vista oficial.</p>
          <a href={panoramaUrl} target="_blank" rel="noreferrer"><ExternalLink /> Abrir panorama no Google Maps</a>
        </div>
      )}
      <span className="street-view-attribution">Imagens e cobertura: Google Street View · a data da imagem varia por local.</span>
    </section>
  );
}