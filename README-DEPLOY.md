# R.U.A. — deploy gratuito (preparado, aguardando conta)

## Rodar local
npm ci --ignore-scripts && npm rebuild better-sqlite3 && npm run build
PORT=5123 npm start   # http://127.0.0.1:5123 · saúde em /api/health

## Publicar grátis (opções)
1. **Render (free web service)** — usa `render.yaml`. Conecte o repositório/zip e deploy.
   Limite: dorme após inatividade e o disco é efêmero (SQLite/uploads resetam).
2. **Fly.io / Railway (crédito/trial)** — usa `Dockerfile`; volume persistente resolve o banco.
3. **VPS barato futuro** — Docker + volume + HTTPS (Caddy) é o caminho sério.

## Antes de divulgar o link
- [ ] HTTPS ativo e `COOKIE_SECURE=1`
- [ ] `ADMIN_USERNAMES=jonqls` (moderação)
- [ ] Backup do banco/uploads ou migração Postgres + object storage
- [ ] Provedor de moderação por IA pra mídia (hoje: heurísticas + revisão humana)
- [ ] Testar cadastro/postagem no domínio final
