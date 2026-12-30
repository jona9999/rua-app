/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/PostCard.tsx
 * O que é: Cartão de publicação da comunidade.
 * ✅ PODE ALTERAR visual.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, MapPin, Clock, ChevronDown, ChevronUp, Flame, Zap } from "lucide-react";
import type { Post } from "@shared/schema";

interface PostCardProps {
  post: Post;
}

const categoryColors: Record<string, string> = {
  buraco: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  "iluminação": "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  saneamento: "bg-red-500/20 text-red-300 border-red-500/30",
  "trânsito": "bg-purple-500/20 text-purple-300 border-purple-500/30",
  enchente: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  "incêndio": "bg-rose-500/20 text-rose-300 border-rose-500/30",
  "segurança": "bg-red-500/20 text-red-300 border-red-500/30",
  "meio ambiente": "bg-green-500/20 text-green-300 border-green-500/30",
  infraestrutura: "bg-gray-500/20 text-gray-300 border-gray-500/30",
  "saúde pública": "bg-teal-500/20 text-teal-300 border-teal-500/30",
  outro: "bg-muted text-muted-foreground border-border",
};

const gravityConfig: Record<string, { label: string; className: string; icon: any }> = {
  critica: {
    label: "Crítica",
    className: "border-red-500/60 text-red-400 bg-red-500/15 animate-pulse",
    icon: Flame,
  },
  alta: {
    label: "Alta",
    className: "border-orange-500/50 text-orange-400 bg-orange-500/10",
    icon: Zap,
  },
  normal: {
    label: "",
    className: "",
    icon: null,
  },
};

function formatTimeAgo(date: string | Date): string {
  const now = new Date();
  const then = new Date(date);
  const diff = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (diff < 60) return "agora mesmo";
  if (diff < 3600) return `${Math.floor(diff / 60)}min atrás`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h atrás`;
  return `${Math.floor(diff / 86400)}d atrás`;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

export default function PostCard({ post }: PostCardProps) {
  const [expanded, setExpanded] = useState(false);
  const catColor = categoryColors[post.category ?? "outro"] ?? categoryColors["outro"];
  const gravity = post.gravity ?? "normal";
  const gravCfg = gravityConfig[gravity] ?? gravityConfig["normal"];
  const GravIcon = gravCfg.icon;

  return (
    <Card
      className={`glass-card hover-elevate transition-all duration-200 cursor-pointer ${gravity === "critica" ? "border-red-500/30" : ""}`}
      data-testid={`card-post-${post.id}`}
      onClick={() => setExpanded((v) => !v)}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div
            className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold bg-destructive/20 text-destructive"
            data-testid={`avatar-author-${post.id}`}
          >
            {getInitials(post.author)}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-semibold text-sm text-foreground" data-testid={`text-author-${post.id}`}>
                {post.author}
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                <Badge
                  variant="outline"
                  className="text-xs px-2 py-0 border-destructive/40 text-destructive bg-destructive/10"
                  data-testid={`badge-type-${post.id}`}
                >
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  Denúncia
                </Badge>

                {gravity !== "normal" && (
                  <Badge
                    variant="outline"
                    className={`text-xs px-2 py-0 ${gravCfg.className}`}
                    data-testid={`badge-gravity-${post.id}`}
                  >
                    {GravIcon && <GravIcon className="w-3 h-3 mr-1" />}
                    {gravCfg.label}
                  </Badge>
                )}

                {post.category && (
                  <Badge
                    variant="outline"
                    className={`text-xs px-2 py-0 ${catColor}`}
                    data-testid={`badge-category-${post.id}`}
                  >
                    {post.category}
                  </Badge>
                )}
              </div>
            </div>

            <h3 className="font-semibold text-foreground text-sm leading-snug mb-1" data-testid={`text-title-${post.id}`}>
              {post.title}
            </h3>

            <p
              className={`text-muted-foreground text-xs leading-relaxed ${expanded ? "" : "line-clamp-2"}`}
              data-testid={`text-description-${post.id}`}
            >
              {post.description}
            </p>

            <div className="flex items-center justify-between mt-2 flex-wrap gap-2">
              <div className="flex items-center gap-3">
                {post.lat && post.lng && (
                  <span className="flex items-center gap-1 text-xs text-primary/70">
                    <MapPin className="w-3 h-3" />
                    {post.neighborhood ?? "Localizado"}
                  </span>
                )}
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {formatTimeAgo(post.createdAt)}
                </span>
              </div>
            </div>
          </div>

          <Button
            size="icon"
            variant="ghost"
            className="flex-shrink-0 h-6 w-6 text-muted-foreground"
            data-testid={`button-expand-${post.id}`}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
          >
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
