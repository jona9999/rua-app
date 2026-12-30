# R.U.A. — teste local (27/12/2026)

## Resultado
O app **roda**. Build de produção e servidor local funcionaram sem alterar o código-fonte.

- URL local (só dentro deste computador): http://127.0.0.1:5123/
- Reiniciar: `cd ~/workspace/projects/rua/source && PORT=5123 npm start`
- Rebuild: `cd ~/workspace/projects/rua/source && npm run build`
- Logs: `~/workspace/projects/rua/logs/` (build.log, typecheck.log, npm-ci.log, server.log, zip-inspection.json)

## Origem
- Baixado do Google Drive: `rua - Copia.zip` (20/12/2026), 209.186.057 bytes, sha256 `8b044e4651949d7915c1e7fc960f118d37486fb59c89095407afdec3426f3172`
- Zip: 37.136 arquivos, ~650 MB descompactado — quase tudo é `node_modules`, `.git` e `dist`.
- Extraídos só 113 arquivos de código (~1,15 MB) para `~/workspace/projects/rua/source/`.
- Excluídos da extração: `.env` (não lido), `node_modules`, `.git`, `dist`, `.agents` e o banco original `rua_cidade.db`. O app criou um banco de teste novo e populou com dados seed.

## Stack
React 18 + Vite 7 + TypeScript + Tailwind + Radix/shadcn + wouter (front, em `client/`);
Express 5 + Socket.IO + better-sqlite3 (SQLite em arquivo `rua_cidade.db`) no back (`server/`);
Cesium/Three.js/react-globe.gl (globo 3D), Leaflet (mapa), Recharts.
Páginas: `/` (Home), `/cadastro`, `/comunidade`, `/grupos`.
Dados externos sem chave: Open-Meteo (clima/previsão/ENSO), NOAA/GFS via Open-Meteo, GDACS, NHC, Banco Mundial, Overpass/OSM, ArcGIS.
Única chave opcional: `VITE_GOOGLE_MAPS_EMBED_API_KEY` (Street View embutido). `DATABASE_URL` só é usado pelo drizzle-kit (não pelo app em runtime).

## Verificado (HTTP 200)
`/`, `/cadastro`, `/comunidade`, `/grupos`, `/api/posts`, `/api/ranking`, `/api/feed`,
`/api/social/grupos`, `/api/social/posts`, `/api/weather` (Souto Soares, BA), `/api/enso`,
`/api/global-weather`, `/api/global-hazards`, `/api/global-vulnerabilities`,
`/api/climate-outlook?lat&lng`, handshake Socket.IO, cadastro+login de usuário de teste.
`npm run check` (tsc) passou sem erros. Build: JS principal 558 kB (175 kB gzip), dist total 15 MB (Cesium).

## Problemas encontrados
1. **Senhas em texto puro** no SQLite e comparação direta no login (`server/routes.ts`, `server/storage.ts`). Sem hash, sem sessão/token: login só confere e devolve id/username. `POST /api/posts` aceita sem autenticação (testado: 201). **Não publicar assim.**
2. **Dados seed fictícios** que parecem reais: posts sociais com autor "Defesa Civil" (nome antigo do protótipo) alertando sobre rio, ranking com nomes inventados, grupos com centenas de "membros". Precisa remover/marcar como exemplo antes de abrir pra público — alerta falso de emergência é risco sério.
3. `/api/road-context` e `/api/street-imagery` retornaram 502 (fontes públicas externas indisponíveis no teste). O app trata o erro, mas a função fica fora.
4. `/api/climate-outlook` demorou ~20s na primeira chamada (sem cache aquecido).
5. `better-sqlite3` é módulo nativo: `npm ci --ignore-scripts` não gera o binário; foi preciso baixar o prebuild oficial. Em hospedagem, isso pede ambiente Node com suporte a binário nativo (ou trocar por Postgres/libSQL).
6. Zip de backup com 209 MB por incluir `node_modules`+`.git`+`dist`+`.env`: risco de vazar segredo se compartilhar esse zip. Backup bom = só código (113 arquivos, ~1 MB) ou GitHub privado.
7. Sem screenshot: não há navegador gráfico instalado neste computador; verificação foi por HTTP/API.

## Caminho zero custo (baseado na arquitetura real)
O app é um servidor Node único que serve front+API+Socket.IO e usa SQLite em arquivo.
Isso **não** roda em hospedagem só estática (Cloudflare Pages/Vercel) sem reescrever o back.
Opções gratuitas realistas:
- **Beta rápido**: um serviço de container/app Node com plano free (ex.: Render free ou similar) — mas disco efêmero apaga o SQLite a cada restart/deploy; serve pra demo, não pra dados reais.
- **Beta sério sem custo**: front no Cloudflare Pages + API/banco no Supabase free (Postgres) exigiria adaptar `server/storage.ts`/`db.ts` de SQLite pra Postgres e o Socket.IO pra realtime do Supabase ou polling. É o caminho que escala sem mensalidade no começo.
- Antes de qualquer publicação: hash de senha (bcrypt/argon2) + sessão, remover seeds fictícios, rate-limit nos POSTs, e deixar claro no app que não é canal oficial de emergência.

