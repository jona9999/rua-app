import { useLocation } from "wouter";
import { Home, Bot, Plus, CircleUserRound, Rss } from "lucide-react";

/** Navegação principal: 4 destinos + ação central de denunciar. */
export default function BottomNav() {
  const [location, setLocation] = useLocation();
  const item = (path: string, label: string, Icon: typeof Home) => {
    const ativo = location === path || (path !== "/" && location.startsWith(path));
    return (
      <button key={path} onClick={() => setLocation(path)} aria-current={ativo ? "page" : undefined}
        className={`bn-item ${ativo ? "ativo" : ""}`} data-testid={`nav-${label.toLowerCase()}`}>
        <Icon aria-hidden /><span>{label}</span>
      </button>
    );
  };
  return (
    <nav className="bn" data-testid="bottom-nav" aria-label="Navegação principal">
      {item("/", "Início", Home)}
      {item("/feed", "Feed", Rss)}
      <button className="bn-criar" aria-label="Nova publicação"
        onClick={() => window.dispatchEvent(new CustomEvent("openComposer"))} data-testid="nav-denunciar">
        <Plus aria-hidden />
      </button>
      <button className="bn-item" onClick={() => window.dispatchEvent(new CustomEvent("openJarvis"))} data-testid="nav-jarvis">
        <Bot aria-hidden /><span>JARVIS</span>
      </button>
      {item("/perfil", "Perfil", CircleUserRound)}
    </nav>
  );
}
