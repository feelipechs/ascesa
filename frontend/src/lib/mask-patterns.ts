import type { MaskPattern } from '@/components/ui/mask-input'

const nonDigits = /\D/g

export const brPhoneMask: MaskPattern = {
  pattern: '(##) #####-####',
  transform: (value) => value.replace(nonDigits, ''),
  validate: (value) => /^\d{10,11}$/.test(value.replace(nonDigits, '')),
}

export const cnpjMask: MaskPattern = {
  pattern: '##.###.###/####-##',
  transform: (value) => value.replace(nonDigits, ''),
  validate: (value) => /^\d{14}$/.test(value.replace(nonDigits, '')),
}

export const cpfMask: MaskPattern = {
  pattern: '###.###.###-##',
  transform: (value) => value.replace(nonDigits, ''),
  validate: (value) => /^\d{11}$/.test(value.replace(nonDigits, '')),
}

export const evpMask: MaskPattern = {
  pattern: '########-####-####-####-############',
  transform: (value) => value.toLowerCase().replace(/[^0-9a-f-]/g, ''),
  validate: (value) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
}

export const accessKeyMask: MaskPattern = {
  pattern: '#### #### #### #### #### #### #### #### #### #### ####',
  transform: (value) => value.replace(nonDigits, ''),
  validate: (value) => /^\d{44}$/.test(value.replace(nonDigits, '')),
}
