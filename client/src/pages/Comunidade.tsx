/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Comunidade.tsx
 * O que é: Comunidade geral: publicações da cidade e ranking.
 * ✅ PODE ALTERAR textos.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Heart, MessageCircle, Send, ImageIcon, Video, X, Users,
  Plus, ChevronDown, ChevronUp, Clock, Zap, Radio
} from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { getSocket } from "@/lib/socket";
import { BotFeedCard, type FeedItem, type SocialFeedItem } from "@/components/FeedItemCard";

interface Grupo { id: string; nome: string; descricao: string; emoji: string; cor: string; membros: number; }
interface SocialPost extends SocialFeedItem {}
interface Comentario { id: string; postId: string; autor: string; texto: string; createdAt: string; }

function timeAgo(dateStr: string) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function getInitials(name: string) {
  return name.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();
}

const AVATAR_COLORS = [
  "bg-violet-500/30 text-violet-300",
  "bg-emerald-500/30 text-emerald-300",
  "bg-orange-500/30 text-orange-300",
  "bg-pink-500/30 text-pink-300",
  "bg-cyan-500/30 text-cyan-300",
  "bg-yellow-500/30 text-yellow-300",
  "bg-red-500/30 text-red-300",
  "bg-blue-500/30 text-blue-300",
];

function avatarColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h];
}

