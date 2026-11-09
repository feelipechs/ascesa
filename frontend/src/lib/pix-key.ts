// Utilitários de chave PIX (client + server, sem dependências).
//
// O Banco Central define 5 tipos de chave: CPF, CNPJ, telefone, e-mail e
// aleatória (UUID v4). Não existe API pública para conferir titularidade
// (DICT é restrito a instituições participantes), então a validação aqui é
// apenas de PLAUSIBILIDADE — formato + dígitos verificadores — para pegar
// erro de digitação. Não prova que a chave existe ou é da ONG.

export const PIX_KEY_TYPES = ['CPF', 'CNPJ', 'PHONE', 'EMAIL', 'EVP'] as const

export type PixKeyType = (typeof PIX_KEY_TYPES)[number]

export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  PHONE: 'Telefone',
  EMAIL: 'E-mail',
  EVP: 'Aleatória',
}

const nonDigits = /\D/g
const sameDigits = /^(\d)\1*$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function mod11Check(digits: string, weights: number[]): number {
  const sum = digits.split('').reduce((acc, d, i) => acc + Number(d) * weights[i]!, 0)
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

export function isValidCPF(value: string): boolean {
  const digits = value.replace(nonDigits, '')
  if (digits.length !== 11 || sameDigits.test(digits)) return false
  const base = digits.slice(0, 9)
  const d1 = mod11Check(base, [10, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = mod11Check(base + d1, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  return digits === `${base}${d1}${d2}`
}

export function isValidCNPJ(value: string): boolean {
  const digits = value.replace(nonDigits, '')
  if (digits.length !== 14 || sameDigits.test(digits)) return false
  const base = digits.slice(0, 12)
  const d1 = mod11Check(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = mod11Check(base + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  return digits === `${base}${d1}${d2}`
}

export function isValidPixKey(type: PixKeyType, value: string): boolean {
  const trimmed = value.trim()
  switch (type) {
    case 'CPF':
      return isValidCPF(trimmed)
    case 'CNPJ':
      return isValidCNPJ(trimmed)
    case 'PHONE': {
      const digits = trimmed.replace(nonDigits, '')
      const local = digits.startsWith('55') && digits.length > 11 ? digits.slice(2) : digits
      return /^\d{10,11}$/.test(local)
    }
    case 'EMAIL':
      return trimmed.length <= 77 && emailPattern.test(trimmed)
    case 'EVP':
      return uuidV4Pattern.test(trimmed)
  }
}

// Rede de segurança: identifica o tipo provável quando ele não foi declarado.
// Ordem importa — CPF (11 dígitos) e telefone (10–11) se sobrepõem, então os
// tipos com dígito verificador são testados antes do telefone genérico.
export function detectPixKeyType(value: string): PixKeyType | null {
  const trimmed = value.trim()
  if (emailPattern.test(trimmed)) return 'EMAIL'
  if (uuidV4Pattern.test(trimmed)) return 'EVP'
  const digits = trimmed.replace(nonDigits, '')
  if (/^\d+$/.test(trimmed.replace(/[\s.\-/()+]/g, '')) || /^\d+$/.test(digits)) {
    if (digits.length === 14 && isValidCNPJ(digits)) return 'CNPJ'
    if (digits.length === 11 && isValidCPF(digits)) return 'CPF'
    const local = digits.startsWith('55') && digits.length > 11 ? digits.slice(2) : digits
    if (/^\d{10,11}$/.test(local) && digits === trimmed.replace(nonDigits, '')) return 'PHONE'
  }
  return null
}

// Normalização para persistência: só dígitos (CPF/CNPJ/telefone),
// minúsculas (e-mail/aleatória). Segue a convenção do projeto de salvar
// valores sem máscara (ver `brPhoneMask` + `volunteer-form`).
export function normalizePixKey(type: PixKeyType, value: string): string {
  const trimmed = value.trim()
  switch (type) {
    case 'CPF':
    case 'CNPJ':
    case 'PHONE':
      return trimmed.replace(nonDigits, '')
    case 'EMAIL':
    case 'EVP':
      return trimmed.toLowerCase()
  }
}

// Formatação amigável para exibição (nunca para persistência).
export function formatPixKey(type: PixKeyType, key: string): string {
  const digits = key.replace(nonDigits, '')
  switch (type) {
    case 'CPF':
      return digits.length === 11
        ? `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
        : key
    case 'CNPJ':
      return digits.length === 14
        ? `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`
        : key
    case 'PHONE': {
      const local = digits.startsWith('55') && digits.length > 11 ? digits.slice(2) : digits
      const prefix = digits.startsWith('55') && digits.length > 11 ? '+55 ' : ''
      if (local.length === 11) return `${prefix}(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`
      if (local.length === 10) return `${prefix}(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`
      return key
    }
    case 'EMAIL':
    case 'EVP':
      return key
  }
}
