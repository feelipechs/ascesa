# Ascesa — Site Institucional

ONG focada em cuidados, resgate e apoio a animais (pets).

### Banco (Docker ou Podman)
```bash
npm run db:dev:up      # sobe o PostgreSQL local
npm run db:dev:stop    # para o container (dados preservados)
npm run db:dev:down    # apaga container e volumes (reset total)
```

### Prisma
```bash
npm run db:migrate      # cria e aplica nova migration
npm run db:generate     # regenera o client Prisma (após mudar o schema)
npm run db:studio       # abre interface visual do banco
npm run db:reset        # apaga tudo e recria (dev only)
npm run db:seed         # cria o usuário admin + dados essenciais
npm run db:seed:dev     # popular com dados mock de desenvolvimento
```

### Banco de teste + E2E (Playwright)
```bash
npm run db:test:up        # sobe o PostgreSQL de teste
npm run db:test:down      # apaga container e volumes de teste
npm run db:test:migrate   # aplica migrations no banco de teste
npm run db:test:seed      # popula o banco de teste (rode antes de cada suíte)
npx playwright install chromium   # baixa o browser (só na primeira vez; `npm install` não inclui)
npm run test:e2e          # suíte completa (sobe o Next com .env.test sozinho)
npm run test:e2e:ui       # suíte com interface visual do Playwright
npm run test:e2e:headed   # suíte com browser visível
```
Recomendações: prefira `--workers=1` em runs instáveis (os testes compartilham o banco); se uma run abortar no meio, rode `db:test:seed` de novo antes da próxima (o teardown reseeda ao fim de runs completas, mas não de runs interrompidas).

### Qualidade
```bash
npm run lint           # ESLint
npx tsc --noEmit       # checagem de tipos (sem emitir arquivos)
```

### Next.js
```bash
npm run dev            # inicia o servidor de desenvolvimento
npm run build          # gera build de produção
npm run start          # inicia o servidor de produção
```

### Ordem correta para iniciar o projeto do zero
```bash
npm run db:dev:up
npm run db:migrate
npm run db:seed        # só na primeira vez
npm run dev
```

### Produção (Neon)
```bash
NODE_ENV=production npm run db:prod:deploy   # aplica migrations na Neon
```
