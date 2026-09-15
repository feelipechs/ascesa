# 01 — Máscara e Validação do Telefone do Voluntário

## Problema

- O modal público de inscrição (`src/app/(public)/projects/[slug]/_sections/volunteer-modal.tsx:82-85`)
  usa `Input` puro para telefone: sem máscara, sem mensagem de erro (`errors.phone` nunca é renderizado).
- O form admin (`src/components/admin/forms/volunteer-form.tsx:102-113`) usa `MaskInput` + `brPhoneMask`
  e salva **dígitos sem máscara** (`onValueChange={(_masked, unmasked) => field.onChange(unmasked)}`).
  Resultado: banco inconsistente — admin salva `11999999999`, público salva texto cru (`(11) 99999-9999` ou qualquer coisa).
- Schemas aceitam qualquer string até 20 chars, sem checar formato:
  - `src/schemas/registration.schema.ts:17` — `phone: z.string().max(20).optional()`
  - `src/schemas/volunteer.schema.ts:6` — idem
- Contato não tem campo telefone (`contact-form.tsx` só tem name/email/subject/message) — nada a fazer lá.
- Telefone de `site-settings` (admin, uso interno) segue sem máscara — fora de escopo por baixo valor.

## Diagnóstico (referências)

| Arquivo:linha | Estado |
|---|---|
| `volunteer-modal.tsx:37-45` | `useForm` + `register('phone')` direto, sem `Controller` |
| `volunteer-modal.tsx:82-85` | `Input` puro, sem erro exibido |
| `volunteer-form.tsx:102-113` | padrão-alvo: `Controller` + `MaskInput mask={brPhoneMask}` + `onValueChange` salvando `unmasked` |
| `lib/mask-patterns.ts:5-9` | `brPhoneMask`: pattern `(##) #####-####`, validate 10–11 dígitos |
| `registration.schema.ts:14-20` | `publicRegistrationSchema` — phone sem formato |

## Implementação

### 1. `volunteer-modal.tsx` — MaskInput + erro visível

```tsx
import { Controller } from 'react-hook-form'
import { MaskInput } from '@/components/ui/mask-input'
import { brPhoneMask } from '@/lib/mask-patterns'

const { register, handleSubmit, reset, control, formState: { errors } } = useForm<PublicRegistrationInput>(...)

// campo telefone:
<Controller
  name="phone"
  control={control}
  render={({ field }) => (
    <MaskInput
      id="phone"
      placeholder="(11) 99999-9999"
      mask={brPhoneMask}
      value={field.value ?? ''}
      onValueChange={(_masked, unmasked) => field.onChange(unmasked || undefined)}
    />
  )}
/>
{errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
```

Notas:
- Salvar `unmasked` (igual ao admin) para uniformizar o banco. `''` → `undefined` para o schema tratar como ausente.
- `defaultValues: { projectId }` mantido; phone continua opcional.

### 2. `registration.schema.ts` — validar dígitos no schema público

```ts
phone: z.preprocess(
  (v) => {
    if (typeof v !== 'string') return v
    const digits = v.replace(/\D/g, '')
    return digits === '' ? undefined : digits
  },
  z.string().max(20, 'Telefone inválido')
    .refine((v) => /^\d{10,11}$/.test(v), 'Telefone inválido (use DDD + número)')
    .optional(),
),
```

### 3. `volunteer.schema.ts` — mesma regra (admin + API)

Aplicar o MESMO `preprocess` + `refine` no `phone` de `createVolunteerSchema`
(`updateVolunteerSchema` deriva via `.partial()`, herda automaticamente).
Motivo: o admin já salva dígitos via máscara; o schema passa a garantir o formato nas duas pontas
e impede texto cru via `PUT /api/volunteers/[id]` direto.

### 4. O que NÃO mexer

- `contact-form.tsx` / `contact.schema.ts` — sem campo telefone.
- `site-settings-form.tsx` — telefone/WhatsApp admin sem máscara (decisão: fora de escopo).
- `MaskInput` / `brPhoneMask` — já corretos, reutilizar sem alterar.
- `publicRegister()` no service — recebe dígitos já normalizados; sem mudança.

## Arquivos a modificar

- `src/app/(public)/projects/[slug]/_sections/volunteer-modal.tsx`
- `src/schemas/registration.schema.ts`
- `src/schemas/volunteer.schema.ts`

## Verificação

```bash
npx tsc --noEmit
npm run lint
```

Checklist:
- [ ] Digitar no modal formata `(11) 99999-9999` em tempo real
- [ ] Telefone parcial (ex. 3 dígitos) exibe "Telefone inválido" e bloqueia submit
- [ ] Inscrição salva `phone` só com dígitos (conferir via `/admin/volunteers` ou Prisma Studio)
- [ ] `PUT /api/volunteers/[id]` com `phone: "abc"` retorna 400
- [ ] Campo vazio continua válido (telefone opcional)
- [ ] E2E existente de voluntários segue verde
