---
name: api-layer
description: Guia passo a passo para criar a camada de API de uma entidade existente no schema Prisma
---

# API Layer

Use este guia para criar a camada de API de uma entidade que já existe no schema Prisma.
O schema, tipos e Zod schemas já estão definidos — este guia cobre route handlers, services, cliente HTTP e hooks.

## Contrato das camadas

| Camada | Pode | Não pode |
|---|---|---|
| `src/app/api/**/route.ts` | auth (`apiHandler`/`protectedApiHandler`), Zod (`safeParse` + `validationError`), status codes, delegar ao service | `prisma.*`, regra de negócio, `$transaction` |
| `src/services/*.service.ts` | `prisma.*`, regras de negócio (`BusinessError`), `$transaction` | `NextResponse`, `fetch`, toast |
| `src/lib/api/*.ts` | `fetch` wrappers | `prisma.*`, `useQuery` |
| `src/hooks/**/queries.ts` | query key factory, `queryOptions`, `useEntityMutations`, invalidate, toast | `fetch` direto, `prisma.*` |

Regra de verificação: `prisma.*` só existe em `src/services/` (exceto `src/lib/prisma.ts` singleton e `auth.ts`).

---

## 1. Service (`src/services/entities.service.ts`)

Toda lógica de banco mora aqui. Rotas nunca chamam `prisma.*` direto.

```ts
import { prisma } from '@/lib/prisma'
import { BusinessError } from '@/lib/api-handler'

export const EntitiesService = {
  async findAll() {
    return prisma.entity.findMany({ orderBy: { createdAt: 'desc' } })
  },

  async create(data: CreateEntityInput) {
    return prisma.entity.create({ data })
  },
}
```

Regras de negócio usam `BusinessError(message, statusCode)` — o `apiHandler` converte em resposta HTTP (ex: 409 vaga ocupada). Erros Prisma (`P2002` → 409, `P2025` → 404) já são tratados em `handlePrismaError`.

---

## 2. Route Handlers

### `src/app/api/entities/route.ts`

```ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler, protectedApiHandler, validationError } from '@/lib/api-handler'
import { EntitiesService } from '@/services/entities.service'
import { createEntitySchema } from '@/schemas/entity.schema'

export async function GET(_req: NextRequest) {
  return apiHandler(async () => {
    const entities = await EntitiesService.findAll()
    return NextResponse.json({ data: entities })
  })
}

export async function POST(req: NextRequest) {
  return protectedApiHandler(async () => {
    const body = await req.json()
    const parsed = createEntitySchema.safeParse(body)
    if (!parsed.success) return validationError(parsed.error)
    const entity = await EntitiesService.create(parsed.data)
    return NextResponse.json(entity, { status: 201 })
  })
}
```

### `src/app/api/entities/[id]/route.ts`

```ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler, protectedApiHandler, validationError } from '@/lib/api-handler'
import { EntitiesService } from '@/services/entities.service'
import { updateEntitySchema } from '@/schemas/entity.schema'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const { id } = await params
    const entity = await EntitiesService.findById(id)
    if (!entity) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
    return NextResponse.json(entity)
  })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return protectedApiHandler(async () => {
    const { id } = await params
    const body = await req.json()
    const parsed = updateEntitySchema.safeParse(body)
    if (!parsed.success) return validationError(parsed.error)
    const entity = await EntitiesService.update(id, parsed.data)
    return NextResponse.json(entity)
  })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return protectedApiHandler(async () => {
    const { id } = await params
    await EntitiesService.delete(id)
    return new NextResponse(null, { status: 204 })
  })
}
```

> **Regras:**
> - Rotas públicas (GET) usam `apiHandler`
> - Rotas que modificam dados usam `protectedApiHandler`
> - DELETE usa `protectedApiHandler` sem role, exceto na entidade User onde todo o CRUD requer `{ role: 'ADMIN' }`
> - Sempre `safeParse` + `validationError(error)` (nunca `parse` direto nas rotas)
> - DELETE retorna 204 No Content (sem body)
> - POST retorna 201
> - Params de rota dinâmica são Promise no Next.js 16 — sempre `await params`

---

## 3. Transações (`$transaction`)

Use `prisma.$transaction` quando houver **2+ escritas** que precisam ser atômicas (tudo-ou-nada) ou **lote** (RF_F2 "Avaliar Inscrição").

```ts
// Lote atômico por projeto (só DB dentro da transação)
async updateManyStatus(projectId: string, updates: { id: string; status: Status }[]) {
  return prisma.$transaction((tx) =>
    Promise.all(
      updates.map(({ id, status }) =>
        tx.registration.update({ where: { id, projectId }, data: { status } }),
      ),
    ),
  )
}
```

Referência: `src/services/payment-method.service.ts` (`create`/`update`/`reorder` todos transacionais).

