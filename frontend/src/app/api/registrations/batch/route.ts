import { NextRequest, NextResponse } from 'next/server'
import { RegistrationService } from '@/services/registration.service'
import { EmailService } from '@/services/email.service'
import { protectedApiHandler, validationError } from '@/lib/api-handler'
import { batchUpdateRegistrationSchema } from '@/schemas/registration.schema'

type NotifyFailure = { registrationId: string; email: string }

/**
 * RF_F2 "Avaliar Inscrição de Voluntário" (ers.pdf):
 * - DB em lote atômico por projeto (tudo-ou-nada, alternativa 7.1.1).
 * - Emails fora da transação; falha no Resend não desfaz o status,
 *   só retorna `notifyFailures` para aviso ao admin (alternativa 8.1.1).
 */
export async function PATCH(req: NextRequest) {
  return protectedApiHandler(async () => {
    const body = await req.json()
    const parsed = batchUpdateRegistrationSchema.safeParse(body)
    if (!parsed.success) return validationError(parsed.error)

    const updated = await RegistrationService.updateManyStatus(
      parsed.data.projectId,
      parsed.data.updates,
    )

    const notifyFailures: NotifyFailure[] = []
    for (const registration of updated) {
      const status = parsed.data.updates.find((u) => u.id === registration.id)?.status
      if (status !== 'APPROVED' && status !== 'REJECTED') continue
      try {
        if (status === 'APPROVED') {
          await EmailService.sendApprovedEmail({
            to: registration.volunteer.email,
            volunteerName: registration.volunteer.name,
            projectTitle: registration.project.title,
          })
        } else {
          await EmailService.sendRejectedEmail({
            to: registration.volunteer.email,
            volunteerName: registration.volunteer.name,
            projectTitle: registration.project.title,
          })
        }
      } catch (err) {
        console.error('Falha ao enviar email de status:', err)
        notifyFailures.push({
          registrationId: registration.id,
          email: registration.volunteer.email,
        })
      }
    }

    return NextResponse.json({ updated, notifyFailures })
  })
}