## Atualização 27/12/2026 — Apresentação + créditos
- Nova rota `/apresentacao` (pitch futurista dentro do app) e item "Apresentação" na navegação inferior.
- Créditos com links para @jonqls e @r.u.a.a.i no topo, hero, CTA final e rodapé da apresentação.
- Conteúdo: problema (enchentes, ciclones/furacões, terremotos, maremotos/tsunamis, infraestrutura), como funciona, proposta de alertas site/WhatsApp com opt-in e fontes oficiais (exemplos marcados "EXEMPLO SIMULADO"; WhatsApp ainda não ativo), implementação nas escolas em 6 fases com segurança de menores, impacto e roadmap.
- Arquivos: criado `client/src/pages/Apresentacao.tsx`; editados `client/src/App.tsx` (rota) e `client/src/components/BottomNav.tsx` (item de menu).
- Verificação: `npm run check` e `npm run build` OK; `/apresentacao` e demais rotas/APIs HTTP 200; links e textos conferidos no bundle. Sem screenshot (sem navegador gráfico neste computador).
- Seção "Já existe / onde a R.U.A. entra" adicionada à apresentação: Defesa Civil Alerta (cell broadcast + SMS/WhatsApp/Telegram/TV/Google Public Alerts), INMET/Cemaden e Cemaden Educação ("Dados à Prova d'Água"), Colab; diferenciação da R.U.A. como plataforma local centrada na escola que integra educação, relatos, mapa de risco, alerta oficial em ação local e acompanhamento — sem claim de pioneirismo. Foco brasileiro: enchentes, deslizamentos, tempestades, seca/calor; furacões/terremotos/tsunamis como monitoramento global/educativo. Build/typecheck OK, rota testada HTTP 200.
- Seção "Globo vivo da R.U.A." (conceito) adicionada: referências earth.nullschool.net, Windy, Zoom Earth e SOS Chuva (INPE/CPTEC); mock visual com camadas (ventos, correntes oceânicas, calor, frentes frias, tempestades), zoom Planeta→Brasil→Cidade→Bairro/Escola, fonte + "atualizado às" + confiança; explicação honesta modelo vs satélite vs radar/nowcasting e que alerta rápido vem da combinação de fontes + validação + distribuição. Build/typecheck OK, rota HTTP 200.

## Auditoria técnica (27/12/2026) — Navier-Stokes, MiroFish e "tempo real"
- Busca em client/src, server, shared, script e package.json: **nenhum match** para Navier/Stokes/MiroFish/OASIS/GraphRAG. Não há solver próprio nem integração MiroFish neste zip.
- Mapeamento existente: globo Cesium; grade global NOAA GFS via Open-Meteo (atual + 4 dias, grade 10°, 16×36=576 pontos, cache 6h); perigos GDACS + NOAA NHC (cache 10 min); clima local Open-Meteo (cache/polling 30 min, limiares heurísticos); ENSO cache 6h; tendência climática cache 12h. Arcos de vento são projeções simples de direção/comprimento, sem advecção de partículas. Sem camada de correntes/ondas/SST — a UI diz "Marés: sem dado".
- Navier-Stokes: quem resolve as equações primitivas com assimilação de dados é o GFS/NOAA; a R.U.A. consome a saída calibrada. Visualização local simplificada = recurso educativo, não previsão/alerta.
- MiroFish: simulação social multiagente (GraphRAG + LLM/OASIS), útil pra resposta comunitária/escolar e comunicação de evacuação; não é modelo físico nem decide alerta. AGPL-3.0 e provável custo de LLM/Zep se integrar.
- Seção "Arquitetura técnica · Calibração" adicionada à apresentação com tabela fonte/cadência/cache/tipo e roadmap (grade regional horária, satélite/radar nowcasting, camadas marinhas, sensores locais, alertas oficiais, MiroFish só social). Build/typecheck OK, rota HTTP 200.
- Módulo guincho (ideia do Jon): protótipo visual em `/guincho` rotulado "EM BREVE · CONCEITO" — coleta (texto, sem GPS), escolha de oficina genérica de exemplo/"escolher depois" (sem destino padrão pra oficina do Jon), orçamento por distância marcado "EXEMPLO SIMULADO", botão de pagamento desabilitado, timeline de acompanhamento simulada e bloco de segurança (verificação, cancelamento, seguro, provedor de pagamento). Seção na apresentação + item de roadmap "depois de publicar". Checklist consolidado (10 itens: implementado vs conceito/roadmap) adicionado à apresentação. Build/typecheck OK, rotas HTTP 200.
- Elementos/animações auditados: vento = setas + playback diário (Agora/+24/+48/+72h), sem advecção de partículas; calor/frio/tempestade = camadas de pontos/heurísticas; mar (correntes/ondas/SST/marés) não implementado; nenhuma camada de gravidade/geóide (só "gravity" = gravidade da denúncia). Seção "Elementos do planeta" adicionada à apresentação com desenho de animação por camada (partículas vento/correntes, células/cones, frentes, fase de maré harmônica Lua/Sol, geóide/GRACE educativo, pulso sísmico USGS/GDACS), fonte/cadência/status, e aviso: sem previsão de terremoto nem anomalia gravitacional em tempo real.
- Correções mobile: foco inicial do globo/Home mudou de 8°N 0°E para Souto Soares, BA (-12.09, -41.64) com clima local já carregado; Cesium com enableLighting=false e baseColor mais claro (basemap Esri não apaga no lado noturno); botão flutuante do Jarvis subiu no mobile (bottom-40, sm:bottom-20) pra não cobrir controles do globo. Build/typecheck OK, rotas HTTP 200. Screenshots mobile em ~/workspace/projects/rua/screenshots/ (capturadas pelo agente principal; anteriores a estas correções visuais).

