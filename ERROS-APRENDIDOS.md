# Erros aprendidos (não repetir)
1. `Map` do lucide sombreia o Map do JS → tela preta. Nunca usar `new Map()` onde lucide Map é importado.
2. Regex trocando rótulo errado → `event` undefined → tela preta. Depois de editar CesiumGlobeCanvas, rodar teste local com captura de PAGEERROR antes de deploy.
3. resolutionScale 0.75 no celular embaça o globo. Manter resolução cheia.
4. Overlay 2D sobre Cesium dessincroniza o touch. Só entidades Cesium.
5. Open-Meteo no IP compartilhado estoura limite diário. Grade direto do navegador do usuário.
6. Build sem devDependencies falha no Render. Build command com --include=dev.
7. Conta "não entra": jonqls é reservado no cadastro e admin entra pelo link secreto; depois disso definir senha em Configurações. Backup Turso salva a cada alteração (não só por minuto) pra conta não sumir em deploy.

- Manchas temperatura quadradas (Jon 30/12): células retangulares 15° cor chapada liam como dado grosseiro. Correção: textura equirretangular interpolada bilinear-suavizada (canvas 1440×720, material Cesium sincronizado, nunca overlay 2D) de grade fina 10°/576 pontos GFS buscada direto do aparelho com cache 1h (7,5°/1008 estoura limite/min Open-Meteo 429; fallback grade 15° servidor). Picos °C exatos 1 casa decimal.

- 502 ao abrir (Jon 01/01/2027, repetido): Render free dorme após ~15min; o servidor só abria a porta DEPOIS de restaurar o Turso e registrar rotas, então no acordar o gateway devolvia 502. Correção anti-502: listen imediato com página "acordando" (recarrega sozinha) e /api/health respondendo durante o boot; timeout de 20s no fetch do Turso (restore pendurado = boot pendurado); removidos os DOIS backups periódicos de 20s que serializavam o banco inteiro (escrita já salva na hora; periódico virou 5min); monitor gratuito no GitHub Actions a cada 10min confere a saúde e evita o sono. Honesto: no plano free não existe garantia absoluta contra 502 (deploy/restart do Render ainda pode mostrar espera), mas a causa nossa foi eliminada e a espera vira página amigável.

## 01/01/2027 — QA profissional (Jon: sem erros, nunca mais)
- Build quebrou por chave a mais no JARVIS (else-if novo + if antigo) → regra: rodar `npm run qa` (typecheck + varredura de padrões) e `npm run build` ANTES de push/deploy, sempre.
- 11 erros de tipo pré-existentes corrigidos (tsc limpo): salvo possivelmente null, Set/Map spread sem downlevelIteration (usar Array.from), camera.changedEventPercentage (cast), req.params string|string[] (String()).
- CI GitHub Actions `.github/workflows/qa.yml` roda qa+build a cada push (push do workflow pode exigir escopo workflow do token — se recusar, criar pela web do GitHub).
- ML do globo aprende com snapshots da grade (rua-globo-ml-v1) e self-healing descarta dado inválido antes de aprender.

## 01/01 tela cheia/controles dentro do globo
- Safari iOS não aceita requestFullscreen em div → fallback CSS fixed 100dvh + tentar API nativa, Esc/X sai, resize Cesium.
- `.planet-stage>div{height:100%}` fazia `.globo-dentro` cobrir o globo e bloquear toque → width/height auto, pointer-events none no container e auto nos botões, slider touch-action pan-x.
