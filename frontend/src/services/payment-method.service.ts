import { prisma } from '@/lib/prisma'
import { BusinessError } from '@/lib/api-handler'
import { isValidPixKey, normalizePixKey, type PixKeyType } from '@/lib/pix-key'
import type { CreatePaymentMethodInput, UpdatePaymentMethodInput } from '@/schemas/payment-method.schema'

type PaymentMethodWithConfig = {
  id: string
  type: string
  label: string
  instructions: string | null
  order: number
  createdAt: Date
  updatedAt: Date
  pixConfig: { id: string; keyType: PixKeyType; key: string; receiverName: string; receiverCity: string } | null
  bankConfig: { id: string; bankName: string; agency: string; account: string; accountType: string | null } | null
}

export const PaymentMethodService = {
  async findAll() {
    return prisma.paymentMethod.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      include: { pixConfig: true, bankConfig: true },
    }) as Promise<PaymentMethodWithConfig[]>
  },

  async findById(id: string) {
    return prisma.paymentMethod.findUnique({
      where: { id },
      include: { pixConfig: true, bankConfig: true },
    }) as Promise<PaymentMethodWithConfig | null>
  },

  async create(data: CreatePaymentMethodInput) {
    return prisma.$transaction(async (tx) => {
      // Anexa no fim: ordem = max + 1 (ordem é gerenciada só via reorder/DnD)
      const maxOrder = await tx.paymentMethod.aggregate({ _max: { order: true } })
      const order = (maxOrder._max.order ?? -1) + 1

      const method = await tx.paymentMethod.create({
        data: {
          type: data.type,
          label: data.label,
          instructions: data.instructions ?? null,
          order,
        },
      })

      if (data.type === 'PIX') {
        await tx.pixConfig.create({
          data: {
            id: method.id,
            keyType: data.keyType,
            key: normalizePixKey(data.keyType, data.key),
            receiverName: data.receiverName,
            receiverCity: data.receiverCity,
          },
        })
      } else if (data.type === 'BANK_TRANSFER') {
        await tx.bankConfig.create({
          data: {
            id: method.id,
            bankName: data.bankName,
            agency: data.agency,
            account: data.account,
            accountType: data.accountType ?? null,
          },
        })
      }

      return method
    })
  },

  async update(id: string, data: UpdatePaymentMethodInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.paymentMethod.findUnique({
        where: { id },
        include: { pixConfig: true, bankConfig: true },
      })
      if (!existing) throw new BusinessError('Método de pagamento não encontrado', 404)

      // Tipo é imutável: campos de config do outro tipo são ignorados.
      const updateData: Record<string, unknown> = {}
      if (data.label !== undefined) updateData.label = data.label
      if (data.instructions !== undefined) updateData.instructions = data.instructions

      const method = await tx.paymentMethod.update({
        where: { id },
        data: updateData,
      })

      if (existing.type === 'PIX') {
        // keyType é imutável: a nova chave (se enviada) é revalidada e
        // normalizada contra o tipo persistido.
        const keyType = existing.pixConfig?.keyType
        let key = existing.pixConfig?.key
        if (data.key !== undefined) {
          if (!keyType || !isValidPixKey(keyType, data.key)) {
            throw new BusinessError('Chave PIX inválida para o tipo cadastrado', 400)
          }
          key = normalizePixKey(keyType, data.key)
        }
        const receiverName = data.receiverName ?? existing.pixConfig?.receiverName
        const receiverCity = data.receiverCity ?? existing.pixConfig?.receiverCity
        if (key && receiverName && receiverCity && keyType) {
          await tx.pixConfig.upsert({
            where: { id },
            update: { key, receiverName, receiverCity },
            create: { id, keyType, key, receiverName, receiverCity },
          })
        }
      } else if (existing.type === 'BANK_TRANSFER') {
        const bankName = data.bankName ?? existing.bankConfig?.bankName
        const agency = data.agency ?? existing.bankConfig?.agency
        const account = data.account ?? existing.bankConfig?.account
        const accountType = data.accountType !== undefined ? data.accountType : existing.bankConfig?.accountType
        if (bankName && agency && account) {
          await tx.bankConfig.upsert({
            where: { id },
            update: { bankName, agency, account, accountType: accountType ?? null },
            create: { id, bankName, agency, account, accountType: accountType ?? null },
          })
        }
      }
      // CASH: sem config — campos de PIX/banco no body são ignorados.

      return method
    })
  },

  async delete(id: string) {
    return prisma.paymentMethod.delete({ where: { id } })
  },

  async reorder(items: { id: string; order: number }[]) {
    const existing = await prisma.paymentMethod.findMany({
      where: { id: { in: items.map((i) => i.id) } },
      select: { id: true },
    })
    if (existing.length !== items.length) {
      throw new BusinessError('Um ou mais métodos de pagamento não foram encontrados', 404)
    }
    return prisma.$transaction(
      items.map((item) =>
        prisma.paymentMethod.update({
          where: { id: item.id },
          data: { order: item.order },
        })
      )
    )
  },
}

export type { PaymentMethodWithConfig }
