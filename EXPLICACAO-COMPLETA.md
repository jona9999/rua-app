================================================================================
R.U.A. — REDE URBANA DE AÇÃO
EXPLICAÇÃO COMPLETA DO APP (guia do criador e dos alunos)
Criado por Jon (@jonqls) · @r.u.a.a.i · Souto Soares, Bahia
Atualizado em 30/12/2026
================================================================================

COMO USAR ESTE GUIA
-------------------
- Este arquivo explica TUDO que está dentro do app, em linguagem simples.
- Cada arquivo de código também tem um cabeçalho "EXPLICAÇÃO DIDÁTICA"
  dizendo o que ele faz e se pode mexer:
    ✅ PODE ALTERAR   = seguro mudar (texto, visual, cultura do Agro...)
    ⚠️ CUIDADO        = pode, mas entenda antes e teste depois
    ⛔ NÃO MEXER      = segurança, conta, backup — só com revisão completa
- Os componentes em client/src/components/ui/ são peças prontas de
  biblioteca (botão, janela, menu). Não precisa anotar um por um:
  são tijolos, não a casa.

--------------------------------------------------------------------------------
1. A IDEIA (unir o útil ao agradável)
--------------------------------------------------------------------------------
A R.U.A. junta num app só:
  a) VER o planeta ao vivo: globo realista, calor/frio em gradiente suave,
     desastres do mundo, zonas de risco de guerra, El Niño/La Niña.
  b) CUIDAR da cidade: denunciar problema (buraco, luz, saúde...) e a
     denúncia ir pro órgão certo da cidade denunciada, com e-mail oficial.
  c) COMUNIDADE: feed, comunidades, bate-papo, pontos pra quem ajuda.
  d) AGRO: dizer se é época de plantar, pela temperatura, chuva e cidade.
  e) ENSINO: ferramenta pra escola (robótica/programação) e apresentação
     dentro do próprio app.
Gratuito pra quem usa. Pix é apoio voluntário ao criador.
Não é órgão oficial: complementa Defesa Civil/INMET/Cemaden, sempre com
fonte. Alerta simulado é rotulado como simulação. Nada de dado inventado.

--------------------------------------------------------------------------------
2. ARQUITETURA (como as peças se encaixam)
--------------------------------------------------------------------------------
  Celular/navegador da pessoa
        │  abre o site (React desenha a tela)
        ▼
  FRONTEND  client/src/   (React + TypeScript + Tailwind)
        │  pede dados: GET /api/feed, POST /api/publicacoes...
        ▼
  BACKEND   server/       (Express, Node.js)
        │  confere login, valida, lê/grava
        ▼
  BANCO     SQLite (arquivo)  ──backup──►  Turso (nuvem gratuita)
        │
        └─► APIs externas gratuitas: Open-Meteo (clima), NOAA (furacão,
            El Niño), GDACS/USGS (desastres), Esri/OpenStreetMap (mapa)

Publicado grátis no Render: https://rua-x9z2.onrender.com
Código público: https://github.com/jona9999/rua-app

FLUXO DE UMA REQUISIÇÃO (exemplo: abrir o feed)
  1. A página Feed.tsx pede GET /api/feed.
  2. O servidor confere o cookie de sessão (quem é você?).
  3. Sem login → responde 401 e o app manda pra /cadastro.
  4. Com login → lê publicações + desastres oficiais no banco/fontes.
  5. Responde em JSON; o React desenha os cartões na tela.
Regra de ouro: o navegador PEDE, o servidor DECIDE. Autor de post,
ponto e permissão vêm sempre da sessão no servidor, nunca do que o
navegador afirma. É isso que impede falsificar outra pessoa.

--------------------------------------------------------------------------------
3. FRONTEND — CADA TELA (client/src/pages/)
--------------------------------------------------------------------------------
/                Home.tsx          Início: globo, desastres no mundo, atalhos.
/cadastro        Cadastro.tsx      Cadastro/login obrigatório + apresentação.
/feed            Feed.tsx          Feed social, categorias, votos, emergências
                                   192/190/193/199, desastres oficiais.
