'use client'

// ==============================================================================
// monthly-report-content.tsx — Evolução Mensal de Inscrições (RF_S4)
// ==============================================================================
// Sem período informado: últimos 12 meses no fuso America/Sao_Paulo (spec).
// O gráfico da tela usa a MESMA série (`months`, meses vazios = 0) do PDF.

import { useState } from 'react'
import { toast } from 'sonner'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { MonthRangePicker } from '@/components/ui/date-picker'
import { EmptyState } from '@/components/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useMonthlyReport } from '@/hooks/reports/queries'
import { useMonthlyReportFilter } from '@/hooks/use-monthly-report-filter'
import { ReportsApi, type ExportFormat } from '@/lib/api/reports'
import { monthLabel } from '@/lib/report-format'
import { getErrorMessage } from '@/lib/utils'
import { useProjects } from '@/hooks/projects/queries'

export function MonthlyReportContent() {
  const filter = useMonthlyReportFilter()
  const [exporting, setExporting] = useState(false)

  const { data, isLoading } = useMonthlyReport(filter.baseFilters())

  const { data: projectsData } = useProjects({ limit: 100 })
  const projects = projectsData?.data ?? []

  const months = data?.months ?? []
  const total = data?.total ?? 0
  const peak = data?.peak ?? null

  async function handleExport(format: ExportFormat) {
    try {
      setExporting(true)
      await ReportsApi.downloadMonthlyReport(filter.baseFilters(), format)
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      toast.error('Falha ao exportar relatório', { description: getErrorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="px-4 lg:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Evolução Mensal de Inscrições</h1>
        <p className="text-sm text-muted-foreground">
          Quantidade de inscrições por mês (fuso America/Sao_Paulo), incluindo meses sem
          inscrições. Sem período informado: últimos 12 meses.
        </p>
      </div>

      {/* Filtros compartilhados — a MESMA query alimenta tela + PDF + CSV */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <MonthRangePicker
          className="md:w-64"
          ariaLabel="Período mensal"
          value={{ fromMonth: filter.fromMonth || undefined, toMonth: filter.toMonth || undefined }}
          onChange={filter.handleMonthRangeChange}
        />
        <Select value={filter.projectId} onValueChange={filter.handleProjectChange}>
          <SelectTrigger className="md:w-52">
            <SelectValue placeholder="Projeto/evento" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os projetos</SelectItem>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Inscrições por mês</CardTitle>
            <CardDescription>Série contínua — meses sem inscrições aparecem em zero</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-56 w-full rounded-lg" />
            ) : months.length === 0 ? (
              <EmptyState title="Nenhum registro encontrado." />
            ) : (
              <ChartContainer
                config={{ count: { label: 'Inscrições', color: 'var(--chart-1)' } }}
                className="h-56"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={months.map((point) => ({
                      label: monthLabel(point.month),
                      count: point.count,
                    }))}
                    margin={{ left: -16, right: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      // 12 meses não cabem com rótulo completo: inclina.
                      angle={-35}
                      textAnchor="end"
                      height={48}
                      interval={0}
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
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

        <Card>
          <CardHeader>
            <CardTitle>Resumo</CardTitle>
            <CardDescription>
              Mesmos números do PDF e do CSV — dos registros filtrados
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <Skeleton className="h-16 w-full rounded-lg" />
            ) : (
              <>
                <p className="text-3xl font-semibold tabular-nums">{total}</p>
                <p className="text-sm text-muted-foreground">
                  {total === 0
                    ? 'Sem inscrições no período — o export contém os meses zerados.'
                    : `inscrições no período (${months[0] ? monthLabel(months[0].month) : '—'} a ${months[months.length - 1] ? monthLabel(months[months.length - 1].month) : '—'}; o export contém todos)`}
                </p>
                {peak && (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="outline">
                      Mês com mais inscrições: {monthLabel(peak.month)} ({peak.count})
                    </Badge>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Exportar:</span>
        <Button
          variant="outline"
          disabled={exporting || (total === 0 && months.length === 0)}
          onClick={() => handleExport('pdf')}
        >
          {exporting ? 'Gerando...' : 'PDF'}
        </Button>
        <Button
          variant="outline"
          disabled={exporting || (total === 0 && months.length === 0)}
          onClick={() => handleExport('csv')}
        >
          CSV (Excel)
        </Button>
      </div>
    </div>
  )
}
