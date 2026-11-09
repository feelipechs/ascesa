import { z } from 'zod'
import { PIX_KEY_TYPES, PIX_KEY_TYPE_LABELS, isValidPixKey, type PixKeyType } from '@/lib/pix-key'

const pixKeyTypeEnum = z.enum(PIX_KEY_TYPES)

const PIX_KEY_ERRORS: Record<PixKeyType, string> = {
  CPF: 'CPF inválido — confira os dígitos',
  CNPJ: 'CNPJ inválido — confira os dígitos',
  PHONE: 'Telefone inválido — use DDD + número',
  EMAIL: 'E-mail inválido',
  EVP: 'Chave aleatória inválida — formato UUID',
}

const pixConfigSchema = z.object({
  keyType: pixKeyTypeEnum,
  key: z.string().trim().min(1, 'Chave PIX obrigatória').max(255, 'Máximo 255 caracteres'),
  receiverName: z.string().trim().min(1, 'Nome do recebedor obrigatório').max(255, 'Máximo 255 caracteres'),
  receiverCity: z.string().trim().min(1, 'Cidade obrigatória').max(255, 'Máximo 255 caracteres'),
})

const bankConfigSchema = z.object({
  bankName: z.string().trim().min(1, 'Nome do banco obrigatório').max(255, 'Máximo 255 caracteres'),
  agency: z
    .string()
    .trim()
    .min(1, 'Agência obrigatória')
    .max(20, 'Máximo 20 caracteres')
    .regex(/^[0-9.\-/]+$/, 'Use apenas números, pontos, hífens ou barras'),
  account: z
    .string()
    .trim()
    .min(1, 'Conta obrigatória')
    .max(20, 'Máximo 20 caracteres')
    .regex(/^[0-9.\-/]+$/, 'Use apenas números, pontos, hífens ou barras'),
  accountType: z.string().trim().max(20, 'Tipo de conta inválido').optional().nullable(),
})

const baseCreatePaymentMethodSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PIX'),
    label: z.string().trim().min(1, 'Label obrigatório').max(255, 'Máximo 255 caracteres'),
    instructions: z.string().trim().max(5000, 'Máximo 5000 caracteres').optional().nullable(),
    ...pixConfigSchema.shape,
  }),
  z.object({
    type: z.literal('BANK_TRANSFER'),
    label: z.string().trim().min(1, 'Label obrigatório').max(255, 'Máximo 255 caracteres'),
    instructions: z.string().trim().max(5000, 'Máximo 5000 caracteres').optional().nullable(),
    ...bankConfigSchema.shape,
  }),
  z.object({
    type: z.literal('CASH'),
    label: z.string().trim().min(1, 'Label obrigatório').max(255, 'Máximo 255 caracteres'),
    instructions: z.string().trim().max(5000, 'Máximo 5000 caracteres').optional().nullable(),
  }),
])

// Validação de plausibilidade da chave (formato + dígitos verificadores).
// Não prova existência/titularidade — só pega erro de digitação. O tipo da
// chave (e o tipo do método) é imutável após a criação.
export const createPaymentMethodSchema = baseCreatePaymentMethodSchema.superRefine((val, ctx) => {
  if (val.type === 'PIX' && !isValidPixKey(val.keyType, val.key)) {
    ctx.addIssue({ code: 'custom', path: ['key'], message: PIX_KEY_ERRORS[val.keyType] })
  }
})

// Tipo e tipo de chave são imutáveis: update nunca recebe `type`, `keyType`
// nem `order`. A ordem é gerenciada exclusivamente via PATCH /reorder
// (drag-and-drop). Campos de config são opcionais para permitir atualização
// parcial (ex: só o label); o service mescla com os valores existentes — e
// revalida a chave contra o keyType persistido quando ela é alterada.
export const updatePaymentMethodSchema = z.object({
  label: z.string().trim().min(1, 'Label obrigatório').max(255, 'Máximo 255 caracteres').optional(),
  instructions: z.string().trim().max(5000, 'Máximo 5000 caracteres').optional().nullable(),
  key: z.string().trim().min(1, 'Chave PIX obrigatória').max(255, 'Máximo 255 caracteres').optional(),
  receiverName: z
    .string()
    .trim()
    .min(1, 'Nome do recebedor obrigatório')
    .max(255, 'Máximo 255 caracteres')
    .optional(),
  receiverCity: z.string().trim().min(1, 'Cidade obrigatória').max(255, 'Máximo 255 caracteres').optional(),
  bankName: z.string().trim().min(1, 'Nome do banco obrigatório').max(255, 'Máximo 255 caracteres').optional(),
  agency: z
    .string()
    .trim()
    .min(1, 'Agência obrigatória')
    .max(20, 'Agência inválida')
    .regex(/^[0-9.\-/]+$/, 'Use apenas números, pontos, hífens ou barras')
    .optional(),
  account: z
    .string()
    .trim()
    .min(1, 'Conta obrigatória')
    .max(20, 'Conta inválida')
    .regex(/^[0-9.\-/]+$/, 'Use apenas números, pontos, hífens ou barras')
    .optional(),
  accountType: z.string().trim().max(20, 'Tipo de conta inválido').optional().nullable(),
})

export const reorderPaymentMethodSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1, 'ID obrigatório'),
        order: z.coerce.number().int('Ordem deve ser um número inteiro').min(0, 'Ordem deve ser maior ou igual a 0'),
      })
    )
    .min(1, 'Informe ao menos 1 item')
    .max(100, 'Máximo 100 itens por operação')
    .refine((items) => new Set(items.map((i) => i.id)).size === items.length, {
      message: 'IDs duplicados na lista de reordenação',
    }),
})

export type CreatePaymentMethodInput = z.infer<typeof createPaymentMethodSchema>
export type UpdatePaymentMethodInput = z.infer<typeof updatePaymentMethodSchema>
export type ReorderPaymentMethodInput = z.infer<typeof reorderPaymentMethodSchema>
export { PIX_KEY_TYPE_LABELS, type PixKeyType }
