import { prisma } from '@/lib/prisma'
import { deleteFromR2 } from '@/lib/r2'

export async function getDocuments(params?: {
  search?: string
  categoryId?: string
  year?: number
  page?: number
  limit?: number
}) {
  const { search = '', categoryId = '', year, page = 1, limit = 10 } = params ?? {}

  const where = {
    ...(search && {
      OR: [
        { title: { contains: search, mode: 'insensitive' as const } },
        { description: { contains: search, mode: 'insensitive' as const } },
      ],
    }),
    ...(categoryId && { categoryId }),
    ...(year && { year }),
  }

  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where,
      include: { category: true },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.document.count({ where }),
  ])

  return {
    data: documents,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  }
}

export async function getDocumentById(id: string) {
  return prisma.document.findUnique({ where: { id }, include: { category: true } })
}

export async function createDocument(data: {
  title: string
  description?: string
  fileUrl: string
  year?: number
  categoryId: string
}) {
  return prisma.document.create({
    data,
    include: { category: true },
  })
}

export async function updateDocument(
  id: string,
  data: {
    title?: string
    description?: string
    fileUrl?: string
    year?: number
    categoryId?: string
  }
) {
  // Upload é content-addressed (mesma hash = mesma key em `r2.ts`), então a
  // URL antiga só pode ser removida do R2 se nenhum outro documento a usar.
  const current = await prisma.document.findUnique({
    where: { id },
    select: { fileUrl: true },
  })

  const updated = await prisma.document.update({
    where: { id },
    data,
    include: { category: true },
  })

  const oldFileUrl = current?.fileUrl
  if (oldFileUrl && data.fileUrl && data.fileUrl !== oldFileUrl) {
    const stillInUse = await prisma.document.count({ where: { fileUrl: oldFileUrl } })
    if (stillInUse === 0) {
      await deleteFromR2(oldFileUrl).catch((err) =>
        console.error('Falha ao remover arquivo antigo do R2:', err)
      )
    }
  }

  return updated
}

export async function deleteDocument(id: string) {
  const doc = await prisma.document.findUnique({ where: { id } })
  if (doc?.fileUrl) await deleteFromR2(doc.fileUrl)
  return prisma.document.delete({ where: { id } })
}