/comunidades     Comunidades.tsx   Criar/entrar/postar; quem cria modera.
                                   Membros e online REAIS do banco.
/comunidade      Comunidade.tsx    Publicações da cidade + ranking.
/denuncias       Denuncias.tsx     Assunto → órgão certo da cidade. Violência
                                   doméstica sigilosa, fora do feed, 180/190.
/agro            Agro.tsx          Uma planta por vez: época exata, janela
                                   aberta até quando, colheita estimada se
                                   plantar hoje, calendário 12 meses e tabela
                                   geral de todas as culturas.
/batepapo        BatePapo.tsx      Conversas e grupos (só membros).
/grupos          Grupos.tsx        Grupos sociais.
/perfil          Perfil.tsx        Foto, bio, cidade, pontos, moderação admin.
/configuracoes   Configuracoes.tsx Tema claro/noturno, idioma, gráficos,
                                   trocar senha, privacidade.
/apresentacao    Apresentacao.tsx  O que é a R.U.A., créditos, uso em escolas.
/risco-guerras   RiscoGuerras.tsx  Zonas monitoradas + notícias com fonte.
/reportar-bug    ReportarBug.tsx   Enviar bug; admin vê a lista.
/guincho         Guincho.tsx       CONCEITO futuro, simulação rotulada.
                                   Sem pagamento/despacho real.

COMPONENTES PRINCIPAIS (client/src/components/)
  BottomNav          Navegação inferior, + central de publicar.
  Composer           Criar publicação com foto/vídeo e local.
  FeedItemCard       Cartão do feed com votos ▲▼.
  LiveGlobe          Globo: camadas, toque num local, cartão do lugar.
  CesiumGlobeCanvas  Motor Cesium: satélite, gradiente de temperatura
                     (576 pontos reais interpolados, sem quadrado),
                     marcadores de desastre/guerra/infraestrutura.
  JarvisAssistant    Assistente que fala o que está acontecendo, do mais
                     grave ao menos grave, com voz do aparelho.
  ApoiarCriador      Pix de apoio, copiar em um toque.
  StreetViewPanel    Foto da rua no local do problema.
  PlanetaCadastro    Planeta animado da tela de cadastro.

BIBLIOTECAS DO FRONTEND (client/src/lib/)
  queryClient  busca dados na API com cache. ⚠️ cache velho já travou login.
  sessao       quem está logado. ⛔ nunca guardar senha aqui.
  memoria      preferências locais; nunca esconde alerta crítico.
  graficos     qualidade Eco/Equilibrado/Ultra.
  tempo        fuso e formato de hora da pessoa.
  selfHealing  se a tela ficar vazia, recarrega 1 vez; globo travado cai
               pra Eco. É regra + memória de erros, não IA sozinha.
  socket       tempo real com o servidor.

--------------------------------------------------------------------------------
4. BACKEND — CADA ARQUIVO (server/)
--------------------------------------------------------------------------------
index.ts        Liga tudo: cabeçalhos de segurança, rotas, backup após
                cada escrita, escuta na porta do Render (0.0.0.0).
                ⛔ NÃO MEXER em segurança/backup sem testar tudo.
auth.ts         Cadastro/login/sessão. Senha guardada com hash+salt
                (nunca texto puro), cookie httpOnly, nome "jonqls"
                reservado, admin entra por link secreto.
                ⛔ NÃO MEXER. Segredo nunca vai pro código nem pro chat.
db.ts           Banco SQLite: cria as tabelas, agenda backup.
                ⛔ Conta de usuário mora aqui.
turso.ts        Backup/restauração no Turso gratuito: a conta sobrevive
                a deploy e ao sono do Render. ⛔ Token só no Render.
