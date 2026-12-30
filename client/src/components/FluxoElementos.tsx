/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/FluxoElementos.tsx
 * O que é: Animações de vento/mar/calor sobre o globo.
 * ⚠️ CUIDADO: performance no celular; respeitar modo Eco.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useRef } from "react";
import { parametrosGraficos } from "@/lib/graficos";
import type { GlobalWeatherPoint } from "@/components/PlanetGlobe";

export interface MarinePointClient {
  latitude: number;
  longitude: number;
  waveHeightM: number;
  waveDirectionDeg: number;
  wavePeriodS: number;
  seaSurfaceTemperatureC: number | null;
  observedAt: string;
}

type Modo = "vento" | "mar" | "calor" | "frio" | "tempestade";

interface Props {
  modo: Modo;
  pontosVento: GlobalWeatherPoint[];
  passoPrevisao: number; // 0=agora, 1..3 = +24/+48/+72h
  pontosMar: MarinePointClient[];
  pausado: boolean;
}

interface Particula { x: number; y: number; vida: number; maxVida: number }

const CORES: Record<Modo, string[]> = {
  vento: ["rgba(94,234,212,", "rgba(34,211,238,", "rgba(186,230,253,"],
  mar: ["rgba(56,189,248,", "rgba(45,212,191,", "rgba(125,211,252,"],
  calor: ["rgba(251,146,60,", "rgba(248,113,113,", "rgba(251,191,36,"],
  frio: ["rgba(147,197,253,", "rgba(165,243,252,", "rgba(224,242,254,"],
  tempestade: ["rgba(167,139,250,", "rgba(251,191,36,", "rgba(148,163,255,"],
};

/**
 * Animação de fluxo dos elementos sobre o globo.
 * - Vento: partículas advectadas pelo campo de vento do GFS (interpolação IDW
 *   da grade de 10°; direção meteorológica convertida para vetor de movimento).
 * - Mar: partículas seguindo direção/altura de onda do Open-Meteo Marine.
 * - Calor/frio/tempestade: partículas coloridas por intensidade do sinal +
 *   domos de calor pulsantes / linha de frente fria estimada / pulsos de célula.
 * É visualização de modelo — não é câmera ao vivo nem carta sinótica oficial.
 */
