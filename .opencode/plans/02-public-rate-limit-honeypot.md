# 02 — Rate Limit + Honeypot nas Rotas Públicas

## Problema

- Zero proteção anti-bot hoje (grep por `rate-limit|ratelimit|upstash|arcjet|captcha|turnstile|honeypot`
  em `src/` retorna vazio).
- Rotas públicas sem autenticação aceitam POSTs ilimitados:
  - `POST /api/registrations` (`src/app/api/registrations/route.ts:27` via `apiHandler`)
  - `POST /api/fiscal-notes` (pública, sem auth)
  - `POST /api/contact` (pública, sem auth)
- Um bot pode encher o banco de inscrições/notas em segundos (spam + custo Resend/R2).

## Decisões (aprovadas)

- **In-memory por IP + honeypot agora.** Sem dependências, sem chaves, suficiente pro escopo acadêmico.
- **Turnstile (Cloudflare) só se houver pressão real de bots.** É grátis ($0/mês, verificações ilimitadas,
  plano Free), mas exige conta + `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY` + widget + verificação server-side.
  Documentado como passo futuro no fim deste plano — NÃO implementar agora.
- **Login NÃO precisa de nada:** Better Auth já rate-limita em produção por padrão
  (`/sign-in/email`: 3 tentativas/10s por IP; geral 100 req/60s). Nada a fazer em `src/auth.ts`.

## Diagnóstico (referências)

| Arquivo | Estado |
|---|---|
| `src/lib/api-handler.ts` | `BusinessError(message, statusCode)` já vira resposta HTTP — usar `new BusinessError('Muitas tentativas...', 429)` |
| `src/app/api/registrations/route.ts:27` | `POST` público, valida `publicRegistrationSchema` e delega |
| `volunteer-modal.tsx` | form controlado por RHF; honeypot entra como campo registrado porém oculto via CSS |
| `proxy.ts` (raiz de `src/`) | checar se há acesso a headers por lá; IP deve vir de `x-forwarded-for` → `x-real-ip` → socket |

## Implementação

### 1. Novo `src/lib/rate-limit.ts` — sliding window in-memory

```ts
// Mapa chave -> timestamps. Chave = `${route}:${ip}`.
// Sem dependências; em serverless/multi-instância cada instância tem seu contador
// (limitação aceita e documentada — ver "Limites conhecidos").

const hits = new Map<string, number[]>()

export function checkRateLimit(opts: { key: string; limit: number; windowMs: number }): boolean {
  const now = Date.now()
  const arr = (hits.get(opts.key) ?? []).filter((t) => now - t < opts.windowMs)
  if (arr.length >= opts.limit) {
    hits.set(opts.key, arr)
    return false
  }
  arr.push(now)
  hits.set(opts.key, arr)
  return true
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0]!.trim()
  return req.headers.get('x-real-ip') ?? 'unknown'
}

// Limpeza periódica para não vazar memória (a cada 10 min, descarta janelas expiradas).
```

Limites propostos (constantes exportadas, fácil de ajustar):

| Rota | Limite |
|---|---|
| `POST /api/registrations` | 5 req / 60s por IP |
| `POST /api/fiscal-notes` | 10 req / 60s por IP |
| `POST /api/contact` | 10 req / 60s por IP |

### 2. Aplicar nas 3 rotas (padrão)

```ts
import { checkRateLimit, getClientIp, PUBLIC_LIMITS } from '@/lib/rate-limit'
import { BusinessError } from '@/lib/api-handler'

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const ip = getClientIp(req)
    if (!checkRateLimit({ key: `registrations:${ip}`, ...PUBLIC_LIMITS.registrations })) {
      throw new BusinessError('Muitas tentativas. Aguarde um minuto.', 429)
    }
    // ... resto igual (safeParse + service)
  })
}
```

Repetir o bloco nas rotas `fiscal-notes` e `contact` com suas chaves/limites.
NADA muda em rotas autenticadas (`PATCH /api/registrations/batch` etc.).

### 3. Honeypot no modal de voluntário (+ servidor)

Form (`volunteer-modal.tsx`):

```tsx
// campo armadilha: invisível para humanos (off-screen, NÃO type="hidden" — bots preenchem igual)
<input
  type="text"
  tabIndex={-1}
  autoComplete="off"
  aria-hidden="true"
  className="absolute -left-[9999px] h-px w-px opacity-0"
  {...register('website')}
/>
```

Schema (`publicRegistrationSchema` em `registration.schema.ts`):

```ts
website: z.string().max(100).optional(), // honeypot — deve vir vazio
```

Rota (`POST /api/registrations`, ANTES do rate limit para não gastar janela com bot):

```ts
const { website, ...rest } = parsed.data // ou checar parsed.data.website
if (website && website.trim() !== '') {
  return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 })
}
```

Regras:
- Mensagem genérica de propósito (não revelar que é honeypot).
- `website` NUNCA chega ao service (destructure fora).
- Escopo: só o modal de voluntário agora. Contato/notas ficam como extensão futura
  (o rate limit já cobre as 3 rotas).

### 4. Limites conhecidos (documentar no código)

- Contador por instância: em serverless com N instâncias o limite efetivo multiplica.
  Aceitável no escopo (Vercel hobby / VPS single-instance). Se migrar, trocar o `Map`
  por Redis/Upstash mantendo a mesma interface `checkRateLimit`.
- `trust proxy`: atrás de proxy/CDN usar o primeiro IP de `x-forwarded-for`
  (spoofável sem proxy confiável — documentado; mitigado pelo honeypot em conjunto).

## Passo futuro (NÃO implementar agora) — Turnstile

Se bots reais aparecerem:
1. Conta Cloudflare → widget Turnstile (Free, ilimitado) → `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` nos `.env.*` (+ `.env.example`).
2. Widget no `volunteer-modal.tsx` (invisível), token vai no body.
3. `publicRegister` (ou a rota) verifica em `https://challenges.cloudflare.com/turnstile/v0/siteverify` antes de persistir; falha → 400 genérico.
4. Login continua sem Turnstile (Better Auth já limita).

## Arquivos a modificar

- `src/lib/rate-limit.ts` (criar)
- `src/app/api/registrations/route.ts`
- `src/app/api/fiscal-notes/route.ts`
- `src/app/api/contact/route.ts` (checar nome real do arquivo de rota de contato)
- `src/schemas/registration.schema.ts` (campo `website`)
- `src/app/(public)/projects/[slug]/_sections/volunteer-modal.tsx` (input honeypot)

## Verificação

```bash
npx tsc --noEmit
npm run lint
```

Checklist:
- [ ] 6 POSTs rápidos em `/api/registrations` → os 5 primeiros 201, o 6º 429 `{ error }`
- [ ] POST com `website: "http://spam"` → 400 e NENHUMA linha criada (conferir count antes/depois)
- [ ] POST normal sem `website` → 201
- [ ] Contact e fiscal-notes retornam 429 após o limite
- [ ] Rotas autenticadas e fluxo batch RF_F2 inalterados
- [ ] E2E: novo teste honeypot (400 + count igual) — sem teste de 429 na suíte (poluiria o banco; verificado via curl manual)
