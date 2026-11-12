'use client'

// ==============================================================================
// animals-report-content.tsx — Tela do Relatório de Animais (RF_S3)
// ==============================================================================
// O sistema não registra adoções: o relatório mostra apenas o status atual.
// O gráfico da tela (distribuição por espécie) usa a MESMA fonte de dados
// (bySpecies, que cobre todos os registros filtrados) que alimenta o PDF.

import { useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAnimalsReport } from '@/hooks/reports/queries'
import { useAnimalsReportFilter } from '@/hooks/use-animals-report-filter'
import { ReportsApi, type ExportFormat } from '@/lib/api/reports'
import {
  ageRangeOptions,
  ageRangeLabels,
  genderOptions,
  genderLabels,
  sizeOptions,
  sizeLabels,
  speciesOptions,
  speciesLabels,
  statusOptions,
  statusLabels,
} from '@/lib/animal-labels'
import { getErrorMessage } from '@/lib/utils'
import type { AnimalListItem } from '@/types'

export function AnimalsReportContent() {
  const filter = useAnimalsReportFilter()
  const [pageSize, setPageSize] = useState(10)
  const [exporting, setExporting] = useState(false)

  const { data, isLoading } = useAnimalsReport(filter.queryFilters(filter.currentPage, pageSize))

  const rows = data?.data ?? []
  const total = data?.meta.total ?? 0
  const byStatus = data?.byStatus ?? []
  const bySpecies = data?.bySpecies ?? []

  async function handleExport(format: ExportFormat) {
    try {
      setExporting(true)
      await ReportsApi.downloadAnimalsReport(filter.baseFilters(), format)
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      toast.error('Falha ao exportar relatório', { description: getErrorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  const columns: ColumnDef<AnimalListItem>[] = [
    {
      accessorKey: 'name',
      header: 'Nome',
      cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>,
    },
    {
      id: 'species',
      header: 'Espécie',
      cell: ({ row }) => speciesLabels[row.original.species] ?? row.original.species,
    },
    {
      accessorKey: 'breed',
      header: 'Raça',
      cell: ({ getValue }) => (
        <span className="text-muted-foreground">{(getValue() as string) ?? '—'}</span>
      ),
    },
    {
      id: 'gender',
      header: 'Gênero',
      cell: ({ row }) =>
        row.original.gender ? (genderLabels[row.original.gender] ?? '—') : '—',
    },
    {
      id: 'size',
      header: 'Porte',
      cell: ({ row }) => (row.original.size ? (sizeLabels[row.original.size] ?? '—') : '—'),
    },
    {
      id: 'ageRange',
      header: 'Faixa etária',
      cell: ({ row }) =>
        row.original.ageRange ? (ageRangeLabels[row.original.ageRange] ?? '—') : '—',
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge variant="secondary">{statusLabels[row.original.status] ?? row.original.status}</Badge>
      ),
    },
  ]

  return (
    <div className="px-4 lg:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Relatório de Animais</h1>
        <p className="text-sm text-muted-foreground">
          Panorama dos animais sob cuidado da ONG e distribuição por espécie.
        </p>
      </div>

      {/* Filtros compartilhados — a MESMA query alimenta tela + PDF + CSV */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {(
          [
            ['species', { all: 'Todas as espécies', options: speciesOptions }],
            ['size', { all: 'Todos os portes', options: sizeOptions }],
            ['ageRange', { all: 'Todas as faixas', options: ageRangeOptions }],
            ['gender', { all: 'Todos os gêneros', options: genderOptions }],
            ['status', { all: 'Todos os status', options: statusOptions }],
          ] as const
        ).map(([key, config]) => (
          <Select
            key={key}
            value={filter.get(key)}
            onValueChange={filter.handleEnumChange(key)}
          >
            <SelectTrigger className="sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{config.all}</SelectItem>
              {config.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ))}
      </div>

      {/* Gráfico da tela: distribuição por espécie, incluindo registros de fora da página */}
      <Card>
        <CardHeader>
          <CardTitle>Distribuição por espécie</CardTitle>
          <CardDescription>
            Animais com os filtros atuais ({total} no total — o export contém todos)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-40 w-full rounded-lg" />
          ) : bySpecies.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum registro encontrado.</p>
          ) : (
            <ChartContainer
              config={{ count: { label: 'Animais', color: 'var(--chart-1)' } }}
              className="h-56"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={bySpecies.map((item) => ({
                    label: speciesLabels[item.species] ?? item.species,
                    count: item.count,
                  }))}
                  margin={{ left: -16, right: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={40}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="count"
                    stroke="var(--color-count)"
                    fill="var(--color-count)"
                    radius={4}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : !rows || rows.length === 0 ? (
        <EmptyState title="Nenhum registro encontrado." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Por status:</span>
            {byStatus.map((item) => (
              <Badge key={item.status} variant="outline">
                {statusLabels[item.status] ?? item.status}: {item.count}
              </Badge>
            ))}
          </div>
          {data?.truncated && (
            <p className="rounded border border-border bg-secondary px-3 py-2 text-sm">
              ⚠ A exportação deste relatório foi truncada: o limite de 10.000 linhas por
              arquivo foi atingido. Ajuste os filtros para ver o restante.
            </p>
          )}
          <DataTable
            columns={columns}
            data={rows}
            enableRowSelection
            // Sem busca server-side neste relatório: o campo embutido não
            // teria efeito (modo servidor ignora o filtro local).
            hideSearch
            serverPagination={{
              totalRows: total,
              pageIndex: filter.currentPage - 1,
              pageSize,
              onPaginationChange: ({ pageIndex: nextPage, pageSize: nextSize }) => {
                if (nextSize !== pageSize) {
                  setPageSize(nextSize)
                  filter.handlePageChange(1)
                  return
                }
                filter.handlePageChange(nextPage + 1)
              },
            }}
            serverExport={{
              onExport: handleExport,
              exporting,
              disabled: total === 0,
            }}
          />
        </>
      )}
    </div>
  )
}
