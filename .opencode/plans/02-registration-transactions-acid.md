# 02 — Transações ACID no Avaliar Inscrição (RF_F2)

## Problema (ers.pdf p.16, RF_F2)

Spec exige:
- Lote atômico: "todas ou nenhuma, por projeto" (fluxo 7, alternativa 7.1.1 = rollback + erro + volta ao passo 5).
- Email fora da transação: falha no Resend não desfaz status; registra + avisa quais voluntários (alternativa 8.1.1).

Código atual viola:
- `src/app/admin/projects/_sections/project-volunteers-sheet.tsx` faz `for...of + updateStatus.mutateAsync(PUT /api/registrations/[id])` N vezes. Falha parcial = inconsistente.
- `src/services/registration.service.ts updateStatus()` faz `update + EmailService...catch(console.error)` — admin nunca sabe quem não foi notificado.
- Mesmo agregado, RF_F1: `publicRegister()` faz `count(vacancies) + upsertByEmail + create` sem transação (race + órfão).
- Bônus: `PUT /api/users/[id]` faz `account.update/create + user.update` na rota sem transação.

Referência boa: `src/services/payment-method.service.ts` (todos com `$transaction`).

## Implementação

### 1. `RegistrationService.updateManyStatus(projectId, updates: {id, status}[])`
- Só DB, sem email dentro.
- `prisma.$transaction(tx => Promise.all(updates.map(... tx.registration.update({ where: { id, projectId }, ... }))))`.
- `where: {id, projectId}` garante escopo por projeto (spec "por projeto").
- Schema Zod novo `batchUpdateRegistrationSchema` em `src/schemas/registration.schema.ts` (max 100 itens).

### 2. Rota batch protegida
- `PATCH /api/registrations/batch` via `protectedApiHandler`, `safeParse + validationError`.
- Fluxo: valida → `updateManyStatus()` (transação) → **depois** dispara emails um a um com `try/catch` coletando `notifyFailures: { registrationId, email }[]`.
- Retorno: `{ updated, notifyFailures }` status 200. Falha de DB → 500, front mantém `pendingChanges` (7.1.1). Falha de email → 200 com `notifyFailures` (8.1.1).
- Justificativa PATCH: atualização parcial de um único campo (`status`) numa coleção; idempotente por item; coerente com `PUT /[id]` individual existente.

### 3. `updateStatus(id)` individual
- Manter para compatibilidade: update + email fora + retornar `{ registration, emailFailed }` em vez de só `console.error`.

### 4. Frontend `ProjectVolunteersSheet`
- `handleSave()`: 1 chamada batch em vez de loop.
- Toast: sucesso → `success`; com `notifyFailures` → `warning` listando emails; erro 500 → `error` e **não** limpa `pendingChanges`.
- Adicionar `updateManyStatus` em `src/lib/api/registrations.ts` + mutation batch em `src/hooks/registrations/queries.ts` (invalidar `registrationKeys.all` + `volunteerKeys.all` + `projectKeys.all`).

### 5. `publicRegister` (RF_F1, mesmo agregado)
- Envolver `upsertByEmail + create` (+ check `vacancies`) em `prisma.$transaction`. Volume baixo da ONG: transação simples basta; documentar race residual de `count` sob concorrência extrema.

### 6. `UserService.update` com senha
- Mover lógica de `src/app/api/users/[id]/route.ts` para `UserService.updateWithPassword()` com `prisma.$transaction([account.upsert, user.update])`. Rota só valida + delega. Tipar com `Prisma.UserUpdateInput` (remove `Record<string, unknown>`).

### Não transacionar
- `cleanupOrphanedMedia`/R2, `sendContactEmail`, deletes com cascade, `aggregate+create(order)` (race aceitável).

## Arquivos a modificar
- `src/services/registration.service.ts`
- `src/schemas/registration.schema.ts`
- `src/app/api/registrations/batch/route.ts` (criar)
- `src/lib/api/registrations.ts`
- `src/hooks/registrations/queries.ts`
- `src/app/admin/projects/_sections/project-volunteers-sheet.tsx`
- `src/app/admin/projects/_sections/projects-content.tsx` (passar `projectId`)
- `src/services/user.service.ts` + `src/app/api/users/[id]/route.ts`
- `frontend/AGENTS.md` (atualizar seção Voluntários)

## Verificação
```bash
npx tsc --noEmit
npm run lint
```
Checklist:
- [ ] Batch 2× concorrente no mesmo projeto → tudo-ou-nada
- [ ] Resend mockado falhando → status persiste + `notifyFailures` preenchido
- [ ] Erro DB → 500 e front mantém `pendingChanges`
- [ ] `PUT /api/registrations/[id]` individual continua funcionando
