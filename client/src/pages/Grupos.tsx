/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Grupos.tsx
 * O que é: Grupos sociais (legado/complemento do bate-papo).
 * ✅ PODE ALTERAR visual.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Grid3X3, Users, ArrowRight, Zap } from "lucide-react";
import BottomNav from "@/components/BottomNav";

interface Grupo {
  id: string;
  nome: string;
  descricao: string;
  emoji: string;
  cor: string;
  membros: number;
}

export default function Grupos() {
  const [, setLocation] = useLocation();

  const { data: grupos, isLoading } = useQuery<Grupo[]>({
    queryKey: ["/api/social/grupos"],
  });

  function goToGroup(id: string) {
    setLocation(`/comunidade?grupo=${id}`);
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-lg">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
            <Grid3X3 className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-base font-bold text-foreground leading-none">Grupos</h1>
            <p className="text-[10px] text-muted-foreground">Conecte-se com sua comunidade</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-5">
        {/* Banner */}
        <div className="glass-card rounded-2xl p-5 mb-6 bg-gradient-to-br from-emerald-950/40 to-blue-950/40 border-emerald-500/20">
          <div className="flex items-center gap-3 mb-2">
            <Zap className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold text-foreground">Grupos da Cidade</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Participe de grupos temáticos, compartilhe informações e ajude a construir uma Souto Soares mais segura e organizada.
          </p>
        </div>

        {/* Grid de grupos */}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[...Array(8)].map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl bg-muted/40" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {grupos?.map((grupo) => (
              <button
                key={grupo.id}
                onClick={() => goToGroup(grupo.id)}
                className="glass-card rounded-2xl p-4 text-left hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 group flex flex-col gap-3"
                data-testid={`card-grupo-${grupo.id}`}
                style={{ borderColor: grupo.cor + "40" }}
              >
                {/* Emoji e badge */}
                <div className="flex items-start justify-between">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-lg"
                    style={{ backgroundColor: grupo.cor + "22", border: `1.5px solid ${grupo.cor}44` }}
                  >
                    {grupo.emoji}
                  </div>
                  <div
                    className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                    style={{ backgroundColor: grupo.cor + "22", color: grupo.cor }}
                  >
                    ATIVO
                  </div>
                </div>

                {/* Info */}
                <div>
                  <h3 className="font-bold text-sm text-foreground leading-tight mb-1">{grupo.nome}</h3>
                  <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">{grupo.descricao}</p>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between mt-auto">
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Users className="w-3 h-3" />
                    {grupo.membros.toLocaleString("pt-BR")} membros
                  </span>
                  <ArrowRight
                    className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform"
                    style={{ color: grupo.cor }}
                  />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
