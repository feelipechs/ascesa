// =============================================================================
// src/lib/csv.ts — Serialização CSV conforme a especificação dos relatórios
// =============================================================================
//
// Regras da spec de funções de saída:
//   1. Abrir corretamente no Excel em português: UTF-8 com BOM (acentuação
//      preservada sem assistente de importação) e separador ";".
//   2. Tratar aspas, quebras de linha e o próprio separador dentro das células:
//      toda célula é emitida entre aspas e aspas internas são duplicadas.
//   3. Proteção contra CSV injection: campos de texto livre que começam com
//      "=", "+", "-" ou "@" recebem um apóstrofo inicial — o Excel passa a
//      tratá-los como texto. Importante em conteúdo digitado por visitantes
//      (ex.: mensagem da inscrição, nome do voluntário).

const FORMULA_STARTERS = new Set(['=', '+', '-', '@'])

export type CsvCell = string | number | null | undefined

function escapeCell(cell: CsvCell): string {
  const text = cell == null ? '' : String(cell)
  const neutralized = FORMULA_STARTERS.has(text.charAt(0)) ? `'${text}` : text
  return `"${neutralized.replace(/"/g, '""')}"`
}

/**
 * Serializa uma tabela como CSV (string UTF-8 com BOM), sem dependências.
 * Uma linha vazia (`[]`) gera CRLF extra — chamar só com linhas reais ou
 * acrescentar linhas de resumo à própria tabela quando quiser espaçamento.
 */
export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const all = [headers, ...rows]
  const body = all.map((row) => row.map(escapeCell).join(';')).join('\r\n')
  return `\uFEFF${body}`
}
