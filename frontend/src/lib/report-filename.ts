// Nome de arquivo dos relatórios: relatorio-<identificacao>-AAAA-MM-DD.<ext>
// A data de geração considera o fuso adotado no módulo (America/Sao_Paulo).
// "en-CA" produz YYYY-MM-DD independentemente do locale do servidor.
const SP_TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

export function reportFilename(reportKey: string, extension: 'pdf' | 'csv'): string {
  return `relatorio-${reportKey}-${SP_TODAY.format(new Date())}.${extension}`
}