export default function FluxoElementos({ modo, pontosVento, passoPrevisao, pontosMar, pausado }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const estadoRef = useRef({ modo, pontosVento, passoPrevisao, pontosMar, pausado });
  estadoRef.current = { modo, pontosVento, passoPrevisao, pontosMar, pausado };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let particulas: Particula[] = [];
    let t = 0;

    function redimensionar() {
      const pai = canvas!.parentElement;
      if (!pai) return;
      const dpr = Math.min(window.devicePixelRatio || 1, parametrosGraficos().dpr);
      canvas!.width = pai.clientWidth * dpr;
      canvas!.height = pai.clientHeight * dpr;
      canvas!.style.width = `${pai.clientWidth}px`;
      canvas!.style.height = `${pai.clientHeight}px`;
    }
    redimensionar();
    const ro = new ResizeObserver(redimensionar);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const paraXY = (lat: number, lng: number, w: number, h: number) => ({
      x: ((lng + 180) / 360) * w,
      y: ((90 - lat) / 180) * h,
    });

    function vetorEm(lat: number, lng: number) {
      const { modo: m, pontosVento: pv, passoPrevisao: passo, pontosMar: pm } = estadoRef.current;
      let vx = 0, vy = 0, pesoTotal = 0, intensidade = 0;
      if (m === "mar") {
        for (const p of pm) {
          const d2 = (p.latitude - lat) ** 2 + (p.longitude - lng) ** 2 + 4;
          const peso = 1 / d2;
          const rumo = ((p.waveDirectionDeg + 180) * Math.PI) / 180;
          vx += Math.sin(rumo) * p.waveHeightM * peso;
          vy += -Math.cos(rumo) * p.waveHeightM * peso;
          intensidade += p.waveHeightM * peso;
          pesoTotal += peso;
        }
      } else {
        for (const p of pv) {
          const d2 = (p.latitude - lat) ** 2 + (p.longitude - lng) ** 2 + 25;
          const peso = 1 / d2;
          const f = passo > 0 ? p.forecast[passo] : undefined;
          const velocidade = f?.windMaxKmh ?? p.windSpeedKmh;
          const direcao = f?.windDirectionDeg ?? p.windDirectionDeg;
          const rumo = ((direcao + 180) * Math.PI) / 180;
          vx += Math.sin(rumo) * velocidade * peso;
          vy += -Math.cos(rumo) * velocidade * peso;
          const sinal =
            m === "calor" ? Math.max(0, p.apparentTemperatureC - 26) * 4 :
            m === "frio" ? Math.max(0, 14 - p.temperatureC) * 4 :
            m === "tempestade" ? (p.weatherCode >= 95 ? 60 : p.capeJkg / 25) :
            velocidade;
          intensidade += sinal * peso;
          pesoTotal += peso;
        }
      }
      if (!pesoTotal) return { vx: 0.2, vy: 0, intensidade: 0 };
      return { vx: vx / pesoTotal, vy: vy / pesoTotal, intensidade: intensidade / pesoTotal };
    }

    function desenhar() {
      const { modo: m, pausado: pausa, pontosVento: pv } = estadoRef.current;
      const w = canvas!.width, h = canvas!.height;
      if (!w || !h) { raf = requestAnimationFrame(desenhar); return; }
      ctx!.clearRect(0, 0, w, h);
      t += 1;

      // Domos de calor pulsantes
      if (m === "calor") {
        for (const p of pv.filter((q) => q.apparentTemperatureC >= 34).slice(0, 40)) {
          const { x, y } = paraXY(p.latitude, p.longitude, w, h);
          const raio = (14 + (p.apparentTemperatureC - 34) * 3) * (1 + 0.16 * Math.sin(t / 22 + x));
          const grad = ctx!.createRadialGradient(x, y, 0, x, y, raio);
          grad.addColorStop(0, "rgba(249,115,22,.34)");
          grad.addColorStop(1, "rgba(249,115,22,0)");
          ctx!.fillStyle = grad;
          ctx!.beginPath(); ctx!.arc(x, y, raio, 0, Math.PI * 2); ctx!.fill();
        }
      }
      // Linha de frente fria estimada (heurística visual, não carta oficial)
      if (m === "frio") {
        const desloc = (t * 0.35) % (w * 0.5);
        ctx!.strokeStyle = "rgba(96,165,250,.85)";
        ctx!.lineWidth = 2.4;
        ctx!.setLineDash([10, 7]);
        ctx!.beginPath();
        for (let x = -40; x <= w + 40; x += 24) {
          const y = h * 0.34 + Math.sin((x + desloc) / 130) * h * 0.07 + (x / w) * h * 0.16;
          if (x === -40) ctx!.moveTo(x, y); else ctx!.lineTo(x, y);
        }
        ctx!.stroke();
        ctx!.setLineDash([]);
        ctx!.fillStyle = "rgba(96,165,250,.95)";
        for (let x = 30; x < w; x += 74) {
          const y = h * 0.34 + Math.sin((x + desloc) / 130) * h * 0.07 + (x / w) * h * 0.16;
          ctx!.beginPath();
          ctx!.moveTo(x, y + 13); ctx!.lineTo(x - 8, y); ctx!.lineTo(x + 8, y);
          ctx!.closePath(); ctx!.fill();
        }
      }
      // Pulsos de célula de tempestade
      if (m === "tempestade") {
        for (const p of pv.filter((q) => q.weatherCode >= 95 || q.capeJkg >= 1500).slice(0, 36)) {
          const { x, y } = paraXY(p.latitude, p.longitude, w, h);
          const fase = (t / 46 + (x % 1)) % 1;
          ctx!.strokeStyle = `rgba(167,139,250,${0.75 * (1 - fase)})`;
          ctx!.lineWidth = 2;
          ctx!.beginPath(); ctx!.arc(x, y, 5 + fase * 30, 0, Math.PI * 2); ctx!.stroke();
          ctx!.fillStyle = "rgba(251,191,36,.95)";
          ctx!.beginPath(); ctx!.arc(x, y, 2.6, 0, Math.PI * 2); ctx!.fill();
        }
      }

      const alvo = Math.min(parametrosGraficos().particulas, Math.floor((w * h) / 5200));
      while (particulas.length < alvo) {
        particulas.push({ x: Math.random() * w, y: Math.random() * h, vida: 0, maxVida: 60 + Math.random() * 90 });
      }
      const cores = CORES[m];
      ctx!.lineCap = "round";
      for (const p of particulas) {
        const lng = (p.x / w) * 360 - 180;
        const lat = 90 - (p.y / h) * 180;
        const v = vetorEm(lat, lng);
        const escala = m === "mar" ? 3.4 : 0.075;
        const dx = v.vx * escala, dy = v.vy * escala;
        const alpha = Math.min(0.98, 0.45 + v.intensidade / 55) * Math.sin((Math.PI * p.vida) / p.maxVida);
        ctx!.strokeStyle = `${cores[Math.floor(Math.abs(v.intensidade)) % cores.length]}${alpha.toFixed(3)})`;
        ctx!.lineWidth = m === "mar" ? 2.6 : 2.2;
        ctx!.beginPath();
        ctx!.moveTo(p.x, p.y);
        ctx!.lineTo(p.x + dx * 5.2, p.y + dy * 5.2);
        ctx!.stroke();
        if (!pausa && !reduzido) {
          p.x += dx; p.y += dy; p.vida += 1;
          if (p.vida > p.maxVida || p.x < 0 || p.x > w || p.y < 0 || p.y > h) {
            p.x = Math.random() * w; p.y = Math.random() * h; p.vida = 0;
          }
        }
      }
      raf = requestAnimationFrame(desenhar);
    }
    raf = requestAnimationFrame(desenhar);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 6, mixBlendMode: "screen" }}
    />
  );
}