**Nunca colocar dentro da transação:** envio de email (Resend), upload/limpeza R2, `fetch` externo. Padrão RF_F2: commita o DB primeiro, depois dispara emails fora coletando `notifyFailures` — falha de email não desfaz o status (ers.pdf alternativa 8.1.1).

**Não precisa de `$transaction`:** nested-write atômico em 1 statement (ex: `teamMember.update({ areas: { deleteMany: {}, create } })`), single-op CRUD, deletes com `onDelete: Cascade`.

---

## 4. Cliente HTTP (`src/lib/api/entities.ts`)

```ts
import type { Entity, EntityFilters } from '@/types'
import type { CreateEntityInput, UpdateEntityInput } from '@/schemas/entity.schema'

export const EntitiesApi = {
  async findAll(filters?: EntityFilters): Promise<Entity[]> {
    const params = new URLSearchParams()
    if (filters?.search) params.set('search', filters.search)
    const query = params.toString()
    const res = await fetch(`/api/entities${query ? `?${query}` : ''}`)
    if (!res.ok) throw new Error('Erro ao buscar')
    return res.json()
  },

  async findById(id: string): Promise<Entity> {
    const res = await fetch(`/api/entities/${id}`)
    if (!res.ok) throw new Error('Não encontrado')
    return res.json()
  },

  async create(data: CreateEntityInput): Promise<Entity> {
    const res = await fetch('/api/entities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) throw new Error('Erro ao criar')
    return res.json()
  },

  async update(id: string, data: UpdateEntityInput): Promise<Entity> {
    const res = await fetch(`/api/entities/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) throw new Error('Erro ao atualizar')
    return res.json()
  },

  async delete(id: string): Promise<void> {
    const res = await fetch(`/api/entities/${id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('Erro ao deletar')
  },
}
```

---

## 5. Hooks TanStack Query (`src/hooks/entities/queries.ts`)

```ts
import { useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { toast } from 'sonner'
import { EntitiesApi } from '@/lib/api/entities'
import { getErrorMessage } from '@/lib/utils'
import type { EntityFilters } from '@/types'

// Query key factory — padrão obrigatório
export const entityKeys = {
  all: ['entities'] as const,
  lists: () => [...entityKeys.all, 'list'] as const,
  list: (filters?: EntityFilters) => [...entityKeys.lists(), filters] as const,
  details: () => [...entityKeys.all, 'detail'] as const,
  detail: (id: string) => [...entityKeys.details(), id] as const,
}

export const entitiesQueryOptions = (filters?: EntityFilters) =>
  queryOptions({
    queryKey: entityKeys.list(filters),
    queryFn: () => EntitiesApi.findAll(filters),
  })

export const entityQueryOptions = (id: string | undefined) =>
  queryOptions({
    queryKey: entityKeys.detail(id ?? ''),
    queryFn: () => EntitiesApi.findById(id!),
    enabled: !!id,
  })

export function useEntities(filters?: EntityFilters) {
  return useQuery(entitiesQueryOptions(filters))
}

export function useEntity(id: string) {
  return useQuery(entityQueryOptions(id))
}

// Mutações agrupadas num único hook
export function useEntityMutations() {
  const queryClient = useQueryClient()

  const onSuccess = (message: string) => {
    queryClient.invalidateQueries({ queryKey: entityKeys.all })
    toast.success(message)
  }

  const onError = (error: unknown, action: string) => {
    toast.error(`Falha ao ${action}`, { description: getErrorMessage(error) })
  }

  const create = useMutation({
    mutationFn: EntitiesApi.create,
    onSuccess: () => onSuccess('Criado com sucesso!'),
    onError: (e) => onError(e, 'criar'),
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: unknown }) => EntitiesApi.update(id, data),
    onSuccess: () => onSuccess('Atualizado!'),
    onError: (e) => onError(e, 'atualizar'),
  })

  const remove = useMutation({
    mutationFn: EntitiesApi.delete,
    onSuccess: () => onSuccess('Removido.'),
    onError: (e) => onError(e, 'remover'),
  })

  return {
    create,
    update,
    remove,
    isPending: create.isPending || update.isPending || remove.isPending,
  }
}
```

> **Regras TanStack Query:**
> - Sempre usar object signature: `useQuery({ queryKey, queryFn })`
> - Query key factory obrigatória — nunca hardcodar arrays de key inline
> - `queryOptions()` para configs reutilizáveis
> - Invalidar sempre com `entityKeys.all` após mutação (+ keys relacionadas se a entidade aparece em outras telas)
> - Create/update/delete ficam juntos em `useEntityMutations()`

---

## Checklist

- [ ] `src/services/entities.service.ts` (único lugar com `prisma.*`)
- [ ] `src/app/api/entities/route.ts`
- [ ] `src/app/api/entities/[id]/route.ts`
- [ ] `src/lib/api/entities.ts`
- [ ] `src/hooks/entities/queries.ts`
- [ ] `npx tsc --noEmit` sem erros
