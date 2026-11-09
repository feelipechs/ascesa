// Formatação de datas para os relatórios (tela, CSV e PDF): sempre pt-BR no
// fuso America/Sao_Paulo. Telefones são exportados como estão cadastrados
// (só dígitos, via máscara) — sem reformatação.

const SP_DATE = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const SP_DATETIME = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatSpDate(value: string | Date | null | undefined): string {
  if (!value) return ''
  try {
    return SP_DATE.format(new Date(value))
  } catch {
    return ''
  }
}

export function formatSpDateTime(value: string | Date): string {
  try {
    return SP_DATETIME.format(new Date(value))
  } catch {
    return ''
  }
}

/** '2026-11' → '11/2026' */
export function monthLabel(isoMonth: string): string {
  const [year, month] = isoMonth.split('-')
  return `${month}/${year}`
}

/** Labels PT-BR para exibição em relatórios (chaves = valores do enum). */
export const registrationStatusLabels: Record<string, string> = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
}
