'use client'

import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  createPaymentMethodSchema,
  updatePaymentMethodSchema,
  type CreatePaymentMethodInput,
  type UpdatePaymentMethodInput,
} from '@/schemas/payment-method.schema'
import { PIX_KEY_TYPES, PIX_KEY_TYPE_LABELS, type PixKeyType } from '@/lib/pix-key'
import { brPhoneMask, cnpjMask, cpfMask, evpMask } from '@/lib/mask-patterns'
import type { MaskPattern } from '@/components/ui/mask-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MaskInput } from '@/components/ui/mask-input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePaymentMethodMutations } from '@/hooks/payment-methods/queries'

type MethodType = 'PIX' | 'BANK_TRANSFER' | 'CASH'

type MethodDetail = {
  id: string
  type: MethodType
  label: string
  instructions: string | null
  pixConfig: { keyType: PixKeyType; key: string; receiverName: string; receiverCity: string } | null
  bankConfig: { bankName: string; agency: string; account: string; accountType: string | null } | null
}

const TYPE_LABELS: Record<MethodType, string> = {
  PIX: 'PIX',
  BANK_TRANSFER: 'Transferência Bancária',
  CASH: 'Dinheiro',
}

const KEY_MASKS: Partial<Record<PixKeyType, MaskPattern>> = {
  CPF: cpfMask,
  CNPJ: cnpjMask,
  PHONE: brPhoneMask,
  EVP: evpMask,
}

const KEY_PLACEHOLDERS: Record<PixKeyType, string> = {
  CPF: '000.000.000-00',
  CNPJ: '00.000.000/0000-00',
  PHONE: '(00) 00000-0000',
  EMAIL: 'chave@email.com',
  EVP: '00000000-0000-4000-8000-000000000000',
}

type PaymentMethodFormProps = {
  method?: Record<string, unknown>
  onSuccess: () => void
  onCancel: () => void
}

// Wrapper com loading gate: só monta o inner quando os dados estão prontos,
// sem `useEffect` + `form.reset()`. O `key` remonta o inner ao trocar de método.
export function PaymentMethodForm({ method, onSuccess, onCancel }: PaymentMethodFormProps) {
  const isEditing = !!method
  if (isEditing && !isMethodDetail(method)) {
    return <Skeleton className="h-96 w-full" />
  }
  if (isEditing && !method) return null
  const detail = method ? (method as unknown as MethodDetail) : undefined
  return (
    <PaymentMethodFormInner
      key={detail?.id ?? 'new'}
      initial={detail}
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  )
}

function isMethodDetail(method: Record<string, unknown>): boolean {
  return typeof method.type === 'string' && typeof method.label === 'string'
}

type InnerProps = {
  initial?: MethodDetail
  onSuccess: () => void
  onCancel: () => void
}

function PaymentMethodFormInner({ initial, onSuccess, onCancel }: InnerProps) {
  const isEditing = !!initial
  if (isEditing && initial) {
    return <EditForm initial={initial} onSuccess={onSuccess} onCancel={onCancel} />
  }
  return <CreateForm onSuccess={onSuccess} onCancel={onCancel} />
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-sm text-destructive">{message}</p>
}

function CreateForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) {
  const { create, isPending } = usePaymentMethodMutations()
  const [type, setType] = useState<MethodType>('PIX')
  const [keyType, setKeyType] = useState<PixKeyType>('CPF')

  const form = useForm<CreatePaymentMethodInput>({
    resolver: zodResolver(createPaymentMethodSchema),
    defaultValues: {
      type: 'PIX',
      label: '',
      instructions: '',
      keyType: 'CPF',
      key: '',
      receiverName: '',
      receiverCity: '',
      bankName: '',
      agency: '',
      account: '',
      accountType: '',
    } as CreatePaymentMethodInput,
  })
  const { errors } = form.formState
  const e = errors as unknown as Record<string, { message?: string } | undefined>

  function handleKeyTypeChange(next: PixKeyType) {
    setKeyType(next)
    form.setValue('keyType' as never, next as never)
    form.setValue('key' as never, '' as never)
    form.clearErrors('key' as never)
  }

  function handleSubmit(data: CreatePaymentMethodInput) {
    if (data.type === 'PIX') {
      create.mutate(
        {
          type: 'PIX',
          keyType: data.keyType,
          label: data.label,
          instructions: data.instructions || null,
          key: data.key,
          receiverName: data.receiverName,
          receiverCity: data.receiverCity,
        },
        { onSuccess }
      )
    } else if (data.type === 'BANK_TRANSFER') {
      create.mutate(
        {
          type: 'BANK_TRANSFER',
          label: data.label,
          instructions: data.instructions || null,
          bankName: data.bankName,
          agency: data.agency,
          account: data.account,
          accountType: data.accountType || null,
        },
        { onSuccess }
      )
    } else {
      create.mutate(
        { type: 'CASH', label: data.label, instructions: data.instructions || null },
        { onSuccess }
      )
    }
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">Tipo</Label>
        <Select
          value={type}
          onValueChange={(v) => {
            const next = v as MethodType
            setType(next)
            form.setValue('type' as never, next as never)
          }}
        >
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="PIX">PIX</SelectItem>
            <SelectItem value="BANK_TRANSFER">Transferência Bancária</SelectItem>
            <SelectItem value="CASH">Dinheiro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="label">Label</Label>
        <Input id="label" {...form.register('label')} placeholder="Ex: PIX — CNPJ" />
        <FieldError message={errors.label?.message} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="instructions">Instruções (opcional)</Label>
        <Textarea id="instructions" {...form.register('instructions')} placeholder="Orientação ao doador" rows={2} />
        <FieldError message={errors.instructions?.message} />
      </div>

      {type === 'PIX' && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="keyType">Tipo de chave</Label>
            <Select value={keyType} onValueChange={(v) => handleKeyTypeChange(v as PixKeyType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PIX_KEY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{PIX_KEY_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={e.keyType?.message} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="key">Chave PIX</Label>
            {keyType === 'EMAIL' ? (
              <Input
                id="key"
                type="email"
                {...form.register('key')}
                placeholder={KEY_PLACEHOLDERS.EMAIL}
              />
            ) : (
              <Controller
                name={'key' as never}
                control={form.control as never}
                render={({ field }) => (
                  <MaskInput
                    id="key"
                    mask={KEY_MASKS[keyType]!}
                    value={(field.value as string) ?? ''}
                    onValueChange={(_masked, unmasked) => field.onChange(unmasked)}
                    placeholder={KEY_PLACEHOLDERS[keyType]}
                  />
                )}
              />
            )}
            <FieldError message={e.key?.message} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="receiverName">Nome do recebedor</Label>
              <Input id="receiverName" {...form.register('receiverName')} placeholder="Nome completo" />
              <FieldError message={e.receiverName?.message} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="receiverCity">Cidade</Label>
              <Input id="receiverCity" {...form.register('receiverCity')} placeholder="Guarujá" />
              <FieldError message={e.receiverCity?.message} />
            </div>
          </div>
        </>
      )}

      {type === 'BANK_TRANSFER' && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="bankName">Banco</Label>
            <Input id="bankName" {...form.register('bankName')} placeholder="Ex: Banco do Brasil" />
            <FieldError message={e.bankName?.message} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="agency">Agência</Label>
              <Input id="agency" {...form.register('agency')} placeholder="0000" />
              <FieldError message={e.agency?.message} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account">Conta</Label>
              <Input id="account" {...form.register('account')} placeholder="00000-0" />
              <FieldError message={e.account?.message} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="accountType">Tipo de conta (opcional)</Label>
            <Input id="accountType" {...form.register('accountType')} placeholder="Corrente / Poupança" />
          </div>
        </>
      )}

      {type === 'CASH' && (
        <p className="text-sm text-muted-foreground">Dinheiro: redireciona para o WhatsApp da ONG.</p>
      )}

      <div className="flex gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">Cancelar</Button>
        <Button type="submit" disabled={isPending} className="flex-1">
          {isPending ? 'Salvando...' : 'Adicionar método'}
        </Button>
      </div>
    </form>
  )
}

function EditForm({ initial, onSuccess, onCancel }: { initial: MethodDetail; onSuccess: () => void; onCancel: () => void }) {
  const { update, isPending } = usePaymentMethodMutations()
  const type = initial.type
  const keyType = initial.pixConfig?.keyType

  const form = useForm<UpdatePaymentMethodInput>({
    resolver: zodResolver(updatePaymentMethodSchema),
    defaultValues: {
      label: initial.label,
      instructions: initial.instructions ?? '',
      key: initial.pixConfig?.key ?? '',
      receiverName: initial.pixConfig?.receiverName ?? '',
      receiverCity: initial.pixConfig?.receiverCity ?? '',
      bankName: initial.bankConfig?.bankName ?? '',
      agency: initial.bankConfig?.agency ?? '',
      account: initial.bankConfig?.account ?? '',
      accountType: initial.bankConfig?.accountType ?? '',
    },
  })
  const { errors } = form.formState

  function handleSubmit(data: UpdatePaymentMethodInput) {
    const payload: UpdatePaymentMethodInput = {
      label: data.label,
      instructions: (data.instructions as string) || null,
    }
    if (type === 'PIX') {
      payload.key = data.key
      payload.receiverName = data.receiverName
      payload.receiverCity = data.receiverCity
    } else if (type === 'BANK_TRANSFER') {
      payload.bankName = data.bankName
      payload.agency = data.agency
      payload.account = data.account
      payload.accountType = (data.accountType as string) || null
    }
    update.mutate({ id: initial.id, data: payload }, { onSuccess })
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Tipo</Label>
        <p className="text-sm font-medium">
          {TYPE_LABELS[type]}{type === 'PIX' && keyType ? ` — ${PIX_KEY_TYPE_LABELS[keyType]}` : ''}
        </p>
        <p className="text-xs text-muted-foreground">O tipo e o tipo de chave não podem ser alterados após a criação.</p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="label">Label</Label>
        <Input id="label" {...form.register('label')} placeholder="Ex: PIX — CNPJ" />
        <FieldError message={errors.label?.message} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="instructions">Instruções (opcional)</Label>
        <Textarea id="instructions" {...form.register('instructions')} placeholder="Orientação ao doador" rows={2} />
        <FieldError message={errors.instructions?.message} />
      </div>

      {type === 'PIX' && keyType && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="key">Chave PIX</Label>
            {keyType === 'EMAIL' ? (
              <Input id="key" type="email" {...form.register('key')} placeholder={KEY_PLACEHOLDERS.EMAIL} />
            ) : (
              <Controller
                name="key"
                control={form.control}
                render={({ field }) => (
                  <MaskInput
                    id="key"
                    mask={KEY_MASKS[keyType]!}
                    value={field.value ?? ''}
                    onValueChange={(_masked, unmasked) => field.onChange(unmasked)}
                    placeholder={KEY_PLACEHOLDERS[keyType]}
                  />
                )}
              />
            )}
            <FieldError message={errors.key?.message} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="receiverName">Nome do recebedor</Label>
              <Input id="receiverName" {...form.register('receiverName')} placeholder="Nome completo" />
              <FieldError message={errors.receiverName?.message} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="receiverCity">Cidade</Label>
              <Input id="receiverCity" {...form.register('receiverCity')} placeholder="Guarujá" />
              <FieldError message={errors.receiverCity?.message} />
            </div>
          </div>
        </>
      )}

      {type === 'BANK_TRANSFER' && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="bankName">Banco</Label>
            <Input id="bankName" {...form.register('bankName')} placeholder="Ex: Banco do Brasil" />
            <FieldError message={errors.bankName?.message} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="agency">Agência</Label>
              <Input id="agency" {...form.register('agency')} placeholder="0000" />
              <FieldError message={errors.agency?.message} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account">Conta</Label>
              <Input id="account" {...form.register('account')} placeholder="00000-0" />
              <FieldError message={errors.account?.message} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="accountType">Tipo de conta (opcional)</Label>
            <Input id="accountType" {...form.register('accountType')} placeholder="Corrente / Poupança" />
          </div>
        </>
      )}

      {type === 'CASH' && (
        <p className="text-sm text-muted-foreground">Dinheiro: redireciona para o WhatsApp da ONG.</p>
      )}

      <div className="flex gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">Cancelar</Button>
        <Button type="submit" disabled={isPending} className="flex-1">
          {isPending ? 'Salvando...' : 'Salvar alterações'}
        </Button>
      </div>
    </form>
  )
}
