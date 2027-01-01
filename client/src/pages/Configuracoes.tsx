/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Configuracoes.tsx
 * O que é: Configurações: tema, idioma, gráficos, editar perfil, trocar senha, privacidade.
 * ⚠️ CUIDADO: tema/idioma precisam salvar e reaplicar ao abrir.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
import Idioma from "@/components/Idioma";
import { AcessibilidadeConfig } from "@/components/AcessibilidadeTutorial";
import ClimaLocal, { BotaoMuse } from "@/components/ClimaLocalMuse";
export default function Configuracoes() {
  const [me, setMe] = useState<any>(null);
  const [bio, setBio] = useState(""); const [cidade, setCidade] = useState(""); const [bairro, setBairro] = useState("");
  const [atual, setAtual] = useState(""); const [nova, setNova] = useState(""); const [msg, setMsg] = useState("");
  const [priv, setPriv] = useState(() => { try { return JSON.parse(localStorage.getItem("rua-privacidade") ?? "{}"); } catch { return {}; } });
  useEffect(() => { fetch("/api/me", { credentials: "include" }).then((r) => r.json()).then((u) => { setMe(u); setBio(u.bio ?? ""); setCidade(u.cidade ?? ""); setBairro(u.bairro ?? ""); }).catch(() => {}); }, []);
  const salvarPerfil = async () => { const r = await fetch("/api/perfil", { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bio, cidade, bairro }) }); setMsg(r.ok ? "Perfil salvo ✅" : "Erro ao salvar perfil"); };
  const trocarSenha = async () => { const r = await fetch("/api/conta/senha", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ atual, nova }) }); setMsg(r.ok ? "Senha trocada ✅" : "Senha atual errada ou nova curta demais"); if (r.ok) { setAtual(""); setNova(""); } };
  const togglePriv = (k: string) => { const v = { ...priv, [k]: !priv[k] }; setPriv(v); localStorage.setItem("rua-privacidade", JSON.stringify(v)); };
  const sair = async () => { await fetch("/api/logout", { method: "POST", credentials: "include" }); location.href = "/cadastro"; };
  return (
    <main className="bug-aba">
      <h1>Configurações</h1>
      {me && <p>Conta: <b>@{me.username}</b></p>}
      <AcessibilidadeConfig />
      <section><h2>Aparência e idioma</h2><Idioma /></section>
      <section><h2>Editar perfil</h2>
        <label>Bio<textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={280} /></label>
        <label>Cidade<input value={cidade} onChange={(e) => setCidade(e.target.value)} /></label>
        <label>Bairro<input value={bairro} onChange={(e) => setBairro(e.target.value)} /></label>
        <button onClick={salvarPerfil}>Salvar perfil</button>
      </section>
      <section><h2>Conta e segurança</h2>
        <label>Senha atual<input type="password" value={atual} onChange={(e) => setAtual(e.target.value)} /></label>
        <label>Nova senha<input type="password" value={nova} onChange={(e) => setNova(e.target.value)} /></label>
        <button onClick={trocarSenha}>Trocar senha</button>
        <button onClick={sair}>Sair da conta</button>
      </section>
      <section><h2>Privacidade</h2>
        {[["localizacao", "Mostrar minha cidade no perfil"], ["online", "Mostrar quando estou online"], ["mensagens", "Permitir mensagens de qualquer pessoa"], ["alertas", "Receber alertas da minha região"]].map(([k, rotulo]) => (
          <label key={k} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0" }}>{rotulo}<input type="checkbox" checked={!!priv[k]} onChange={() => togglePriv(k)} /></label>
        ))}
        <button onClick={() => { Object.keys(localStorage).filter((k) => k.startsWith("rua-") || k.startsWith("rua_")).forEach((k) => localStorage.removeItem(k)); setMsg("Memória local apagada ✅"); }}>Apagar memória deste aparelho</button>
      </section>
      <section><h2>Alertas no WhatsApp, Instagram e Facebook</h2>
        <p>Quer receber alerta da R.U.A. fora do app? Marque onde aceita receber (opt-in). <b>Honesto:</b> o envio automático só liga com conta oficial e API aprovada da Meta (WhatsApp Business/Instagram/Facebook) — sem isso, ninguém finge que mandou. Sua escolha fica salva neste aparelho e vale quando a conta oficial for aprovada.</p>
        {["WhatsApp","Instagram","Facebook"].map((canal)=>(<label key={canal} style={{display:"block"}}><input type="checkbox" defaultChecked={localStorage.getItem(`rua-optin-${canal}`)==="1"} onChange={(e)=>localStorage.setItem(`rua-optin-${canal}`,e.target.checked?"1":"0")} /> Aceito alertas de clima, desastres e risco no {canal} (com link da R.U.A.)</label>))}
        <p><a href="https://www.instagram.com/r.u.a.a.i" target="_blank" rel="noreferrer">Seguir @r.u.a.a.i no Instagram →</a> · Alertas oficiais continuam: Defesa Civil 199 · SAMU 192</p>
      </section>
      <section><h2>Clima local e Muse</h2><ClimaLocal /><BotaoMuse /></section>
      <section><h2>Ajuda</h2><button onClick={() => window.dispatchEvent(new CustomEvent("openTutorial"))}>▶ Tutorial da R.U.A.</button><br /><a href="/reportar-bug">Reportar bug →</a><br /><a href="/apresentacao">Apresentação da R.U.A. →</a></section>
      {msg && <p>{msg}</p>}
      <a href="/feed">← Voltar pro feed</a>
    </main>
  );
}
