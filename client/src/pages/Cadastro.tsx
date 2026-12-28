import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Zap, User, Lock, LogIn, UserPlus, Chrome, ArrowLeft, ArrowRight, BellRing, Camera, MapPin, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import PlanetaCadastro from "@/components/PlanetaCadastro";
import { useGraficos } from "@/lib/graficos";
import GraficoSeletor from "@/components/GraficoSeletor";
import { Creditos } from "./Apresentacao";
import ApoiarCriador from "@/components/ApoiarCriador";
import { ChevronDown, GraduationCap, Globe2, Rss, Bot, Truck, ShieldAlert } from "lucide-react";

const WHATSAPP_NUMBER = "5587999999999";

const loginSchema = z.object({
  username: z.string().min(2, "Nome muito curto"),
  password: z.string().min(4, "Senha muito curta"),
});

const cadastroSchema = loginSchema.extend({
  passwordConfirm: z.string().min(4, "Confirme a senha"),
  city: z.string().min(2, "Informe sua cidade"),
  neighborhood: z.string().min(2, "Informe seu bairro"),
  role: z.enum(["morador", "lideranca", "operacao"]),
  alerts: z.boolean(),
}).refine((d) => d.password === d.passwordConfirm, {
  message: "As senhas não coincidem",
  path: ["passwordConfirm"],
});

type LoginForm = z.infer<typeof loginSchema>;
type CadastroForm = z.infer<typeof cadastroSchema>;

