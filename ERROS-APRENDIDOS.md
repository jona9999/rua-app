# Erros aprendidos (não repetir)
1. `Map` do lucide sombreia o Map do JS → tela preta. Nunca usar `new Map()` onde lucide Map é importado.
2. Regex trocando rótulo errado → `event` undefined → tela preta. Depois de editar CesiumGlobeCanvas, rodar teste local com captura de PAGEERROR antes de deploy.
3. resolutionScale 0.75 no celular embaça o globo. Manter resolução cheia.
4. Overlay 2D sobre Cesium dessincroniza o touch. Só entidades Cesium.
5. Open-Meteo no IP compartilhado estoura limite diário. Grade direto do navegador do usuário.
6. Build sem devDependencies falha no Render. Build command com --include=dev.
7. Conta "não entra": jonqls é reservado no cadastro e admin entra pelo link secreto; depois disso definir senha em Configurações. Backup Turso salva a cada alteração (não só por minuto) pra conta não sumir em deploy.
