/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/Composer.tsx
 * O que é: Criar publicação: texto, categoria, local, foto/vídeo, aviso de conteúdo sensível.
 * ⚠️ CUIDADO: validação de arquivo também existe no servidor.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, MapPin, ShieldAlert, X } from "lucide-react";
import { arquivoParaBase64, useMe } from "@/lib/sessao";

/** Compositor de publicação: texto, categoria, local, foto/vídeo, aviso sensível. */
export default function Composer() {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("comunidade");
  const [local, setLocal] = useState("");
  const [altText, setAltText] = useState("");
  const [sensivel, setSensivel] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [, navigate] = useLocation();
  const { data: me } = useMe();
  const qc = useQueryClient();

  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener("openComposer", abrir);
    return () => window.removeEventListener("openComposer", abrir);
  }, []);

  useEffect(() => {
    if (!arquivo) { setPreview(null); return; }
    const url = URL.createObjectURL(arquivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  if (!aberto) return null;

  async function publicar() {
    setErro(""); setAviso("");
    if (!me) { navigate("/cadastro"); return; }
    setEnviando(true);
    try {
      const corpo: Record<string, unknown> = { texto, categoria, local: local || null, altText: altText || null, sensivel };
      if (arquivo) {
        corpo.midiaBase64 = await arquivoParaBase64(arquivo);
        corpo.midiaMime = arquivo.type;
      }
      const r = await fetch("/api/publicacoes", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo),
      });
      const dados = await r.json();
      if (!r.ok) throw new Error(dados.error || "Erro ao publicar");
      setAviso(dados.aviso || "Publicado!");
      setTexto(""); setArquivo(null); setSensivel(false); setAltText("");
      qc.invalidateQueries({ queryKey: ["/api/feed"] });
      qc.invalidateQueries({ queryKey: ["/api/minhas-publicacoes"] });
      setTimeout(() => setAberto(false), 1400);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao publicar");
    } finally { setEnviando(false); }
  }

  return (
    <div className="composer-fundo" role="dialog" aria-modal="true" aria-label="Nova publicação">
      <div className="composer">
        <header>
          <h2>Nova publicação</h2>
          <button onClick={() => setAberto(false)} aria-label="Fechar"><X aria-hidden /></button>
        </header>
        {!me && <p className="composer-erro">Você precisa entrar para publicar. <button onClick={() => navigate("/cadastro")}>Entrar / criar conta</button></p>}
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={2000}
          placeholder="O que está acontecendo na sua cidade?" aria-label="Texto da publicação" />
        <div className="composer-linha">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoria">
            <option value="comunidade">Comunidade</option>
            <option value="infraestrutura">Infraestrutura</option>
            <option value="clima">Clima</option>
            <option value="desastres">Desastre natural</option>
            <option value="politica">Política</option>
          </select>
          <label className="composer-local"><MapPin aria-hidden />
            <input value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Bairro / cidade" aria-label="Local" />
          </label>
        </div>
        {preview && (
          <div className="composer-preview">
            {arquivo?.type.startsWith("video")
              ? <video src={preview} controls />
              : <img src={preview} alt={altText || "Prévia da imagem"} />}
            <button onClick={() => setArquivo(null)}>Remover mídia</button>
            <input value={altText} onChange={(e) => setAltText(e.target.value)}
              placeholder="Descreva a mídia (acessibilidade)" aria-label="Texto alternativo" />
          </div>
        )}
        <div className="composer-linha">
          <button className="composer-midia" onClick={() => inputRef.current?.click()}>
            <ImagePlus aria-hidden /> Foto ou vídeo
          </button>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            hidden onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} aria-label="Enviar foto ou vídeo" />
          <label className="composer-sensivel">
            <input type="checkbox" checked={sensivel} onChange={(e) => setSensivel(e.target.checked)} />
            <ShieldAlert aria-hidden /> Conteúdo sensível (imagem forte)
          </label>
        </div>
        <p className="composer-nota">
          Ao publicar você aceita as <a href="/perfil#diretrizes">diretrizes</a>: sem nudez, gore gratuito,
          ódio, ameaça ou spam. Conteúdo sinalizado vai pra revisão antes de ficar público.
        </p>
        {erro && <p className="composer-erro" role="alert">{erro}</p>}
        {aviso && <p className="composer-ok" role="status">{aviso}</p>}
        <button className="composer-publicar" onClick={publicar} disabled={enviando || texto.trim().length < 2}>
          {enviando ? "Publicando…" : "Publicar"}
        </button>
      </div>
    </div>
  );
}