export default function Cadastro() {
  const { nivel } = useGraficos();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [signupStep, setSignupStep] = useState(1);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const cadastroForm = useForm<CadastroForm>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: { username: "", password: "", passwordConfirm: "", city: "Souto Soares", neighborhood: "", role: "morador", alerts: true },
  });

  async function handleLogin(data: LoginForm) {
    setLoading(true);
    try {
      let res;
      try { res = await apiRequest("POST", "/api/login", data); }
      catch {
        const prova = localStorage.getItem(`rua-prova-${data.username.trim().toLowerCase()}`);
        if (!prova) throw new Error("sem prova");
        res = await apiRequest("POST", "/api/restaurar-conta", { username: data.username, prova });
      }
      const user = await res.json();
      localStorage.setItem("rua_user", JSON.stringify(user));
      { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.password));
        localStorage.setItem(`rua-prova-${data.username.trim().toLowerCase()}`, [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")); }
      toast({ title: "Bem-vindo de volta!", description: `Olá, ${user.username}!` });
      window.location.href = "/";
    } catch {
      toast({ title: "Erro ao entrar", description: "Usuário ou senha incorretos.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleCadastro(data: CadastroForm) {
    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/cadastro", { username: data.username, password: data.password });
      const user = await res.json();
      localStorage.setItem("rua_user", JSON.stringify(user));
      { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.password));
        localStorage.setItem(`rua-prova-${data.username.trim().toLowerCase()}`, [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")); }
      localStorage.setItem("rua_profile", JSON.stringify({ city: data.city, neighborhood: data.neighborhood, role: data.role, alerts: data.alerts }));
      toast({ title: "Cadastro realizado!", description: `Bem-vindo ao RUA, ${user.username}!` });
      window.location.href = "/";
    } catch {
      toast({ title: "Erro no cadastro", description: "Usuário já existe ou dados inválidos.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  function handleSocialLogin(provider: string) {
    const msg = `Olá! Quero entrar no app RUA usando o ${provider}. Como faço?`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
  }

  return (
    <div className="cadastro-pagina min-h-screen bg-background flex flex-col">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 no-underline">
            <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
              <Zap className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="text-base font-bold text-foreground leading-none">RUA</h1>
              <p className="text-[10px] text-muted-foreground">Cidade Inteligente</p>
            </div>
          </Link>
        </div>
      </header>

      <section className="cadastro-hero">
        <PlanetaCadastro key={nivel} />
        <GraficoSeletor />
        <div className="cadastro-layout flex-1 flex items-center justify-center px-4 py-12">
        <section className="cadastro-story" aria-label="O que você pode fazer na RUA">
          <span className="cadastro-kicker"><span /> REDE URBANA DE ALERTAS</span>
          <h2>Veja. Registre.<br /><strong>Cuide da sua cidade.</strong></h2>
          <p>Uma conta conecta seus relatos ao mapa vivo da sua região e ajuda a equipe a entender onde agir primeiro.</p>
          <div className="cadastro-feature"><span><MapPin /></span><div><b>Registre com localização</b><small>Problemas visíveis na rua, sem perder o ponto.</small></div></div>
          <div className="cadastro-feature"><span><Camera /></span><div><b>Mostre o que aconteceu</b><small>Envie fotos ou vídeos junto da denúncia.</small></div></div>
          <div className="cadastro-feature"><span><BellRing /></span><div><b>Acompanhe os sinais</b><small>Receba alertas da sua área e veja a triagem.</small></div></div>
        </section>
        <Card className="glass-card w-full max-w-md">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-center text-foreground">
              Acesso à plataforma
            </CardTitle>
            <p className="text-xs text-muted-foreground text-center">
              Entre ou crie sua conta para contribuir com a cidade
            </p>
          </CardHeader>

          <CardContent>
            <Tabs defaultValue="login">
              <TabsList className="w-full bg-muted/50 mb-6">
                <TabsTrigger value="login" className="flex-1 text-xs" data-testid="tab-login">
                  <LogIn className="w-3 h-3 mr-1.5" />
                  Entrar
                </TabsTrigger>
                <TabsTrigger value="cadastro" className="flex-1 text-xs" data-testid="tab-cadastro">
                  <UserPlus className="w-3 h-3 mr-1.5" />
                  Criar conta
                </TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <Form {...loginForm}>
                  <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                    <FormField
                      control={loginForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-muted-foreground text-xs">Nome de usuário</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                               <Input {...field} autoComplete="username" placeholder="Seu nome" className="pl-9 bg-muted/50 border-border" data-testid="input-login-username" />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={loginForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-muted-foreground text-xs">Senha</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                               <Input {...field} type="password" autoComplete="current-password" placeholder="Sua senha" className="pl-9 bg-muted/50 border-border" data-testid="input-login-password" />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" className="w-full bg-primary text-primary-foreground" disabled={loading} data-testid="button-login-submit">
                      {loading ? "Entrando..." : "Entrar"}
                    </Button>
                  </form>
                </Form>
              </TabsContent>

              <TabsContent value="cadastro">
                <Form {...cadastroForm}>
                  <form onSubmit={cadastroForm.handleSubmit(handleCadastro)} className="space-y-4">
                    <div className="signup-progress"><span className={signupStep >= 1 ? "active" : ""}>1 <small>conta</small></span><i /><span className={signupStep >= 2 ? "active" : ""}>2 <small>cidade</small></span></div>
                    {signupStep === 1 && <div className="signup-step">
                    <FormField
                      control={cadastroForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-muted-foreground text-xs">Nome de usuário</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                               <Input {...field} autoComplete="username" placeholder="Ex: Maria Silva" className="pl-9 bg-muted/50 border-border" data-testid="input-cadastro-username" />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={cadastroForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-muted-foreground text-xs">Senha</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                               <Input {...field} type="password" autoComplete="new-password" placeholder="Mínimo 4 caracteres" className="pl-9 bg-muted/50 border-border" data-testid="input-cadastro-password" />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={cadastroForm.control}
                      name="passwordConfirm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-muted-foreground text-xs">Confirmar senha</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                               <Input {...field} type="password" autoComplete="new-password" placeholder="Repita a senha" className="pl-9 bg-muted/50 border-border" data-testid="input-cadastro-confirm" />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="button" className="w-full bg-primary text-primary-foreground" onClick={async () => { const valid = await cadastroForm.trigger(["username", "password", "passwordConfirm"]); if (valid) setSignupStep(2); }}><span>Continuar</span><ArrowRight className="w-4 h-4 ml-auto" /></Button>
                    </div>}
                    {signupStep === 2 && <div className="signup-step">
                      <FormField control={cadastroForm.control} name="city" render={({ field }) => <FormItem><FormLabel className="text-muted-foreground text-xs">Cidade onde você acompanha</FormLabel><FormControl><div className="relative"><MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input {...field} placeholder="Ex: Souto Soares" className="pl-9 bg-muted/50 border-border" /></div></FormControl><FormMessage /></FormItem>} />
                      <FormField control={cadastroForm.control} name="neighborhood" render={({ field }) => <FormItem><FormLabel className="text-muted-foreground text-xs">Bairro ou comunidade</FormLabel><FormControl><Input {...field} placeholder="Ex: Centro" className="bg-muted/50 border-border" /></FormControl><FormMessage /></FormItem>} />
                      <FormField control={cadastroForm.control} name="role" render={({ field }) => <FormItem><FormLabel className="text-muted-foreground text-xs">Como você participa?</FormLabel><FormControl><div className="role-options">{[["morador", "Morador"], ["lideranca", "Liderança local"], ["operacao", "Equipe pública"]].map(([value, label]) => <button key={value} type="button" className={`role-option ${field.value === value ? "selected" : ""}`} onClick={() => field.onChange(value)} aria-pressed={field.value === value}><ShieldCheck />{label}</button>)}</div></FormControl><FormMessage /></FormItem>} />
                      <FormField control={cadastroForm.control} name="alerts" render={({ field }) => <FormItem><label className="alert-opt"><input type="checkbox" checked={field.value} onChange={field.onChange} /><span><BellRing /> Quero receber alertas da minha região</span></label></FormItem>} />
                      <div className="signup-actions"><Button type="button" variant="outline" onClick={() => setSignupStep(1)}><ArrowLeft className="w-4 h-4 mr-2" /> Voltar</Button><Button type="submit" className="flex-1 bg-primary text-primary-foreground" disabled={loading} data-testid="button-cadastro-submit">{loading ? "Criando conta..." : "Criar conta"}</Button></div>
                    </div>}
                  </form>
                </Form>
              </TabsContent>
            </Tabs>

            <div className="mt-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px bg-border" />
                <span className="text-[11px] text-muted-foreground">ou entre com</span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs border-border text-muted-foreground hover:text-foreground"
                  onClick={() => handleSocialLogin("Google")}
                  data-testid="button-social-google"
                >
                  <Chrome className="w-3.5 h-3.5 mr-1.5 text-red-400" />
                  Google
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs border-border text-muted-foreground hover:text-foreground"
                  onClick={() => handleSocialLogin("Meta/Facebook")}
                  data-testid="button-social-meta"
                >
                  <svg className="w-3.5 h-3.5 mr-1.5 text-blue-400" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  Meta
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-3">
                Login social disponível via WhatsApp · Meta Business
              </p>
            </div>

            <div className="mt-4 text-center">
              <Link href="/" className="text-xs text-primary hover:underline">
                ← Voltar para o feed
              </Link>
            </div>
          </CardContent>
        </Card>
        </div>
        <p className="cadastro-aviso">Protótipo em teste: não use uma senha que você usa em outros lugares até a autenticação ser reforçada.</p>
        <a className="cadastro-scroll" href="#apresentacao-cadastro">Conheça a R.U.A. <ChevronDown aria-hidden /></a>
      </section>

      <section className="cadastro-apresentacao" id="apresentacao-cadastro" aria-labelledby="cad-apr-titulo">
        <p className="apr-eyebrow">APRESENTAÇÃO</p>
        <h2 id="cad-apr-titulo">Uma rede pra cuidar das cidades <em>e do planeta</em></h2>
        <p className="cadastro-apr-lead">
          A R.U.A. junta comunidade, escolas e dados oficiais: denúncias de infraestrutura, alertas de
          desastres e clima por localização, globo vivo dos fluxos do planeta e o JARVIS explicando o que
          está acontecendo — do mais crítico ao menos grave.
        </p>
        <div className="cadastro-apr-grid">
          <article><Globe2 aria-hidden /><h3>Globo vivo</h3><p>Vento, mar, calor, frente fria e tempestades animados com dado de modelo e fonte declarada.</p></article>
          <article><GraduationCap aria-hidden /><h3>Nas escolas</h3><p>Robótica e programação mapeando os riscos do entorno, com supervisão e privacidade dos alunos.</p></article>
          <article><ShieldAlert aria-hidden /><h3>Alertas com responsabilidade</h3><p>Site e, no futuro, WhatsApp com opt-in — complementando Defesa Civil e INMET, nunca substituindo.</p></article>
          <article><Rss aria-hidden /><h3>Feed organizado + memória</h3><p>Infraestrutura, desastres, clima e política separados, com alcance por localização e memória no aparelho.</p></article>
          <article><Bot aria-hidden /><h3>JARVIS</h3><p>Pergunte “o que está acontecendo?” e ouça o briefing por gravidade, com voz do aparelho.</p></article>
          <article><Truck aria-hidden /><h3>Guincho (em breve)</h3><p>Conceito tipo “Uber guincho” até a oficina — ideia pra depois do lançamento, sem pagamento real ainda.</p></article>
        </div>
        <p className="cadastro-apr-cta">
          <Link href="/apresentacao">Ver a apresentação completa</Link>
          <Link href="/feed">Abrir o feed</Link>
          <Link href="/">Explorar o globo</Link>
        </p>
        <ApoiarCriador />
        <Creditos />
      </section>
    </div>
  );
}
