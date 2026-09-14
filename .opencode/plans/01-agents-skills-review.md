# 01 — Revisão AGENTS.md e Skills

## Problema

- `AGENTS.md` mora em `frontend/AGENTS.md` (558 linhas), raiz sem contexto. Discovery fragmentado.
- `AGENTS.md` duplica `CONVENTIONS.md` e divergiu do código: diz que `getProjectsWithVolunteers()` inclui `message` no select, mas `src/services/project.service.ts` retorna escalares por padrão (sem select explícito) — doc confuso.
- Skill `api-layer/SKILL.md` ensina padrão atrasado: route com `prisma.*` direto + `.parse()`. Padrão real é `route (apiHandler + safeParse + validationError) → service (Prisma + BusinessError) → lib/api (fetch) → hooks (TanStack Query)`. Não cita `services/`, `BusinessError`, `handlePrismaError`, nem transações.
- Skill `ui/SKILL.md` está boa — manter, só pequenos ajustes.

## Implementação

### 1. Contexto raiz
- Criar `AGENTS.md` fino na raiz com: o que é o projeto, onde está o app (`frontend/`), link para `frontend/AGENTS.md`, e regra "commits em inglês, conventional commits".
- Não duplicar conteúdo; raiz só roteia.

### 2. Enxugar `frontend/AGENTS.md`
- Apontar para `CONVENTIONS.md` em vez de duplicar convenções de componente.
- Corrigir seção `getProjectsWithVolunteers` (escalares vêm por padrão; `message` já disponível).
- Atualizar seção "Voluntários em Projetos" pós-batch (Fase 02): documentar endpoint `PATCH /api/registrations/batch` em vez de loop N×PUT.
- Adicionar tabela de camadas (ver plano 03) + regra "Prisma só em `services/`".

### 3. Reescrever `api-layer/SKILL.md`
- Trocar exemplos `prisma` direto por `route → service`.
- Exigir `safeParse + validationError`, `BusinessError`, códigos (201 POST, 204 DELETE, 404/409 via `handlePrismaError`).
- Nova seção "Transações (`$transaction`)": quando usar (2+ escritas, lote tudo-ou-nada), email/R2 sempre fora, exemplo `payment-method.service.ts` como referência.
- Checklist final com `npx tsc --noEmit`.

### 4. `ui/SKILL.md`
- Manter. Só adicionar nota `areaIconMap` + `sanitizeHtml` já cobertas no AGENTS (evitar duplicar).

## Arquivos a modificar
- `AGENTS.md` (criar, raiz)
- `frontend/AGENTS.md`
- `.opencode/skills/api-layer/SKILL.md`
- `.opencode/skills/ui/SKILL.md` (mínimo)

## Verificação
```bash
npx tsc --noEmit
npm run lint
```
Checklist:
- [ ] Skill `api-layer` gera rota+service novos sem correção manual
- [ ] Zero divergência doc vs código (camadas, handlers)
