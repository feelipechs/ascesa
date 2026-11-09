// =============================================================================
// src/app/api/reports/volunteers/route.ts — RF_S1: Relatório de Voluntários
// =============================================================================
// Rota única da função de saída: a TELA usa format=json (default) com os
// MESMOS filtros; o EXPORT usa csv/pdf (mesma validação Zod). O service
// centraliza o `where`, por isso o total é idêntico em tela, PDF e CSV
// (critério da spec). Exportação apenas lê e loga
// (LGPD: quem, qual relatório, quais filtros).

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { protectedApiHandler, validationError } from '@/lib/api-handler'
import { volunteersReportSchema, type VolunteersReportInput } from '@/schemas/report.schema'
import { paginationSchema } from '@/schemas/pagination.schema'
import { ReportService } from '@/services/report.service'
import { toCsv } from '@/lib/csv'
import { reportFilename } from '@/lib/report-filename'
import { formatSpDate, formatSpDateTime } from '@/lib/report-format'
import { renderReportPdf } from '@/lib/pdf/report-pdf'

export const runtime = 'nodejs'

const formatSchema = z.enum(['json', 'csv', 'pdf']).default('json')

function filterPairs(filters: VolunteersReportInput): { label: string; value: string }[] {
  const pairs: { label: string; value: string }[] = []
  if (filters.projectId) {
    // A tela (fase 2) resolve o id em título no cliente; no PDF mostramos o
    // filtro efetivamente aplicado.
    pairs.push({ label: 'Projeto/evento (id)', value: filters.projectId })
  }
  if (filters.status) {
    pairs.push({ label: 'Status da inscrição', value: filters.status })
  }
  if (filters.from) {
    pairs.push({ label: 'Cadastros a partir de', value: formatSpDate(filters.from) })
  }
  if (filters.to) {
    pairs.push({ label: 'Cadastros até', value: formatSpDate(filters.to) })
  }
  return pairs
}

function describeFilters(filters: VolunteersReportInput): string {
  const withoutPage = { ...filters }
  return Object.keys(withoutPage).length === 0 ? 'none' : JSON.stringify(withoutPage)
}

export async function GET(req: NextRequest) {
  return protectedApiHandler(async (session) => {
    const { searchParams } = new URL(req.url)
    const query = Object.fromEntries(searchParams.entries())

    const format = formatSchema.safeParse(query.format)
    if (!format.success) return validationError(format.error)

    const parsed = volunteersReportSchema.safeParse(query)
    if (!parsed.success) return validationError(parsed.error)

    // A tela (json) pagina; as exportações trazem tudo (teto no service).
    let page: number | undefined
    let limit: number | undefined
    if (format.data === 'json') {
      const paging = paginationSchema.safeParse(query)
      if (!paging.success) return validationError(paging.error)
      page = paging.data.page
      limit = paging.data.limit
    }

    const filters = { ...parsed.data, page, limit }
    if (format.data !== 'json') {
      console.info(
        `[reports] export format=${format.data} report=volunteers user=${session.user.email} filters=${describeFilters(parsed.data)}`,
      )
    }

    const result = await ReportService.findVolunteersReport(filters)

    if (format.data === 'json') {
      const totalPages = Math.ceil(result.total / (limit ?? 1)) || 1
      return NextResponse.json({
        data: result.data,
        meta: {
          total: result.total,
          page: page ?? 1,
          limit: limit ?? result.data.length,
          totalPages,
        },
        truncated: result.truncated,
      })
    }

    if (format.data === 'csv') {
      const rows: (string | number | null | undefined)[][] = result.data.map((volunteer) => [
        volunteer.name,
        volunteer.email,
        volunteer.phone,
        formatSpDate(volunteer.createdAt),
        volunteer._count.registrations,
      ])
      if (result.truncated) {
        rows.push(['ARQUIVO TRUNCADO: limite de linhas por exportação atingido', '', '', '', '', ''])
      }
      rows.push([`Total de voluntários: ${result.total}`, '', '', '', '', ''])

      const csv = toCsv(
        ['Nome', 'E-mail', 'Telefone', 'Data de cadastro', 'Inscrições'],
        rows,
      )
      const filename = reportFilename('voluntarios', 'csv')
      return new NextResponse(csv, {
        status: 200,
        headers: [
          ['Content-Type', 'text/csv; charset=utf-8'],
          ['Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`],
        ],
      })
    }

    // PDF
    const summaryLines: { label: string; value: string }[] = []
    if (result.truncated) {
      summaryLines.push({ label: 'ARQUIVO TRUNCADO: limite de linhas atingido', value: '—' })
    }
    summaryLines.push({ label: 'Total de voluntários', value: String(result.total) })

    const doc = {
      title: 'Relatório de Voluntários',
      generatedAt: formatSpDateTime(new Date()),
      generatedBy: `${session.user.name ?? ''} (${session.user.email})`.trim(),
      filters: filterPairs(parsed.data),
      columns: [
        { label: 'Nome', flex: 2.2 },
        { label: 'E-mail', flex: 2.2 },
        { label: 'Telefone', flex: 1.2 },
        { label: 'Cadastro', flex: 1 },
        { label: 'Inscrições', flex: 0.8, align: 'right' as const },
      ],
      rows: result.data.map((volunteer) => [
        volunteer.name,
        volunteer.email,
        volunteer.phone ?? '',
        formatSpDate(volunteer.createdAt),
        volunteer._count.registrations,
      ]),
      summary: summaryLines,
    }

    const filename = reportFilename('voluntarios', 'pdf')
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
