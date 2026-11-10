'use client'

// ==============================================================================
// registrations-report-content.tsx — Tela do Relatório de Inscrições (RF_S2)
// ==============================================================================
// Resumo por status cobre TODOS os registros do filtro; por projeto aparece
// apenas quando nenhum projeto é filtrado (spec). Export no SERVIDOR.

import { useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { toast } from 'sonner'
import { DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useRegistrationsReport } from '@/hooks/reports/queries'
import { useRegistrationsReportFilter } from '@/hooks/use-registrations-report-filter'
import { ReportsApi, type ExportFormat } from '@/lib/api/reports'
import { formatSpDate, registrationStatusLabels } from '@/lib/report-format'
import { getErrorMessage } from '@/lib/utils'
import { useProjects } from '@/hooks/projects/queries'
import type { RegistrationReportItem } from '@/types'

export function RegistrationsReportContent() {
  const filter = useRegistrationsReportFilter()
  const [pageSize, setPageSize] = useState(10)
  const [exporting, setExporting] = useState(false)

  const { data, isLoading } = useRegistrationsReport(filter.queryFilters(filter.currentPage, pageSize))

  const { data: projectsData } = useProjects({ limit: 100 })
  const projects = projectsData?.data ?? []

  const rows = data?.data ?? []
  const total = data?.meta.total ?? 0
  const byStatus = data?.byStatus ?? []
  const byProject = data?.byProject ?? []

  async function handleExport(format: ExportFormat) {
    try {
      setExporting(true)
      await ReportsApi.downloadRegistrationsReport(filter.baseFilters(), format)
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      toast.error('Falha ao exportar relatório', { description: getErrorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  const columns: ColumnDef<RegistrationReportItem>[] = [
    {
      accessorKey: 'project',
      header: 'Projeto',
      cell: ({ row }) => <span className="font-medium">{row.original.project.title}</span>,
    },
    {
      id: 'eventDate',
      header: 'Data do evento',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatSpDate(row.original.project.eventDate)}</span>
      ),
    },
    {
      id: 'volunteer',
      header: 'Voluntário',
      cell: ({ row }) => row.original.volunteer.name,
    },
    {
      id: 'email',
      header: 'Email',
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.volunteer.email}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ getValue }) => (
        <Badge variant="secondary">{registrationStatusLabels[getValue() as string] ?? ''}</Badge>
      ),
    },
    {
      id: 'createdAt',
      header: 'Inscrição',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatSpDate(row.original.createdAt)}</span>
      ),
    },
  ]

  return (
    <div className="px-4 lg:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Relatório de Inscrições por Projeto</h1>
        <p className="text-sm text-muted-foreground">
          Inscrições de voluntários em projetos/eventos, com resumo por status.
        </p>
      </div>

      {/* Filtros compartilhados — a MESMA query alimenta tela + PDF + CSV */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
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
        <Select value={filter.status} onValueChange={filter.handleStatusChange}>
          <SelectTrigger className="md:w-44">
            <SelectValue placeholder="Status da inscrição" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {Object.entries(registrationStatusLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            className="md:w-36"
            aria-label="Inscrições a partir de"
            title="Inscrições a partir de"
            value={filter.from}
            max={filter.to || undefined}
            onChange={(e) => filter.handleFromChange(e.target.value)}
          />
          <span className="text-muted-foreground text-sm">até</span>
          <Input
            type="date"
            className="md:w-36"
            aria-label="Inscrições até"
            title="Inscrições até"
            value={filter.to}
            min={filter.from || undefined}
            onChange={(e) => filter.handleToChange(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : !rows || rows.length === 0 ? (
        <>
          {byStatus.length > 0 && <StatusSummary byStatus={byStatus} total={total} />}
          <EmptyState title="Nenhum registro encontrado." />
        </>
      ) : (
        <>
          {/* Resumo: cobre TODOS os registros filtrados, não a página */}
          <StatusSummary byStatus={byStatus} total={total} />
          {byProject.length > 0 && filter.projectId === 'all' && (
            <p className="text-sm text-muted-foreground">
              Por projeto:{' '}
              {byProject
                .map((item) => `${item.title} (${item.count})`)
                .join(' · ')}
            </p>
          )}
          {data?.truncated && (
            <p className="rounded border border-border bg-secondary px-3 py-2 text-sm">
              ⚠ A exportação deste relatório foi truncada: o limite de 10.000 linhas por
              arquivo foi atingido. Reduza o período para ver o restante.
            </p>
          )}
          <DataTable
            columns={columns}
            data={rows}
            enableRowSelection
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

function StatusSummary({
  byStatus,
  total,
}: {
  byStatus: { status: string; count: number }[]
  total: number
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">
        Total de <span className="font-medium text-foreground">{total}</span> inscrição(ões)
        com os filtros atuais (o export contém todos):
      </span>
      {byStatus.map((item) => (
        <Badge key={item.status} variant="outline">
          {registrationStatusLabels[item.status] ?? item.status}: {item.count}
        </Badge>
      ))}
    </div>
  )
}
