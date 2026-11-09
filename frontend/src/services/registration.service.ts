import { prisma } from '@/lib/prisma'
import { calculatePaginationMeta } from '@/lib/pagination'
import { BusinessError } from '@/lib/api-handler'
import { Prisma } from '@/generated/prisma/client'
import type {
  UpdateRegistrationInput,
  PublicRegistrationInput,
  BatchUpdateRegistrationInput,
} from '@/schemas/registration.schema'
import { EmailService } from './email.service'
import type { RegistrationFilters } from '@/types'

const DEFAULT_LIMIT = 12

const registrationWithRelations = {
  volunteer: { select: { name: true, email: true } },
  project: { select: { title: true } },
} as const

type StatusUpdate = BatchUpdateRegistrationInput['updates'][number]

async function sendStatusEmail(
  status: StatusUpdate['status'],
  to: string,
  volunteerName: string,
  projectTitle: string,
): Promise<boolean> {
  try {
    if (status === 'APPROVED') {
      await EmailService.sendApprovedEmail({ to, volunteerName, projectTitle })
    } else if (status === 'REJECTED') {
      await EmailService.sendRejectedEmail({ to, volunteerName, projectTitle })
    }
    return false
  } catch (err) {
    console.error('Falha ao enviar email de status:', err)
    return true
  }
}

export const RegistrationService = {
  async findAll(filters: RegistrationFilters = {}) {
    const page = filters.page ?? 1
    const limit = filters.limit ?? DEFAULT_LIMIT
    const skip = (page - 1) * limit

    const where: Prisma.RegistrationWhereInput = {}
    if (filters.projectId) where.projectId = filters.projectId
    if (filters.volunteerId) where.volunteerId = filters.volunteerId
    if (filters.status) where.status = filters.status

    const [data, total] = await Promise.all([
      prisma.registration.findMany({
        where,
        include: {
          volunteer: { select: { id: true, name: true, email: true, phone: true } },
          project: { select: { id: true, title: true, slug: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.registration.count({ where }),
    ])

    return { data, meta: calculatePaginationMeta(total, page, limit) }
  },

  async findById(id: string) {
    return prisma.registration.findUnique({
      where: { id },
      include: {
        volunteer: { select: { id: true, name: true, email: true, phone: true } },
        project: { select: { id: true, title: true, slug: true, eventDate: true } },
      },
    })
  },

  async publicRegister(data: PublicRegistrationInput) {
    return prisma.$transaction(async (tx) => {
      const [project, registrationsCount] = await Promise.all([
        tx.project.findUnique({ where: { id: data.projectId }, select: { vacancies: true } }),
        // RF_F1: apenas PENDING/APPROVED ocupam vaga — REJECTED libera.
        tx.registration.count({
          where: { projectId: data.projectId, status: { not: 'REJECTED' } },
        }),
      ])

      // Sem isso, um projectId inválido viraria FK (P2003) traduzida pelo
      // handler global como "Não é possível excluir..." — sem sentido no POST.
      if (!project) {
        throw new BusinessError('Projeto não encontrado', 404)
      }

      if (project.vacancies != null && registrationsCount >= project.vacancies) {
        throw new BusinessError('Projeto não possui vagas disponíveis', 409)
      }

      const volunteer = await tx.volunteer.upsert({
        where: { email: data.email },
        update: { name: data.name, phone: data.phone ?? undefined },
        create: { name: data.name, email: data.email, phone: data.phone },
      })

      // @@unique([volunteerId, projectId]) — mensagem específica em vez do
      // 409 genérico do handler global ("Já existe um registro com esses dados").
      try {
        return await tx.registration.create({
          data: {
            volunteerId: volunteer.id,
            projectId: data.projectId,
            message: data.message,
            status: 'PENDING',
          },
        })
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new BusinessError('Você já está inscrito neste evento', 409)
        }
        throw err
      }
    })
  },

  /**
   * RF_F2 — lote atômico por projeto (ers.pdf 7.1.1: tudo-ou-nada).
   * Só persiste no DB; emails são disparados pela rota, fora da transação (8.1.1).
   */
  async updateManyStatus(projectId: string, updates: StatusUpdate[]) {
    return prisma.$transaction((tx) =>
      Promise.all(
        updates.map(({ id, status }) =>
          tx.registration.update({
            where: { id, projectId },
            data: { status },
            include: registrationWithRelations,
          }),
        ),
      ),
    )
  },

  async updateStatus(id: string, data: UpdateRegistrationInput) {
    const registration = await prisma.registration.update({
      where: { id },
      data: { status: data.status },
      include: registrationWithRelations,
    })

    const emailFailed = await sendStatusEmail(
      data.status,
      registration.volunteer.email,
      registration.volunteer.name,
      registration.project.title,
    )

    return { registration, emailFailed }
  },

  async delete(id: string) {
    return prisma.registration.delete({ where: { id } })
  },
}