## Feed, memória, visual, elementos, Jarvis, horário e fonte (27/12/2026)
- Feed organizado em `/feed`: abas Tudo/Infraestrutura/Desastres naturais/Clima/Política/Comunidade com contagens; classificação a partir de /api/feed + /api/posts; política sem item inventado (notícia geral só entra com menção a governo, rotulada; estado vazio com roadmap de fontes oficiais apartidárias); cards com categoria/severidade/fonte/horário/local-distância/confiança/validade; alcance por localização (perto/raio, bairro, cidade, estado, Brasil, mundo), severidade mínima, seguir/silenciar, canal, horário de silêncio; ordenação crítico→perto→recente, dedupe, expirados ocultos, seed rotulado exemplo/referência.
- Memória da R.U.A. local-first (localStorage `rua-memoria-v1`): categorias seguidas/silenciadas, alcance/raio, lugares por rótulo bairro/cidade, salvos/lidos/dispensados, recentes, canal, silêncio; ver/pausar/exportar/apagar; sem localização precisa; personaliza sem esconder crítico oficial e explica o porquê.
- Visual LED/vidro: painéis transparentes com blur, bordas neon, LEDs pulsantes, aurora, cores por categoria, cards 3D com inclinação no hover, badges extrudados, reduced-motion e alvos de toque maiores.
- Tipografia: Michroma (logo/display) + Sora (texto) + JetBrains Mono (dados), fontes abertas auto-hospedadas (@fontsource).
- Elementos animados: partículas de vento advectadas do GFS, mar real via Open-Meteo Marine (`/api/marine`, ondas/SST, cache 1h, 26 pontos; correntes sem fonte = roadmap), domos de calor, linha de frente fria estimada, pulsos de tempestade; toggles + pausar fluxo; caps de partículas mobile/desktop.
- Globo corrigido: foco Souto Soares/Brasil, altitude 1.45, stage mobile proporcional, basemap NaturalEarthII local + OSM, sem lighting noturno, fallback gracioso sem erro cru do Cesium (showRenderLoopErrors=false + renderError + retry), recentrar/tela cheia, Jarvis flutuante oculto no mobile (fica o item da barra), listener duplicado da Comunidade removido.
- Horário: tudo em America/Bahia pt-BR ("atualizado às 16:45 (Bahia) · há 6 min · modelo 19:45 UTC") via lib/tempo.ts; UTC só detalhe técnico.
- JARVIS conversacional: briefing real ordenado crítico→normal com local/fonte/horário/ação, follow-ups por categoria/perto/detalhes/mostra no globo (evento ruaFocus voa até o sinal), protocolos de emergência, memória respeitada; voz Web Speech com vozes do aparelho (inspirada no estilo, sem clonar ator), velocidade/tom/"senhor"/automática, microfone com fallback texto e privacidade explicada.
- Verificação: typecheck/build OK; rotas /, /feed, /apresentacao, /guincho, /comunidade e APIs feed/posts/weather/marine/global-hazards HTTP 200; screenshots mobile/desktop em ~/workspace/projects/rua/screenshots/ (home, feed, guincho, apresentacao, jarvis-briefing). Guincho segue conceito sem pagamento/despacho. Auth insegura (senha texto puro) segue como correção crítica antes de publicar.
- Horário configurável: manual (fusos do Brasil + UTC, padrão America/Bahia) ou automático do aparelho, 24h/12h, persistido em localStorage (`rua-tempo-v1`), reativo em globo/feed/clima/mar/Jarvis via lib/tempo.ts + evento ruaTempo; relógio atual nas configurações; UTC só detalhe técnico. QA: atribuição Cesium reposicionada sem cobrir o foco; timestamps do Jarvis em America/Bahia.
- Fonte artística moderna (escolha do Jon): Syne (logo/títulos) + Fraunces itálica (destaques) + Sora (texto) + JetBrains Mono (dados), auto-hospedadas; Michroma removida do padrão. Prévia/troca de fonte (Syne/Fraunces/Marcellus/Cinzel) nas configurações do feed e da apresentação, persistida (`rua-fonte-v1`).
- Cadastro redesenhado: planeta 3D (Three.js) de fundo com continentes de luz (Brasil âmbar), atmosfera, estrelas, 1–3 satélites com painéis solares/LED/anéis orbitais e pacotes de dados viajando satélite↔cidades; chips de telemetria ilustrativos (clima/mar/alertas/escolas, sem fingir dado ao vivo); card de vidro flutuando, Syne/Fraunces, aviso de protótipo (não reutilizar senha); apresentação resumida abaixo com créditos e CTAs. Reduced-motion = quadro estático; sem WebGL = gradiente.
- Qualidade gráfica: Automático/Eco/Equilibrado/Ultra persistido (`rua-graficos-v1`), seletor no cadastro, globo e configurações (feed/apresentação); Eco corta DPR/partículas/blur/glow/animações, Ultra aumenta; automático lê núcleos/memória/DPR/reduced-motion; aplica sem recarregar.
- Redesign UX sênior (27/12): fora Syne/Fraunces/Michroma; Inter variável única + JetBrains Mono nos dados, tracking apertado, escala/hierarquia consistentes. Design system: superfícies hairline, raios 14/20/24, brilho contido, alvos >=40px. Navegação inferior 4 destinos + ação central (+) de denunciar. Cadastro: planeta subordinado (opacidade), card limpo, base Souto Soares, apresentação abaixo. Globo: chips de camada em rolagem horizontal, timeline compacta, controles verticais. Feed social: header/tabs sticky, rail de destaques, avatar+fonte com selo oficial, cards limpos, atalhos Social/Grupos.

