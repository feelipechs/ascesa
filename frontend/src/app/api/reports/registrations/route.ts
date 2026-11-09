// ==============================================================================
// src/app/api/reports/registrations/route.ts — RF_S2: Inscrições por Projeto
// ==============================================================================
// Mesma rota para tela (json) e exportação (csv/pdf), com filtros validados
// pelo schema compartilhado. O resumo por status cobre TODOS os registros do
// filtro (não a página); por projeto só quando nenhum projeto é filtrado (spec).

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { protectedApiHandler, validationError } from '@/lib/api-handler'
import {
  registrationsReportSchema,
  type RegistrationsReportInput,
} from '@/schemas/report.schema'
import { paginationSchema } from '@/schemas/pagination.schema'
import { ReportService } from '@/services/report.service'
import { toCsv } from '@/lib/csv'
import { reportFilename } from '@/lib/report-filename'
import { formatSpDate, formatSpDateTime, registrationStatusLabels } from '@/lib/report-format'
import { renderReportPdf } from '@/lib/pdf/report-pdf'

export const runtime = 'nodejs'

const formatSchema = z.enum(['json', 'csv', 'pdf']).default('json')

function filterPairs(filters: RegistrationsReportInput): { label: string; value: string }[] {
  const pairs: { label: string; value: string }[] = []
  if (filters.projectId) {
    pairs.push({ label: 'Projeto/evento (id)', value: filters.projectId })
  }
  if (filters.status) {
    pairs.push({
      label: 'Status da inscrição',
      value: registrationStatusLabels[filters.status] ?? filters.status,
    })
  }
  if (filters.from) {
    pairs.push({ label: 'Inscrições a partir de', value: formatSpDate(filters.from) })
  }
  if (filters.to) {
    pairs.push({ label: 'Inscrições até', value: formatSpDate(filters.to) })
  }
  return pairs
}

function describeFilters(filters: RegistrationsReportInput): string {
  return Object.keys(filters).length === 0 ? 'none' : JSON.stringify(filters)
}

export async function GET(req: NextRequest) {
  return protectedApiHandler(async (session) => {
    const { searchParams } = new URL(req.url)
    const query = Object.fromEntries(searchParams.entries())

    const format = formatSchema.safeParse(query.format)
    if (!format.success) return validationError(format.error)

    const parsed = registrationsReportSchema.safeParse(query)
    if (!parsed.success) return validationError(parsed.error)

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
        `[reports] export format=${format.data} report=registrations user=${session.user.email} filters=${describeFilters(parsed.data)}`,
      )
    }

    const result = await ReportService.findRegistrationsReport(filters)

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
        byStatus: result.byStatus,
        byProject: result.byProject,
        truncated: result.truncated,
      })
    }

    if (format.data === 'csv') {
      const rows: (string | number | null | undefined)[][] = result.data.map((registration) => [
        registration.project.title,
        formatSpDate(registration.project.eventDate),
        registration.volunteer.name,
        registration.volunteer.email,
        registrationStatusLabels[registration.status] ?? registration.status,
        formatSpDate(registration.createdAt),
      ])
      if (result.truncated) {
        rows.push(['ARQUIVO TRUNCADO: limite de linhas por exportação atingido', '', '', '', '', ''])
      }
      rows.push([`Total de inscrições: ${result.total}`, '', '', '', '', ''])

      const csv = toCsv(
        ['Projeto', 'Data do evento', 'Voluntário', 'E-mail', 'Status', 'Data da inscrição'],
        rows,
      )
      const filename = reportFilename('inscricoes', 'csv')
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
    for (const statusCount of result.byStatus) {
      summaryLines.push({
        label: registrationStatusLabels[statusCount.status] ?? statusCount.status,
        value: String(statusCount.count),
      })
    }
    // Sem filtro de projeto: total também por projeto (spec RF_S2).
    if (!filters.projectId && result.byProject.length > 0) {
      for (const projectCount of result.byProject) {
        summaryLines.push({
          label: `Projeto: ${projectCount.title}`,
          value: String(projectCount.count),
        })
      }
    }
    summaryLines.push({ label: 'Total geral de inscrições', value: String(result.total) })

    const doc = {
      title: 'Relatório de Inscrições por Projeto',
      generatedAt: formatSpDateTime(new Date()),
      generatedBy: `${session.user.name ?? ''} (${session.user.email})`.trim(),
      filters: filterPairs(parsed.data),
      columns: [
        { label: 'Projeto', flex: 1.8 },
        { label: 'Data do evento', flex: 1 },
        { label: 'Voluntário', flex: 1.6 },
        { label: 'E-mail', flex: 1.8 },
        { label: 'Status', flex: 0.9 },
        { label: 'Inscrição', flex: 1 },
      ],
      rows: result.data.map((registration) => [
        registration.project.title,
        formatSpDate(registration.project.eventDate),
        registration.volunteer.name,
        registration.volunteer.email,
        registrationStatusLabels[registration.status] ?? registration.status,
        formatSpDate(registration.createdAt),
      ]),
      summary: summaryLines,
    }

    const filename = reportFilename('inscricoes', 'pdf')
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
