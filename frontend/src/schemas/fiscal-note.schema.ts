import { z } from 'zod'
import { dateInputToISO } from '@/lib/utils-date'
import { isValidCNPJ } from '@/lib/pix-key'

const digitsOnly = (v: string) => v.replace(/\D/g, '')

export const createFiscalNoteSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('DETAILED'),
    // Mesmo padrão de normalização de `registration.schema.ts` (motor de máscara
    // já entrega dígitos) + dígitos verificadores reutilizados de `pix-key.ts`.
    cnpj: z
      .string()
      .transform(digitsOnly)
      .refine((v) => isValidCNPJ(v), 'CNPJ inválido (14 dígitos + verificador)'),
    emissionDate: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() !== '' ? dateInputToISO(v) : undefined),
      z.string().datetime().optional(),
    ),
    coo: z
      .string()
      .transform(digitsOnly)
      .refine((v) => v.length >= 1, 'COO é obrigatório')
      .refine((v) => v.length <= 12, 'COO inválido (máximo 12 dígitos)'),
    amount: z
      .number()
      .positive('Valor deve ser positivo')
      .max(1_000_000, 'Valor acima do limite permitido'),
  }),
  z.object({
    type: z.literal('ACCESS_KEY'),
    // Chave de NFe é numérica: 44 dígitos (validados também pela `accessKeyMask`).
    accessKey: z
      .string()
      .transform(digitsOnly)
      .refine((v) => /^\d{44}$/.test(v), 'Chave de acesso deve ter 44 dígitos'),
  }),
])

export type CreateFiscalNoteInput = z.infer<typeof createFiscalNoteSchema>
