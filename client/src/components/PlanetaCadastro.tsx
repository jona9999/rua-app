/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/PlanetaCadastro.tsx
 * O que é: Planeta animado da tela de cadastro com satélites/dados.
 * ✅ PODE ALTERAR visual.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { parametrosGraficos } from "@/lib/graficos";

/** Planeta 3D de fundo do cadastro: Terra digital girando, satélites em órbita
 *  e pacotes de dados subindo/descendo (clima, mar, alertas, escolas).
 *  Visual ilustrativo — não é telemetria ao vivo. */
export default function PlanetaCadastro() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      container.classList.add("planeta-fallback");
      return;
    }
    const gfx = parametrosGraficos();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gfx.dpr));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.6, 7.2);

    const planeta = new THREE.Group();
    scene.add(planeta);
    planeta.rotation.z = 0.18;

    // Esfera oceano translúcida + atmosfera
    const oceano = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 48, 48),
      new THREE.MeshPhongMaterial({ color: 0x0b3d66, transparent: true, opacity: 0.88, shininess: 60 }),
    );
    planeta.add(oceano);
    const atmosfera = new THREE.Mesh(
      new THREE.SphereGeometry(2.32, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.1, side: THREE.BackSide }),
    );
    planeta.add(atmosfera);

    // Continentes como pontos de luz (aglomerados), Brasil em destaque
    const posicoes: number[] = [];
    const cores: number[] = [];
    const corTerra = new THREE.Color(0x34d399);
    const corBrasil = new THREE.Color(0xfbbf24);
    const centros: Array<[number, number, number, boolean]> = [
      // lat, lng, raio angular, destaque
      [-14, -52, 0.34, true], [-22, -48, 0.2, true], [-5, -62, 0.24, true],
      [38, -97, 0.42, false], [55, -105, 0.34, false], [22, -102, 0.2, false],
      [8, 20, 0.4, false], [-18, 25, 0.3, false], [50, 15, 0.3, false],
      [55, 80, 0.5, false], [32, 112, 0.34, false], [21, 78, 0.24, false],
      [-25, 134, 0.28, false], [64, -18, 0.14, false], [-35, -65, 0.22, false],
    ];
    const paraVetor = (lat: number, lng: number, r: number) => {
      const phi = ((90 - lat) * Math.PI) / 180;
      const theta = ((lng + 180) * Math.PI) / 180;
      return new THREE.Vector3(
        -r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta),
      );
    };
    for (const [lat, lng, raio, destaque] of centros) {
      const n = Math.round(raio * 900);
      for (let i = 0; i < n; i++) {
        const dLat = (Math.random() + Math.random() - 1) * raio * 57;
        const dLng = (Math.random() + Math.random() - 1) * raio * 57;
        const v = paraVetor(lat + dLat, lng + dLng, 2.17);
        posicoes.push(v.x, v.y, v.z);
        const c = destaque ? corBrasil : corTerra;
        cores.push(c.r, c.g, c.b);
      }
    }
    const geoPontos = new THREE.BufferGeometry();
    geoPontos.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
    geoPontos.setAttribute("color", new THREE.Float32BufferAttribute(cores, 3));
    planeta.add(new THREE.Points(geoPontos, new THREE.PointsMaterial({
      size: 0.035, vertexColors: true, transparent: true, opacity: 0.95,
    })));

    // Grade lat/lng
    const grade = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.SphereGeometry(2.16, 24, 16)),
      new THREE.LineBasicMaterial({ color: 0x155e75, transparent: true, opacity: 0.28 }),
    );
    planeta.add(grade);

    // Nós de cidade (Souto Soares em destaque)
    const nos: THREE.Vector3[] = [];
    const cidades: Array<[number, number]> = [[-12.09, -41.64], [-23.5, -46.6], [-15.8, -47.9], [-3.1, -60], [-30, -51.2]];
    for (const [lat, lng] of cidades) {
      const v = paraVetor(lat, lng, 2.2);
      nos.push(v);
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfde68a }),
      );
      led.position.copy(v);
      planeta.add(led);
    }

    scene.add(new THREE.AmbientLight(0x88ccff, 0.9));
    const sol = new THREE.DirectionalLight(0xffffff, 2.2);
    sol.position.set(5, 3, 4);
    scene.add(sol);

    // Estrelas
    const estrelas: number[] = [];
    for (let i = 0; i < gfx.estrelas; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 8);
      estrelas.push(v.x, v.y, v.z);
    }
    const geoEstrelas = new THREE.BufferGeometry();
    geoEstrelas.setAttribute("position", new THREE.Float32BufferAttribute(estrelas, 3));
    scene.add(new THREE.Points(geoEstrelas, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.05, transparent: true, opacity: 0.8 })));

    // Satélites com painéis solares + anéis de órbita + feixes/pacotes
    type Sat = { grupo: THREE.Group; raio: number; velocidade: number; fase: number; inclinacao: number; led: THREE.Mesh; feixe: THREE.Line; pacote: THREE.Mesh; alvo: THREE.Vector3 };
    const satelites: Sat[] = [];
    const configs = [
      { raio: 3.15, velocidade: 0.32, fase: 0.4, inclinacao: 0.5, cor: 0x22d3ee },
      { raio: 3.55, velocidade: -0.22, fase: 2.6, inclinacao: -0.35, cor: 0xa78bfa },
      { raio: 2.85, velocidade: 0.42, fase: 4.4, inclinacao: 0.9, cor: 0x34d399 },
    ];
    configs.slice(0, gfx.satelites).forEach((cfg, i) => {
      const anelPontos: THREE.Vector3[] = [];
      for (let a = 0; a <= 64; a++) {
        const t = (a / 64) * Math.PI * 2;
        anelPontos.push(new THREE.Vector3(Math.cos(t) * cfg.raio, 0, Math.sin(t) * cfg.raio));
      }
      const anel = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(anelPontos),
        new THREE.LineBasicMaterial({ color: cfg.cor, transparent: true, opacity: 0.35 }),
      );
      anel.rotation.x = cfg.inclinacao;
      scene.add(anel);

      const grupo = new THREE.Group();
      const corpo = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 0.24),
        new THREE.MeshPhongMaterial({ color: 0xe2e8f0, shininess: 80 }),
      );
      grupo.add(corpo);
      const painelMat = new THREE.MeshPhongMaterial({ color: 0x1d4ed8, emissive: 0x0a2a7a, shininess: 90 });
      for (const lado of [-1, 1]) {
        const painel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.18), painelMat);
        painel.position.x = lado * 0.32;
        grupo.add(painel);
      }
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), new THREE.MeshBasicMaterial({ color: cfg.cor }));
      led.position.y = 0.12;
      grupo.add(led);
      grupo.scale.setScalar(gfx.satelites >= 3 ? 1.6 : 1.25);
      scene.add(grupo);

      const alvo = nos[i % nos.length].clone();
      const feixeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), alvo]);
      const feixe = new THREE.Line(feixeGeo, new THREE.LineBasicMaterial({ color: cfg.cor, transparent: true, opacity: 0.45 }));
      scene.add(feixe);
      const pacote = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      scene.add(pacote);
      satelites.push({ grupo, ...cfg, led, feixe, pacote, alvo });
    });

    function redimensionar() {
      const largura = container?.clientWidth || 1;
      const altura = container?.clientHeight || 1;
      renderer.setSize(largura, altura);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
      // Planeta deslocado pra esquerda no desktop, centrado atrás do card no mobile
      planeta.position.x = largura > 900 ? -1.5 : 0;
      planeta.position.y = largura > 900 ? 0.1 : 1.75;
      planeta.scale.setScalar(largura > 900 ? 1 : 0.82);
      camera.position.z = largura > 900 ? 7.2 : 8.4;
    }
    redimensionar();
    const observador = new ResizeObserver(redimensionar);
    observador.observe(container);

    let quadro = 0;
    let visivel = true;
    const inter = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; });
    inter.observe(container);
    const relogio = new THREE.Clock();

    function desenhar() {
      const t = relogio.getElapsedTime();
      planeta.rotation.y = -0.85 + t * 0.045;
      for (const sat of satelites) {
        const angulo = sat.fase + t * sat.velocidade;
        const pos = new THREE.Vector3(Math.cos(angulo) * sat.raio, 0, Math.sin(angulo) * sat.raio);
        pos.applyAxisAngle(new THREE.Vector3(1, 0, 0), sat.inclinacao);
        pos.x += planeta.position.x;
        pos.y += planeta.position.y;
        sat.grupo.position.copy(pos);
        sat.grupo.lookAt(planeta.position);
        sat.led.visible = Math.sin(t * 4 + sat.fase) > -0.2;
        const alvoMundo = sat.alvo.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), planeta.rotation.y);
        alvoMundo.applyAxisAngle(new THREE.Vector3(0, 0, 1), planeta.rotation.z);
        alvoMundo.add(planeta.position);
        const posAttr = sat.feixe.geometry.getAttribute("position") as THREE.BufferAttribute;
        posAttr.setXYZ(0, pos.x, pos.y, pos.z);
        posAttr.setXYZ(1, alvoMundo.x, alvoMundo.y, alvoMundo.z);
        posAttr.needsUpdate = true;
        const progresso = (t * 0.45 + sat.fase) % 1;
        sat.pacote.position.lerpVectors(pos, alvoMundo, progresso);
        const escala = 0.7 + Math.sin(progresso * Math.PI) * 0.8;
        sat.pacote.scale.setScalar(escala);
      }
      renderer.render(scene, camera);
    }

    if (reduzido) {
      desenhar();
    } else {
      const loop = () => {
        quadro = requestAnimationFrame(loop);
        if (visivel && !document.hidden) desenhar();
      };
      loop();
    }

    return () => {
      cancelAnimationFrame(quadro);
      observador.disconnect();
      inter.disconnect();
      renderer.dispose();
      container.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const mat = obj.material as THREE.Material | THREE.Material[];
          (Array.isArray(mat) ? mat : [mat]).forEach((m) => m.dispose());
        }
      });
    };
  }, []);

  return (
    <div className="planeta-cadastro" ref={ref} aria-hidden="true">
      <span className="telemetria t1">🛰 clima · GFS</span>
      <span className="telemetria t2">🌊 mar · ondas/SST</span>
      <span className="telemetria t3">🚨 alertas oficiais</span>
      <span className="telemetria t4">🎓 escolas conectadas</span>
    </div>
  );
}
