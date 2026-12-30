/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/Leaderboard.tsx
 * O que é: Ranking de pontos de quem ajuda/denuncia validado.
 * ⚠️ CUIDADO: ponto só por denúncia validada pelo admin.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Star, Crown } from "lucide-react";
import type { RankingEntry } from "@shared/schema";

const medalColors = [
  "text-yellow-400",
  "text-slate-300",
  "text-amber-600",
];

const medalIcons = [
  <Crown className="w-4 h-4 text-yellow-400" />,
  <Trophy className="w-4 h-4 text-slate-300" />,
  <Trophy className="w-4 h-4 text-amber-600" />,
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

export default function Leaderboard() {
  const { data: ranking, isLoading } = useQuery<RankingEntry[]>({
    queryKey: ["/api/ranking"],
  });

  return (
    <Card className="glass-card glow-primary">
      <CardHeader className="pb-3 pt-4 px-4">
        <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Star className="w-4 h-4 text-primary" />
          Ranking da Comunidade
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-2">
        {isLoading ? (
          <>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton className="h-8 w-8 rounded-full bg-muted/70" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-3 w-24 bg-muted/70" />
                  <Skeleton className="h-2 w-16 bg-muted/70" />
                </div>
              </div>
            ))}
          </>
        ) : !ranking?.length ? (
          <p className="text-xs text-muted-foreground text-center py-2">Nenhum dado ainda</p>
        ) : (
          ranking.map((entry, i) => (
            <div
              key={entry.author}
              className="flex items-center gap-2 p-2 rounded-md hover:bg-accent/50 transition-colors"
              data-testid={`ranking-entry-${i}`}
            >
              <div className="w-6 text-center flex-shrink-0">
                {i < 3 ? (
                  medalIcons[i]
                ) : (
                  <span className="text-xs text-muted-foreground font-bold">{i + 1}</span>
                )}
              </div>

              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                  i === 0
                    ? "bg-yellow-400/20 text-yellow-400"
                    : i === 1
                    ? "bg-slate-300/20 text-slate-300"
                    : i === 2
                    ? "bg-amber-600/20 text-amber-500"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {getInitials(entry.author)}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground truncate" data-testid={`text-rank-author-${i}`}>
                  {entry.author}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {entry.postCount} {entry.postCount === 1 ? "post" : "posts"}
                </p>
              </div>

              <div className="text-right flex-shrink-0">
                <p className={`text-sm font-bold ${i < 3 ? medalColors[i] : "text-primary"}`} data-testid={`text-rank-points-${i}`}>
                  {entry.points}
                </p>
                <p className="text-[10px] text-muted-foreground">pts</p>
              </div>
            </div>
          ))
        )}

        <div className="mt-3 pt-3 border-t border-border">
          <p className="text-[10px] text-muted-foreground text-center">
            Normal = 15 pts · Alta = 20 pts · Crítica = 30 pts
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
