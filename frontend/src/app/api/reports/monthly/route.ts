// ==============================================================================
// src/app/api/reports/monthly/route.ts — RF_S4: Evolução Mensal de Inscrições
// ==============================================================================
// Tela (json) e exportação (csv/pdf) com os MESMOS filtros (período em meses
// e projeto opcional). O service agrupa no fuso America/Sao_Paulo e preenche
// meses vazios com zero; o gráfico (tela + PDF) usa o mesmo array `months`.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { protectedApiHandler, validationError } from '@/lib/api-handler'
import { monthlyReportSchema, type MonthlyReportInput } from '@/schemas/report.schema'
import { ReportService } from '@/services/report.service'
import { toCsv } from '@/lib/csv'
import { reportFilename } from '@/lib/report-filename'
import { formatSpDateTime, monthLabel } from '@/lib/report-format'
import { renderReportPdf } from '@/lib/pdf/report-pdf'

export const runtime = 'nodejs'

const formatSchema = z.enum(['json', 'csv', 'pdf']).default('json')

function periodLabel(months: { month: string }[]): string {
  const first = months[0]?.month
  const last = months.length > 0 ? months[months.length - 1].month : ''
  if (!first || !last) return '—'
  return first === last ? monthLabel(first) : `${monthLabel(first)} a ${monthLabel(last)}`
}

function filterPairs(
  filters: MonthlyReportInput,
  resultMonths: { month: string }[],
): { label: string; value: string }[] {
  const pairs: { label: string; value: string }[] = []
  pairs.push({
    label: filters.projectId ? 'Período (projeto filtrado)' : 'Período (todos os projetos)',
    value: periodLabel(resultMonths),
  })
  if (filters.projectId) {
    pairs.push({ label: 'Projeto/evento (id)', value: filters.projectId })
  }
  return pairs
}

function describeFilters(filters: MonthlyReportInput): string {
  return Object.keys(filters).length === 0 ? 'none' : JSON.stringify(filters)
}

export async function GET(req: NextRequest) {
  return protectedApiHandler(async (session) => {
    const { searchParams } = new URL(req.url)
    const query = Object.fromEntries(searchParams.entries())

    const format = formatSchema.safeParse(query.format)
    if (!format.success) return validationError(format.error)

    const parsed = monthlyReportSchema.safeParse(query)
    if (!parsed.success) return validationError(parsed.error)

    if (format.data !== 'json') {
      console.info(
        `[reports] export format=${format.data} report=monthly user=${session.user.email} filters=${describeFilters(parsed.data)}`,
      )
    }

    const result = await ReportService.findMonthlyRegistrations(parsed.data)

    if (format.data === 'json') {
      return NextResponse.json({
        ...result,
        truncated: false, // agregação mensal: um ponto por mês, sem teto prático
      })
    }

    if (format.data === 'csv') {
      const rows: (string | number | null | undefined)[][] = result.months.map((point) => [
        monthLabel(point.month),
        point.count,
      ])
      rows.push([`Total de inscrições: ${result.total}`, '', ''])

      const csv = toCsv(['Mês', 'Inscrições'], rows)
      const filename = reportFilename('inscricoes-mensais', 'csv')
      return new NextResponse(csv, {
        status: 200,
        headers: [
          ['Content-Type', 'text/csv; charset=utf-8'],
          ['Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`],
        ],
      })
    }

    // PDF — gráfico de barras + a tabela que o gerou (spec RF_S4)
    const summaryLines: { label: string; value: string }[] = [
      { label: 'Total de inscrições no período', value: String(result.total) },
    ]
    if (result.peak) {
      summaryLines.push({
        label: 'Mês com mais inscrições',
        value: monthLabel(result.peak.month),
      })
    }

    const doc = {
      title: 'Evolução Mensal de Inscrições',
      generatedAt: formatSpDateTime(new Date()),
      generatedBy: `${session.user.name ?? ''} (${session.user.email})`.trim(),
      filters: filterPairs(parsed.data, result.months),
      columns: [
        { label: 'Mês', flex: 1 },
        { label: 'Inscrições', flex: 1, align: 'right' as const },
      ],
      rows: result.months.map((point) => [monthLabel(point.month), point.count]),
      summary: summaryLines,
      chart: {
        title: 'Inscrições por mês',
        // Legenda de escala: as barras são proporcionais ao MÊS DE PICO (não ao
        // total do período) — evita a leitura de "barra cheia = quase tudo".
        caption: result.peak
          ? `Escala: barras proporcionais ao mês de maior volume (${monthLabel(result.peak.month)} = ${result.peak.count}).`
          : undefined,
        items: result.months.map((point) => ({
          label: monthLabel(point.month),
          value: point.count,
        })),
      },
    }

    const filename = reportFilename('inscricoes-mensais', 'pdf')
    const bytes = await renderReportPdf(doc)
    return new NextResponse(bytes, {
      status: 200,
      headers: [
        ['Content-Type', 'application/pdf'],
        ['Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`],
      ],
    })
  })
}