## Perfil, postagem, moderação e QA completo (27/12/2026)
- Auth real: senha scrypt+sal, sessão opaca em cookie httpOnly (hash no banco), rate limit, endpoints de post/perfil/moderação protegidos (401 sem login testado). Contas legadas em texto puro não autenticam mais (precisam recriar senha).
- Perfil `/perfil`: capa, avatar (foto ou iniciais), @handle, bio, cidade/bairro, papel, stats, strikes, editar perfil, configurações (horário/gráficos/memória), sair, diretrizes e fila de moderação para admin (ADMIN_USERNAMES, padrão jonqls).
- Publicação pelo botão central +: texto, categoria, local, foto/vídeo com prévia/remover/alt text, aviso de conteúdo sensível. Upload validado por magic bytes, JPG/PNG/WebP ≤8MB, MP4/WebM ≤25MB, nome aleatório, servido com nosniff/CSP sandbox.
- Moderação em camadas: heurísticas pt-BR (ameaça/ódio/gráfico/sexual/spam) + autorrotulagem + denúncia da comunidade (3 denúncias → revisão) + fila humana (aprovar/restringir-borrar/remover+strike; 3 strikes pausa 7d, 5 suspende). Sinalizado nunca entra público sozinho; sensível aprovado aparece borrado até tocar. Provedor externo de visão é plugável — sem chave, não há detecção automática perfeita de nudez/gore em mídia; produção exige provedor de moderação, object storage, HTTPS (COOKIE_SECURE=1), backups.
- QA E2E automatizado (script /tmp/qa-rua.mjs): cadastro, cookie, me, editar perfil, post texto/foto/vídeo, texto sinalizado em revisão, mídia sensível em revisão, públicas sem revisão, fila admin, remover+strike, feed com publicações, post sem login 401, logout, login, senha errada 401, rotas /, /cadastro, /feed, /perfil, /apresentacao, /guincho, /comunidade, /grupos, /api/diretrizes, /api/marine, /api/global-hazards — TODOS PASS.
- JARVIS testado via briefing real (screenshot): ordenação por gravidade, fonte/horário Bahia, quick prompts, protocolos de emergência, voz do aparelho com fallback texto. Bug corrigido: publicações da comunidade quebravam o briefing.
- Checklist visual: cadastro, globo full-bleed, feed social, perfil, apresentação, guincho conceito — screenshots em ~/workspace/projects/rua/screenshots/. Limites de produção: hospedagem/HTTPS, storage de mídia, provedor de moderação por IA, WhatsApp oficial, correntes oceânicas.
