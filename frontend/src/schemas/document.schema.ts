import { z } from 'zod'

const MIN_YEAR = 1990
const MAX_YEAR = new Date().getFullYear() + 1

export const createDocumentSchema = z.object({
  title: z.string().min(1, 'Título obrigatório').max(255, 'Máximo 255 caracteres'),
  description: z.string().max(500, 'Máximo 500 caracteres').optional(),
  fileUrl: z
    .string()
    .url('URL do arquivo inválida')
    .refine((v) => v.startsWith('https://'), 'URL do arquivo deve usar HTTPS'),
  year: z.coerce
    .number()
    .int('Ano inválido')
    .min(MIN_YEAR, `Ano deve ser a partir de ${MIN_YEAR}`)
    .max(MAX_YEAR, `Ano deve ser até ${MAX_YEAR}`)
    .optional(),
  categoryId: z.string().min(1, 'Categoria obrigatória'),
})

export const updateDocumentSchema = createDocumentSchema.partial()

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>
