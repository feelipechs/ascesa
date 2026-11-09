// ==============================================================================
// src/app/api/reports/animals/route.ts — RF_S3: Relatório de Animais
// ==============================================================================
// Panorama dos animais sob cuidado. O sistema NÃO registra adoções: aqui
// mostramos apenas o status atual (Spec RF_S3). Tela (json) recebe resumo por
// status e por espécie para renderizar o gráfico (Recharts) — o PDF inclui o
// mesmo resumo + gráfico de espécie.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { protectedApiHandler, validationError } from '@/lib/api-handler'
import { animalsReportSchema, type AnimalsReportInput } from '@/schemas/report.schema'
import { paginationSchema } from '@/schemas/pagination.schema'
import { ReportService } from '@/services/report.service'
import { toCsv } from '@/lib/csv'
import { reportFilename } from '@/lib/report-filename'
import { formatSpDateTime } from '@/lib/report-format'
import {
  ageRangeLabels,
  genderLabels,
  sizeLabels,
  speciesLabels,
  statusLabels,
} from '@/lib/animal-labels'
import { renderReportPdf } from '@/lib/pdf/report-pdf'

export const runtime = 'nodejs'

const formatSchema = z.enum(['json', 'csv', 'pdf']).default('json')

export /** Labels PT para cada campo (usadas na exibição de CSV/PDF). */
function animalLabel(labels: Record<string, string>, value: string | null | undefined): string {
  return value ? (labels[value] ?? value) : ''
}

function filterPairs(filters: AnimalsReportInput): { label: string; value: string }[] {
  const pairs: { label: string; value: string }[] = []
  if (filters.species) {
    pairs.push({ label: 'Espécie', value: animalLabel(speciesLabels, filters.species) })
  }
  if (filters.gender) {
    pairs.push({ label: 'Gênero', value: animalLabel(genderLabels, filters.gender) })
  }
  if (filters.size) {
    pairs.push({ label: 'Porte', value: animalLabel(sizeLabels, filters.size) })
  }
  if (filters.ageRange) {
    pairs.push({ label: 'Faixa etária', value: animalLabel(ageRangeLabels, filters.ageRange) })
  }
  if (filters.status) {
    pairs.push({ label: 'Status', value: animalLabel(statusLabels, filters.status) })
  }
  return pairs
}

export async function GET(req: NextRequest) {
  return protectedApiHandler(async (session) => {
    const { searchParams } = new URL(req.url)
    const query = Object.fromEntries(searchParams.entries())

    const format = formatSchema.safeParse(query.format)
    if (!format.success) return validationError(format.error)

    const parsed = animalsReportSchema.safeParse(query)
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
        `[reports] export format=${format.data} report=animals user=${session.user.email} filters=${Object.keys(parsed.data).length === 0 ? 'none' : JSON.stringify(parsed.data)}`,
      )
    }

    const result = await ReportService.findAnimalsReport(filters)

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
        bySpecies: result.bySpecies,
        truncated: result.truncated,
      })
    }

    if (format.data === 'csv') {
      const rows: (string | number | null | undefined)[][] = result.data.map((animal) => [
        animal.name,
        animalLabel(speciesLabels, animal.species),
        animal.breed,
        animalLabel(genderLabels, animal.gender),
        animalLabel(sizeLabels, animal.size),
        animalLabel(ageRangeLabels, animal.ageRange),
        animalLabel(statusLabels, animal.status),
      ])
      if (result.truncated) {
        rows.push(['ARQUIVO TRUNCADO: limite de linhas por exportação atingido', '', '', '', '', '', ''])
      }
      rows.push([`Total de animais: ${result.total}`, '', '', '', '', '', ''])

      const csv = toCsv(
        ['Nome', 'Espécie', 'Raça', 'Gênero', 'Porte', 'Faixa etária', 'Status'],
        rows,
      )
      const filename = reportFilename('animais', 'csv')
      return new NextResponse(csv, {
        status: 200,
        headers: [
          ['Content-Type', 'text/csv; charset=utf-8'],
          ['Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`],
        ],
      })
    }

    // PDF — resumo por status/espécie + gráfico de distribuição por espécie
    const summaryLines: { label: string; value: string }[] = []
    if (result.truncated) {
      summaryLines.push({ label: 'ARQUIVO TRUNCADO: limite de linhas atingido', value: '—' })
    }
    summaryLines.push({ label: 'Total de animais', value: String(result.total) })
    for (const statusCount of result.byStatus) {
      summaryLines.push({
        label: `Status: ${animalLabel(statusLabels, statusCount.status)}`,
        value: String(statusCount.count),
      })
    }
    for (const speciesCount of result.bySpecies) {
      summaryLines.push({
        label: `Espécie: ${animalLabel(speciesLabels, speciesCount.species)}`,
        value: String(speciesCount.count),
      })
    }

    const doc = {
      title: 'Relatório de Animais',
      generatedAt: formatSpDateTime(new Date()),
      generatedBy: `${session.user.name ?? ''} (${session.user.email})`.trim(),
      filters: filterPairs(parsed.data),
      columns: [
        { label: 'Nome', flex: 1.4 },
        { label: 'Espécie', flex: 1 },
        { label: 'Raça', flex: 1.4 },
        { label: 'Gênero', flex: 0.8 },
        { label: 'Porte', flex: 0.8 },
        { label: 'Faixa etária', flex: 1 },
        { label: 'Status', flex: 1.3 },
      ],
      rows: result.data.map((animal) => [
        animal.name,
        animalLabel(speciesLabels, animal.species),
        animal.breed,
        animalLabel(genderLabels, animal.gender),
        animalLabel(sizeLabels, animal.size),
        animalLabel(ageRangeLabels, animal.ageRange),
        animalLabel(statusLabels, animal.status),
      ]),
      summary: summaryLines,
      chart: {
        title: 'Distribuição por espécie',
        items: result.bySpecies.map((speciesCount) => ({
          label: animalLabel(speciesLabels, speciesCount.species),
          value: speciesCount.count,
        })),
      },
    }

    const filename = reportFilename('animais', 'pdf')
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
