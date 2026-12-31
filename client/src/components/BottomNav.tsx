/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/BottomNav.tsx
 * O que é: Navegação inferior com botão + central hexagonal de publicar.
 * ✅ PODE ALTERAR ícones/rótulos; ⚠️ manter área de toque grande no celular.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useLocation } from "wouter";
import { Home, Newspaper, Plus, CircleUserRound, MessageSquareText, Sprout } from "lucide-react";

/** Navegação principal no visual da referência: Início, Feed, + hexagonal, Bate-papo, Perfil. */
export default function BottomNav() {
  const [location, setLocation] = useLocation();
  const item = (path: string, label: string, Icon: typeof Home) => {
    const ativo = location === path || (path !== "/" && location.startsWith(path));
    return (
      <button key={path} onClick={() => setLocation(path)} aria-current={ativo ? "page" : undefined}
        className={`bn-item ${ativo ? "ativo" : ""}`} data-testid={`nav-${label.toLowerCase()}`}>
        <span className="hex-ico"><Icon aria-hidden /></span><span>{label}</span>
      </button>
    );
  };
  return (
    <nav className="bn" data-testid="bottom-nav" aria-label="Navegação principal">
      {item("/", "Início", Home)}
      {item("/feed", "Feed", Newspaper)}
      <button className="bn-criar" aria-label="Nova publicação"
        onClick={() => window.dispatchEvent(new CustomEvent("openComposer"))} data-testid="nav-denunciar">
        <Plus aria-hidden />
      </button>
      {item("/agro", "Agro", Sprout)}
      {item("/batepapo", "Bate-papo", MessageSquareText)}
      {item("/perfil", "Perfil", CircleUserRound)}
    </nav>
  );
}