// ─── Comment Section ──────────────────────────────────
function CommentSection({ postId }: { postId: string }) {
  const [authorName, setAuthorName] = useState(() => localStorage.getItem("rua_nome") || "");
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const { data: comentarios, isLoading } = useQuery<Comentario[]>({
    queryKey: ["/api/social/comentarios", postId],
  });

  const mutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/social/comentarios", { postId, autor: authorName, texto: text }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social/comentarios", postId] });
      queryClient.invalidateQueries({ queryKey: ["/api/social/posts"] });
      setText("");
      if (authorName) localStorage.setItem("rua_nome", authorName);
    },
  });

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [comentarios]);

  return (
    <div className="mt-3 pt-3 border-t border-border/40 space-y-3">
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-8 w-full rounded-lg bg-muted/40" />)}
        </div>
      ) : comentarios?.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-1">Seja o primeiro a comentar!</p>
      ) : (
        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {comentarios?.map((c) => (
            <div key={c.id} className="flex gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${avatarColor(c.autor)}`}>
                {getInitials(c.autor)}
              </div>
              <div className="flex-1 bg-muted/30 rounded-xl px-3 py-2">
                <span className="text-xs font-semibold text-foreground mr-2">{c.autor}</span>
                <span className="text-xs text-muted-foreground">{c.texto}</span>
                <p className="text-[9px] text-muted-foreground/50 mt-0.5">{timeAgo(c.createdAt)}</p>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>
      )}

      {/* Add comment */}
      <div className="space-y-2">
        {!authorName && (
          <Input
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Seu nome"
            className="h-8 text-xs bg-muted/40 border-border/50"
          />
        )}
        <div className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && authorName && text && mutation.mutate()}
            placeholder="Escreva um comentário..."
            className="flex-1 h-8 text-xs bg-muted/40 border-border/50"
          />
          <Button
            size="icon"
            className="h-8 w-8 bg-primary/20 text-primary hover:bg-primary/30 flex-shrink-0"
            onClick={() => mutation.mutate()}
            disabled={!authorName || !text || mutation.isPending}
          >
            <Send className="w-3 h-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Post Card ────────────────────────────────────────
function SocialPostCard({ post }: { post: SocialPost }) {
  const [liked, setLiked] = useState(false);
  const [localLikes, setLocalLikes] = useState(post.likes);
  const [showComments, setShowComments] = useState(false);

  const likeMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/social/posts/${post.id}/like`, {}),
    onSuccess: () => setLocalLikes((v) => v + 1),
  });

  function handleLike() {
    if (liked) return;
    setLiked(true);
    likeMutation.mutate();
  }

  return (
    <div className="glass-card rounded-2xl p-4 space-y-3" data-testid={`card-social-${post.id}`}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${avatarColor(post.autor)}`}>
          {getInitials(post.autor)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">{post.autor}</p>
          <div className="flex items-center gap-2 flex-wrap">
            {post.grupoNome && (
              <span
                className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: (post.grupoCor ?? "#888") + "22", color: post.grupoCor ?? "#888" }}
              >
                {post.grupoEmoji} {post.grupoNome}
              </span>
            )}
            <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
              <Clock className="w-2.5 h-2.5" />
              {timeAgo(post.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{post.conteudo}</p>

      {/* Foto ou vídeo */}
      {post.imagemUrl && (
        <div className="rounded-xl overflow-hidden border border-border/40">
          {post.imagemUrl.startsWith("data:video/") ? (
            <video src={post.imagemUrl} controls className="w-full max-h-72" aria-label="Vídeo da publicação" />
          ) : (
            <img src={post.imagemUrl} alt="Imagem da publicação" className="w-full max-h-72 object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-4 pt-1 border-t border-border/30">
        <button
          onClick={handleLike}
          className={`flex items-center gap-1.5 text-xs transition-all ${liked ? "text-red-400 scale-110" : "text-muted-foreground hover:text-red-400"}`}
          data-testid={`button-like-${post.id}`}
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-current" : ""}`} />
          <span className="font-medium">{localLikes}</span>
        </button>
        <button
          onClick={() => setShowComments((v) => !v)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
          data-testid={`button-comments-${post.id}`}
        >
          <MessageCircle className="w-4 h-4" />
          <span className="font-medium">{post.comentariosCount}</span>
          {showComments ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {showComments && <CommentSection postId={post.id} />}
    </div>
  );
}

// ─── Create Post Form ─────────────────────────────────
function CreatePostForm({ grupos, grupoFiltro }: { grupos: Grupo[]; grupoFiltro: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const [autor, setAutor] = useState(() => localStorage.getItem("rua_nome") || "");
  const [conteudo, setConteudo] = useState("");
  const [grupoId, setGrupoId] = useState<string>(grupoFiltro ?? "");
  const [imagemUrl, setImagemUrl] = useState("");
  const [showImagem, setShowImagem] = useState(false);
  const [mediaName, setMediaName] = useState("");

  const mutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/social/posts", { autor, grupoId: grupoId || null, conteudo, imagemUrl: imagemUrl || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social/posts"] });
      setConteudo(""); setImagemUrl(""); setMediaName(""); setExpanded(false);
      if (autor) localStorage.setItem("rua_nome", autor);
    },
  });

  if (!expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="glass-card rounded-2xl p-4 w-full text-left flex items-center gap-3 hover:border-primary/30 transition-colors"
        data-testid="button-create-post"
      >
        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${autor ? avatarColor(autor) : "bg-muted text-muted-foreground"}`}>
          {autor ? getInitials(autor) : <Plus className="w-4 h-4" />}
        </div>
        <p className="text-sm text-muted-foreground flex-1">O que você quer compartilhar com a comunidade?</p>
        <Plus className="w-4 h-4 text-muted-foreground flex-shrink-0" />
      </button>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-4 space-y-3 border-primary/20">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Zap className="w-4 h-4 text-primary" />
          Nova Publicação
        </h3>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setExpanded(false)}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <Input
        value={autor}
        onChange={(e) => setAutor(e.target.value)}
        placeholder="Seu nome"
        className="bg-muted/40 border-border/50 text-sm"
        data-testid="input-social-autor"
      />

      {/* Seletor de grupo */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setGrupoId("")}
          className={`text-[11px] px-3 py-1 rounded-full border transition-colors ${!grupoId ? "bg-primary/20 border-primary/40 text-primary" : "border-border text-muted-foreground hover:border-border/80"}`}
        >
          Geral
        </button>
        {grupos.map((g) => (
          <button
            key={g.id}
            onClick={() => setGrupoId(g.id)}
            className="text-[11px] px-3 py-1 rounded-full border transition-colors"
            style={grupoId === g.id
              ? { backgroundColor: g.cor + "22", borderColor: g.cor + "60", color: g.cor }
              : { borderColor: "#ffffff20", color: "#888" }}
          >
            {g.emoji} {g.nome}
          </button>
        ))}
      </div>

      <Textarea
        value={conteudo}
        onChange={(e) => setConteudo(e.target.value)}
        placeholder="Escreva sua mensagem, aviso ou informação..."
        className="bg-muted/40 border-border/50 resize-none text-sm min-h-[80px]"
        rows={3}
        data-testid="textarea-social-conteudo"
      />

      {showImagem && (
        <div className="space-y-2">
          <label className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 bg-primary/5 text-xs text-muted-foreground hover:bg-primary/10">
            {imagemUrl ? <><ImageIcon className="h-4 w-4 text-primary" /> {mediaName}</> : <><ImageIcon className="h-4 w-4 text-primary" /> Escolher foto ou <Video className="h-4 w-4 text-primary" /> vídeo</>}
            <input
              type="file"
              accept="image/*,video/*"
              className="sr-only"
              data-testid="input-social-media"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 8 * 1024 * 1024) return;
                const reader = new FileReader();
                reader.onload = () => { setImagemUrl(String(reader.result)); setMediaName(file.name); };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          <Input value={imagemUrl.startsWith("data:") ? "" : imagemUrl} onChange={(e) => setImagemUrl(e.target.value)} placeholder="Ou cole uma URL pública" className="bg-muted/40 border-border/50 text-sm" data-testid="input-imagem-url" />
          <p className="text-[10px] text-muted-foreground">Até 8 MB. A mídia fica vinculada a esta publicação.</p>
        </div>
      )}

      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowImagem((v) => !v)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
        >
          <ImageIcon className="w-4 h-4" />
          {showImagem ? "Remover mídia" : "Adicionar foto ou vídeo"}
        </button>
        <Button
          size="sm"
          onClick={() => mutation.mutate()}
          disabled={!autor || !conteudo || mutation.isPending}
          className="bg-primary/20 text-primary border border-primary/40 hover:bg-primary/30 text-xs"
          data-testid="button-submit-social-post"
        >
          {mutation.isPending ? "Publicando..." : "Publicar"}
          <Send className="w-3 h-3 ml-1" />
        </Button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────
export default function Comunidade() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(location.includes("?") ? location.split("?")[1] : "");
  const grupoParam = searchParams.get("grupo");
  const [grupoFiltro, setGrupoFiltro] = useState<string | null>(grupoParam);
  const [feedFiltro, setFeedFiltro] = useState("todos");
  const [liveCount, setLiveCount] = useState(0);

  const { data: grupos } = useQuery<Grupo[]>({ queryKey: ["/api/social/grupos"] });

  const { data: feed, isLoading } = useQuery<FeedItem[]>({
    queryKey: ["/api/feed", grupoFiltro],
    queryFn: () => {
      const url = grupoFiltro ? `/api/feed?grupo=${grupoFiltro}` : "/api/feed";
      return fetch(url).then((r) => r.json()).then((data) => data.items ?? []);
    },
  });

  // Real-time
  useEffect(() => {
    const socket = getSocket();
    const refreshFeed = () => {
      setLiveCount((count) => count + 1);
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
    };
    socket.on("novo_social_post", refreshFeed);
    socket.on("novo_alerta_bot", refreshFeed);
    socket.on("clima_update", refreshFeed);
    socket.on("global_hazards_update", refreshFeed);
    socket.on("global_weather_update", refreshFeed);
    socket.on("novo_comentario", () => queryClient.invalidateQueries({ queryKey: ["/api/social/comentarios"] }));
    return () => {
      socket.off("novo_social_post", refreshFeed);
      socket.off("novo_alerta_bot", refreshFeed);
      socket.off("clima_update", refreshFeed);
      socket.off("global_weather_update", refreshFeed);
      socket.off("global_hazards_update", refreshFeed);
      socket.off("novo_comentario");
    };
  }, []);

  const grupoAtivo = grupos?.find((g) => g.id === grupoFiltro);
  const posts = (feed ?? []).filter((item) => {
    if (grupoFiltro && item.itemType === "bot") return false;
    if (feedFiltro === "todos") return true;
    if (feedFiltro === "comunidade") return item.itemType === "social";
    if (feedFiltro === "alertas") return item.itemType === "bot";
    if (feedFiltro === "oficiais") return item.itemType === "bot" && item.kind === "official";
    if (feedFiltro === "clima") return item.itemType === "bot" && item.kind === "weather";
    if (feedFiltro === "infraestrutura") {
      return item.itemType === "bot" ? item.kind === "local" : (item.grupoNome ?? "").toLowerCase().includes("infra");
    }
    return true;
  });
  const alertCount = (feed ?? []).filter((item) => item.itemType === "bot").length;

  return (
    <div className="feed-page min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-lg">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
            <Users className="w-4 h-4 text-violet-400" />
          </div>
          <div className="flex-1">
            <h1 className="text-base font-bold text-foreground leading-none">
              {grupoAtivo ? `${grupoAtivo.emoji} ${grupoAtivo.nome}` : "Comunidade"}
            </h1>
            <p className="text-[10px] text-muted-foreground">
               {grupoAtivo ? grupoAtivo.descricao : "Souto Soares conectada · rede comunitária ao vivo"}
            </p>
          </div>
          {grupoFiltro && (
            <Button size="sm" variant="ghost" className="text-xs text-muted-foreground" onClick={() => setGrupoFiltro(null)}>
              <X className="w-3 h-3 mr-1" /> Todos
            </Button>
          )}
        </div>
      </header>

        <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        <section className="feed-hero glass-card rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <div className="feed-live-orb"><Radio className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">RUA · feed ao vivo</span>
                <span className="live-dot" aria-hidden="true" />
                <span className="text-[10px] text-muted-foreground">fontes sincronizadas</span>
              </div>
              <h2 className="mt-1 text-lg font-semibold text-foreground">O que está acontecendo agora</h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">Alertas automáticos, notícias com fonte e publicações da comunidade no mesmo lugar. Cada card informa de onde veio o sinal.</p>
            </div>
            <div className="hidden text-right sm:block">
              <b className="block text-xl text-foreground">{alertCount}</b>
              <span className="text-[9px] uppercase tracking-wider text-muted-foreground">alertas rastreados</span>
            </div>
          </div>
          {liveCount > 0 && (
            <button className="feed-live-update" onClick={() => setLiveCount(0)}>
              <Radio className="h-3 w-3" /> {liveCount} nova{liveCount > 1 ? "s" : ""} atualização{liveCount > 1 ? "ões" : ""} no feed · confirmar leitura
            </button>
          )}
        </section>
        {/* Grupos – filtro horizontal */}
        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <div className="flex gap-2 w-max">
            <button
              onClick={() => setGrupoFiltro(null)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-medium transition-all ${!grupoFiltro ? "bg-violet-500/20 border-violet-500/40 text-violet-300" : "border-border/50 text-muted-foreground hover:border-border"}`}
              data-testid="filter-todos"
            >
              🌐 Todos
            </button>
            {grupos?.map((g) => (
              <button
                key={g.id}
                onClick={() => setGrupoFiltro(grupoFiltro === g.id ? null : g.id)}
                className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-medium transition-all whitespace-nowrap"
                style={grupoFiltro === g.id
                  ? { backgroundColor: g.cor + "25", borderColor: g.cor + "60", color: g.cor }
                  : { borderColor: "#ffffff18", color: "#aaa" }}
                data-testid={`filter-grupo-${g.id}`}
              >
                {g.emoji} {g.nome}
              </button>
            ))}
          </div>
        </div>

        <div className="feed-filter-bar" role="tablist" aria-label="Filtrar feed">
          {[
            ["todos", "Tudo"],
            ["alertas", "Alertas"],
            ["oficiais", "Oficiais"],
            ["comunidade", "Comunidade"],
            ["clima", "Clima"],
            ["infraestrutura", "Infraestrutura"],
          ].map(([value, label]) => (
            <button
              key={value}
              role="tab"
              aria-selected={feedFiltro === value}
              className={feedFiltro === value ? "is-active" : ""}
              onClick={() => setFeedFiltro(value)}
            >
              {label}
              {value === "alertas" && <span>{alertCount}</span>}
            </button>
          ))}
        </div>

        {/* Create post */}
        <CreatePostForm grupos={grupos ?? []} grupoFiltro={grupoFiltro} />

        {/* Feed */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-full bg-muted/50" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-3 w-28 bg-muted/50" />
                    <Skeleton className="h-2.5 w-20 bg-muted/50" />
                  </div>
                </div>
                <Skeleton className="h-16 w-full rounded-xl bg-muted/50" />
                <Skeleton className="h-8 w-full rounded-lg bg-muted/50" />
              </div>
            ))}
          </div>
        ) : !posts.length ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <Users className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium">Nenhuma publicação ainda</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Seja o primeiro a compartilhar algo!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((item) => (
              item.itemType === "bot"
                ? <BotFeedCard key={`bot-${item.id}`} item={item} />
                : <SocialPostCard key={`social-${item.id}`} post={item} />
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
