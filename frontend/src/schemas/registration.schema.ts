import { z } from 'zod'

export const createRegistrationSchema = z.object({
  message: z.string().optional(),
  volunteerId: z.string().min(1, 'Voluntário obrigatório'),
  projectId: z.string().min(1, 'Projeto obrigatório'),
})

export const updateRegistrationSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED'], { message: 'Status inválido' }),
  message: z.string().optional(),
})

export const publicRegistrationSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(255, 'Máximo 255 caracteres'),
  email: z.string().email('Email inválido').max(255, 'Máximo 255 caracteres'),
  phone: z
    .string()
    .max(20, 'Telefone inválido')
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined
      return v.replace(/\D/g, '')
    })
    .refine((v) => v === undefined || /^\d{10,11}$/.test(v), 'Telefone inválido (use DDD + número)'),
  message: z.string().max(2000, 'Máximo 2000 caracteres').optional(),
  projectId: z.string().min(1),
  website: z.string().max(100).optional(), // honeypot — deve vir vazio (ver POST /api/registrations)
})

export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>
export type UpdateRegistrationInput = z.infer<typeof updateRegistrationSchema>
export type PublicRegistrationInput = z.infer<typeof publicRegistrationSchema>
// Tipo dos valores do form (lado input do schema, antes do transform)
export type PublicRegistrationFormInput = z.input<typeof publicRegistrationSchema>

export const batchUpdateRegistrationSchema = z.object({
  projectId: z.string().min(1, 'Projeto obrigatório'),
  updates: z
    .array(
      z.object({
        id: z.string().min(1, 'Inscrição obrigatória'),
        status: z.enum(['PENDING', 'APPROVED', 'REJECTED'], { message: 'Status inválido' }),
      }),
    )
    .min(1, 'Nenhuma alteração a salvar')
    .max(100, 'Máximo 100 inscrições por lote'),
})

export type BatchUpdateRegistrationInput = z.infer<typeof batchUpdateRegistrationSchema>
