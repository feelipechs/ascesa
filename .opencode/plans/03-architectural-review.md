# 03 — Revisão Arquitetural (lib / service / api / hooks)

## Diagnóstico

Separação real (sana, só mal documentada):
- `src/app/api/**/route.ts` = HTTP + auth (`apiHandler`/`protectedApiHandler`) + Zod (`safeParse + validationError`) + delega. Sem `prisma.*` direto.
- `src/services/*.service.ts` = único lugar com `prisma.*`, regras de negócio, `BusinessError`, `$transaction`.
- `src/lib/api/*.ts` = fetch clients (sem lógica).
- `src/hooks/**/queries.ts` = TanStack Query (keys factory, `queryOptions`, `useEntityMutations`, invalidate `entityKeys.all`).
- `src/lib/*` mistura client+server utils — ok, só documentar.

Vazamento pontual:
- `src/app/api/users/[id]/route.ts` com `hashPassword + account.update/create + user.update` (movido para `UserService` no plano 02).
- `team-member update` com `deleteMany+create` parece 2 escritas mas é **nested-write atômico** em 1 statement — não mexer.

## Implementação

### 1. Documentar contrato (só docs)
Adicionar no `frontend/AGENTS.md` tabela:
| Camada | Pode | Não pode |
|---|---|---|
| route | auth, Zod, status code, delegar a service | `prisma.*`, regra de negócio, `$transaction` |
| service | `prisma.*`, `BusinessError`, `$transaction` | `NextResponse`, `fetch`, toast |
| lib/api | `fetch` | `prisma.*`, `useQuery` |
| hooks | Query keys, invalidate, toast | `fetch` direto sem `lib/api`, `prisma.*` |

### 2. Regra de verificação (sem tooling novo)
- `rg "prisma\." src/app/api` deve retornar vazio (rotas nunca tocam o banco direto).
- Exceções de leitura aceitas em Server Components (`src/app/layout.tsx`, `src/app/admin/page.tsx`, `contact-map.tsx`) e infra (`src/lib/media.ts`, `auth.ts`) — documentadas no `frontend/AGENTS.md`. Escritas sempre via `services/`.
- Se uma rota nova precisar de `prisma`, mover para service.

### 3. `lib/` — só classificar no doc (sem mover arquivos)
- client+server: `utils.ts`, `password.ts`, `utils-date.ts`
- client: `sanitize.ts`, `area-icon-map.ts`, `animal-labels.ts`
- server: `prisma.ts`, `resend.ts`, `r2.ts`, `api-handler.ts`, `pagination.ts`

## Arquivos a modificar
- `frontend/AGENTS.md` (nova seção "Contrato das camadas")
- `.opencode/skills/api-layer/SKILL.md` (espelhar contrato)
- Código: só o move do plano 02 (`users/[id]` → `UserService`). Nada mais.

## Verificação
```bash
rg "prisma\." src/app/api | head
npx tsc --noEmit
npm run lint
```
Checklist:
- [ ] Zero `prisma.*` em `src/app/api/` (escritas só em `services/`; leituras em Server Components documentadas como exceção)
- [ ] Contrato documentado e sem contradição com skills
