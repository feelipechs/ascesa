// =============================================================================
// src/lib/pdf/report-pdf.tsx — Layout compartilhado dos relatórios em PDF
// =============================================================================
// O layout é o mesmo para os 4 relatórios (spec), mudando só o conteúdo:
//   1. Cabeçalho: nome da ONG, título, data e hora de geração e usuário.
//   2. Bloco com os filtros aplicados.
//   3. Tabela de dados (ou mensagem "Nenhum registro encontrado").
//   4. Resumo/totais (quando o relatório tiver).
//   5. Gráfico (quando o relatório tiver — RF_S3 e RF_S4).
//   6. Rodapé com numeração de páginas.
// Cores seguem a paleta institucional (ver AGENTS.md).

import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer'
import { BarChart } from './bar-chart'

/** SiteSettings não tem campo de nome da ONG — constante única/simples. */
export const ORG_NAME = 'Associação Ascesa'

// Paleta institucional (tokens do tema em AGENTS.md)
const BRAND_PRIMARY = '#f6b30d'
const BRAND_FOREGROUND = '#943f00'
const BORDER = '#fe7f16'

export type ReportPdfColumn = {
  label: string
  /** Peso relativo da largura (padrão 1). */
  flex?: number
  align?: 'left' | 'center' | 'right'
}

export type ReportPdfSummaryLine = { label: string; value: string }

export type ReportPdfChart = {
  title: string
  items: { label: string; value: number }[]
  /** Nota exibida sob o título (ex.: legenda de escala do gráfico mensal). */
  caption?: string
}

export type ReportPdfDoc = {
  title: string
  /** Data/hora já formatada (pt-BR, fuso America/Sao_Paulo) pela rota. */
  generatedAt: string
  generatedBy: string
  /** Pares pronto para exibição; use "— (sem filtros)" quando nada aplicado. */
  filters: { label: string; value: string }[]
  columns: ReportPdfColumn[]
  rows: (string | number | null | undefined)[][]
  summary?: ReportPdfSummaryLine[]
  chart?: ReportPdfChart
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingHorizontal: 32,
    paddingBottom: 56, // espaço do rodapé numerado
    fontSize: 9,
    fontFamily: 'Helvetica',
    color: BRAND_FOREGROUND,
  },
  headerOrg: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: BRAND_PRIMARY,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'Helvetica-Bold',
    marginTop: 2,
  },
  headerMeta: {
    fontSize: 8.5,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    marginTop: 14,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 2,
  },
  chartCaption: {
    fontSize: 7.5,
    color: BRAND_FOREGROUND,
    marginBottom: 4,
  },
  filterLine: {
    fontSize: 8.5,
    marginBottom: 1,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#fdeecd',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    borderWidth: 0.5,
    borderColor: BORDER,
    borderTopWidth: 0.5,
    borderLeftWidth: 0.5,
    borderRightWidth: 0.5,
  },
  headerCell: {
    padding: 4,
    fontFamily: 'Helvetica-Bold',
    fontSize: 8.5,
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e5cf9d',
  },
  cell: {
    padding: 4,
    fontSize: 8.5,
  },
  empty: {
    marginTop: 8,
    padding: 12,
    borderWidth: 0.5,
    borderColor: BORDER,
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  summaryLabel: {
    fontFamily: 'Helvetica-Bold',
  },
  footerText: {
    position: 'absolute',
    bottom: 20,
    left: 32,
    right: 32,
    textAlign: 'center',
    fontSize: 8,
  },
})

function ReportDoc({ title, generatedAt, generatedBy, filters, columns, rows, summary, chart }: ReportPdfDoc) {
  const hasFilters = filters.length > 0
  return (
    <Document title={`${title} — ${ORG_NAME}`} author={generatedBy}>
      <Page size="A4" style={styles.page}>
        {/* 1. Cabeçalho */}
        <Text style={styles.headerOrg}>{ORG_NAME}</Text>
        <Text style={styles.headerTitle}>{title}</Text>
        <Text style={styles.headerMeta}>Gerado em {generatedAt} por {generatedBy}</Text>

        {/* 2. Filtros aplicados */}
        <Text style={styles.sectionTitle}>Filtros aplicados</Text>
        {hasFilters ? (
          filters.map((filter) => (
            <Text key={filter.label} style={styles.filterLine}>
              {filter.label}: {filter.value}
            </Text>
          ))
        ) : (
          <Text style={styles.filterLine}>Nenhum filtro aplicado (todos os registros)</Text>
        )}

        {/* 3. Tabela */}
        <Text style={styles.sectionTitle}>{`Registros (${rows.length})`}</Text>
        {rows.length === 0 ? (
          <Text style={styles.empty}>Nenhum registro encontrado</Text>
        ) : (
          <>
            <View style={styles.tableHeaderRow} wrap={false}>
              {columns.map((column) => (
                <Text
                  key={column.label}
                  style={[
                    styles.headerCell,
                    { flex: column.flex ?? 1, textAlign: column.align ?? 'left' },
                  ]}
                >
                  {column.label}
                </Text>
              ))}
            </View>
            {rows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.row} wrap={false}>
                {row.map((cell, cellIndex) => {
                  const column = columns[cellIndex]
                  return (
                    <Text
                      key={cellIndex}
                      style={[
                        styles.cell,
                        { flex: column?.flex ?? 1, textAlign: column?.align ?? 'left' },
                      ]}
                    >
                      {cell == null || cell === '' ? '—' : String(cell)}
                    </Text>
                  )
                })}
              </View>
            ))}
          </>
        )}

        {/* 4. Resumo / totais */}
        {summary && summary.length > 0 && rows.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Resumo</Text>
            <View>
              {summary.map((line) => (
                <View key={line.label} style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{line.label}</Text>
                  <Text>{line.value}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* 5. Gráfico (RF_S3 e RF_S4) */}
        {chart && rows.length > 0 && chart.items.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{chart.title}</Text>
            {chart.caption && <Text style={styles.chartCaption}>{chart.caption}</Text>}
            <BarChart items={chart.items} />
          </>
        )}

        {/* 6. Rodapé com numeração de páginas */}
        <Text
          style={styles.footerText}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${ORG_NAME} · Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>
  )
}

/** Gera o PDF pronto para resposta HTTP. A cópia tipa o buffer como
 *  `Uint8Array<ArrayBuffer>` (exigência de `BodyInit` no TS do Next). */
export async function renderReportPdf(doc: ReportPdfDoc) {
  const buffer = await renderToBuffer(<ReportDoc {...doc} />)
  const view = new Uint8Array(buffer.byteLength)
  view.set(buffer)
  return view
}