routes.ts       API principal: feed, publicações, clima, desastres,
                agro, órgãos, encaminhamento de denúncia.
social-routes.ts Comunidades, chat, comentários, likes, votos, bugs,
                moderação, validar denúncia (+10 pontos).
moderacao.ts    Filtro de texto, denúncia de conteúdo, fila humana,
                strikes (3 pausa 7 dias, 5 suspende).
agentes.ts      Agentes internos + RAG (busca na memória do projeto:
                ERROS-APRENDIDOS, SEGURANCA, RELATORIO) + MCP só admin.
                É memória estruturada, não aprendizado de máquina sozinho.
agro.ts         Clima do Agro via Open-Meteo: agora, chuva 10/16 dias,
                histórico de 10 anos por mês. Cache de 3h.
enso.ts         El Niño/La Niña pelo índice oficial ONI da NOAA (mensal).
                Troca de ciclo SÓ quando o índice cruza ±0,5°C.
global-hazards.ts Desastres: GDACS (mundo), NOAA NHC (furacões),
                USGS (terremotos M4.5+). Cache de 10 min.
global-weather.ts Grade de temperatura do globo (GFS via Open-Meteo).
weather.ts      Clima local: temperatura REAL do ar; sensação separada.
marine.ts       Mar: ondas e temperatura da superfície.
climate-outlook.ts Tendência climática dos próximos meses (não é certeza).
global-vulnerabilities.ts Infraestrutura/vulnerabilidade com fonte pública.
bots.ts         Coletas/alertas internos. Simulação sempre rotulada.
static.ts       Entrega o frontend pronto em produção.
vite.ts         Só desenvolvimento local.

SEGURANÇA (resumo; detalhe em SEGURANCA.md)
  - Login obrigatório nas APIs sensíveis, conferido NO SERVIDOR.
  - Limite de tentativas (rate limit) em login/cadastro/post/chat.
  - Foto enviada: valida tipo de verdade, tira EXIF/GPS do JPEG.
  - Logs sem conteúdo sensível. Erro interno genérico pro usuário.
  - Pendente: mídia sensível com acesso assinado, CSP completa,
    armazenamento externo pras fotos enviadas.

--------------------------------------------------------------------------------
5. BANCO DE DADOS — TABELAS
--------------------------------------------------------------------------------
users / usuarios     contas (senha com hash, nunca pura)
sessoes              sessões de login
publicacoes          denúncias/posts da cidade (validada = +10 pontos)
posts / social_posts posts sociais; social_comentarios comentários
votos_feed           voto ▲▼ de cada pessoa em cada item (1 por pessoa)
comunidades          comunidades; comunidade_membros quem participa
conversas            bate-papo; conversa_membros; mensagens
grupos               grupos sociais
orgaos_cidade        cidade → órgão → e-mail oficial (admin cadastra)
encaminhamentos      registro de denúncia enviada ao órgão
denuncias_conteudo   denúncia de conteúdo impróprio
moderacao_log        histórico da moderação
bug_reports          bugs reportados
bot_alerts           alertas internos
_rua_backup          cópia do banco no Turso (pedaços numerados)

--------------------------------------------------------------------------------
6. APIs (o que o frontend pode pedir ao backend)
--------------------------------------------------------------------------------
Conta:      POST /api/cadastro · /api/login · /api/logout · /api/conta/senha
            GET  /api/me · /api/perfil/:handle · PATCH /api/perfil
Feed:       GET  /api/feed · /api/posts · /api/publicacoes
            POST /api/publicacoes · /api/votos · GET /api/votos
            POST /api/publicacoes/:id/validar (admin, +10)
            POST /api/publicacoes/:id/denunciar · /:id/encaminhar
