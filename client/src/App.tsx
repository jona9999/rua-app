/**
 * EXPLICAÇÃO DIDÁTICA — client/src/App.tsx
 * O que é: Mapa de rotas do app: cada endereço (/feed, /agro...) aponta pra uma página; sem login cai no cadastro.
 * ⚠️ CUIDADO: mexer em rota quebra link salvo; rota nova = importar página + adicionar <Route>.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { Switch, Route, useLocation } from "wouter";
import { useEffect } from "react";
import { useMe } from "@/lib/sessao";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import Home from "@/pages/Home";
import Cadastro from "@/pages/Cadastro";
import Comunidade from "@/pages/Comunidade";
import Grupos from "@/pages/Grupos";
import Apresentacao from "@/pages/Apresentacao";
import Guincho from "@/pages/Guincho";
import Feed from "@/pages/Feed";
import Perfil from "@/pages/Perfil";
import BatePapo from "@/pages/BatePapo";
import Comunidades from "@/pages/Comunidades";
import Denuncias from "@/pages/Denuncias";
import Agro from "@/pages/Agro";
import Composer from "@/components/Composer";
import JarvisAssistant from "@/components/JarvisAssistant";
import ReportarBug from "@/pages/ReportarBug";
import RiscoGuerras from "@/pages/RiscoGuerras";
import Configuracoes from "@/pages/Configuracoes";
import Oportunidades from "@/pages/Oportunidades";
import TutorialEAcessibilidade from "@/components/AcessibilidadeTutorial";

function Router() {
  const { data: me, isLoading } = useMe();
  const [local, navegar] = useLocation();
  useEffect(() => {
    if (!isLoading && !me && local !== "/cadastro") navegar("/cadastro");
  }, [isLoading, me, local, navegar]);
  if (isLoading) return <main style={{ padding: 32 }}>Carregando a R.U.A.…</main>;
  if (!me && local !== "/cadastro") return null;
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/cadastro" component={Cadastro} />
      <Route path="/comunidade" component={Comunidade} />
      <Route path="/grupos" component={Grupos} />
      <Route path="/apresentacao" component={Apresentacao} />
      <Route path="/guincho" component={Guincho} />
      <Route path="/feed" component={Feed} />
      <Route path="/perfil" component={Perfil} />
      <Route path="/batepapo" component={BatePapo} />
      <Route path="/comunidades" component={Comunidades} />
      <Route path="/comunidades/:id" component={Comunidades} />
      <Route path="/denuncias" component={Denuncias} />
      <Route path="/agro" component={Agro} />
      <Route path="/reportar-bug" component={ReportarBug} />
      <Route path="/risco-guerras" component={RiscoGuerras} />
      <Route path="/configuracoes" component={Configuracoes} />
      <Route path="/oportunidades" component={Oportunidades} />
      <Route>
        <div className="flex items-center justify-center min-h-screen text-muted-foreground">
          <p>Página não encontrada</p>
        </div>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
      <a className="skip-link" href="#conteudo">Pular pro conteúdo</a>
      <TutorialEAcessibilidade />
      <JarvisAssistant />
      <Composer />
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