Comunidade: GET/POST /api/comunidades · /:id/entrar · /:id/sair
Chat:       GET/POST /api/chat/conversas · /:id/mensagens
Denúncia:   GET/POST /api/orgaos (POST só admin)
Planeta:    GET /api/global-hazards · /api/global-weather · /api/weather
            GET /api/marine · /api/enso · /api/climate-outlook
            GET /api/agro-clima · /api/road-context · /api/street-imagery
Sistema:    GET /api/health · /api/ranking · /api/diretrizes
            POST/GET /api/bugs (GET só admin)
            GET /api/agentes · POST /api/rag · POST /api/mcp (admin)
            GET /api/moderacao/fila · POST /api/moderacao/:id/:acao
Regra: quase tudo exige login. Sem login, 401.

FONTES DE DADOS (gratuitas, com crédito no app)
  Open-Meteo (clima/GFS/mar/histórico) · NOAA NHC (furacões) ·
  NOAA CPC ONI (El Niño) · GDACS (desastres) · USGS (terremotos) ·
  Esri World Imagery + OpenStreetMap (mapa) · BigDataCloud (nome do
  lugar, chamado só pelo navegador da pessoa).
  Dado de modelo não é câmera ao vivo: mostrar fonte e hora sempre.

--------------------------------------------------------------------------------
7. DEPLOY (publicar uma mudança)
--------------------------------------------------------------------------------
  1. Editar o código e testar local (npm run build sem erro).
  2. Commit + push pro GitHub (jona9999/rua-app, branch main).
  3. Render → serviço "rua" → Manual Deploy → Deploy latest commit.
     (O automático nem sempre pega; manual é o caminho garantido.)
  4. Conferir no ar: página abre, /api/health responde, login funciona,
     globo gira no celular. Só então dizer "pronto".
  Plano gratuito dorme sem uso: primeira visita pode demorar a acordar.
  Banco persiste no Turso; foto enviada ainda mora no disco temporário
  (pendência conhecida).

--------------------------------------------------------------------------------
8. ROTEIRO PRA EXPLICAR EM AULA (Jon)
--------------------------------------------------------------------------------
  Aula 1 — A ideia: problema da cidade → denúncia → órgão certo.
           Mostrar o globo e tocar num lugar. "Dado exato, com fonte."
  Aula 2 — Frontend: o que é uma página, uma rota, um componente.
           Abrir Feed.tsx e BottomNav.tsx; mudar um texto ao vivo (✅).
  Aula 3 — Backend: pedido e resposta. Abrir routes.ts e seguir um
           GET /api/feed até o banco. "O navegador pede, o servidor decide."
  Aula 4 — Banco e conta: tabelas, por que senha vira hash, backup.
           ⛔ mostrar sem mexer: auth.ts, turso.ts.
  Aula 5 — Dados do planeta: de onde vem temperatura/desastre, limite
           de previsão, El Niño pelo índice oficial. Honestidade do dado.
  Aula 6 — Publicar: build, GitHub, Render, conferir no celular.
           Errar faz parte: ERROS-APRENDIDOS.md é o caderno de lições.
  Regra da turma: ✅ pode mexer e testar; ⚠️ entenda antes;
  ⛔ só olha — é onde mora a conta e a segurança de todo mundo.

--------------------------------------------------------------------------------
9. AUTORIA E CRÉDITOS
--------------------------------------------------------------------------------
Ideia, criação e direção: Jon (@jonqls), Souto Soares — Bahia.
Projeto: R.U.A. — Rede Urbana de Ação (@r.u.a.a.i).
Detalhe e auditoria de créditos de terceiros: AUTORIA.md.
Bibliotecas e fontes de dados mantêm os créditos dos seus autores;
nenhuma ferramenta (Replit/Copilot/Gemini) é autora da R.U.A.
Proteção formal (registro de programa + marca) é no INPI; este arquivo
e o histórico de commits/posts são as provas de autoria e data.
================================================================================

> Versão em texto comum: EXPLICACAO-COMPLETA.txt (mesmo conteúdo).
