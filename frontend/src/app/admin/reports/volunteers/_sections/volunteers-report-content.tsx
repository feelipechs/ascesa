'use client'

// ==============================================================================
// volunteers-report-content.tsx — Tela do Relatório de Voluntários (RF_S1)
// ==============================================================================
// Filtros por URL (useVolunteersReportFilter): tela, PDF e CSV compartilham a
// mesma query, por isso o total é o mesmo nos três. Export vai ao SERVIDOR
// (dropdown do DataTable), trazendo todos os registros do filtro.

import { useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { toast } from 'sonner'
import { DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useVolunteersReport } from '@/hooks/reports/queries'
import { useVolunteersReportFilter } from '@/hooks/use-volunteers-report-filter'
import { ReportsApi, type ExportFormat } from '@/lib/api/reports'
import { formatSpDate, registrationStatusLabels } from '@/lib/report-format'
import { getErrorMessage } from '@/lib/utils'
import { useProjects } from '@/hooks/projects/queries'
import type { VolunteerReportItem } from '@/types'

type VolunteerReportRow = VolunteerReportItem

export function VolunteersReportContent() {
  const filter = useVolunteersReportFilter()
  const [pageSize, setPageSize] = useState(10)
  const [exporting, setExporting] = useState(false)

  const { data, isLoading, isPlaceholderData } = useVolunteersReport(
    filter.queryFilters(filter.currentPage, pageSize),
  )

  // Lista de projetos para o filtro (independente do filtro aplicado)
  const { data: projectsData } = useProjects({ limit: 100 })
  const projects = projectsData?.data ?? []

  const rows = data?.data ?? []
  const total = data?.meta.total ?? 0
  const truncated = data?.truncated ?? false

  async function handleExport(format: ExportFormat) {
    try {
      setExporting(true)
      await ReportsApi.downloadVolunteersReport(filter.exportFilters(), format)
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      toast.error('Falha ao exportar relatório', { description: getErrorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  const columns: ColumnDef<VolunteerReportRow>[] = [
    {
      accessorKey: 'name',
      header: 'Nome',
      cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
    },
    {
      accessorKey: 'phone',
      header: 'Telefone',
      cell: ({ getValue }) => {
        const phone = getValue() as string | null
        return <span className="text-muted-foreground">{phone ?? '—'}</span>
      },
    },
    {
      accessorKey: 'createdAt',
      header: 'Cadastro',
      cell: ({ getValue }) => (
        <span className="text-muted-foreground">{formatSpDate(getValue() as string)}</span>
      ),
    },
    {
      accessorKey: '_count',
      header: 'Inscrições',
      cell: ({ row }) => {
        const count = row.original._count.registrations
        return <span className="tabular-nums">{count}</span>
      },
    },
  ]

  return (
    <div className="px-4 lg:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Relatório de Voluntários</h1>
        <p className="text-sm text-muted-foreground">
          Lista de voluntários e respostas de inscrição vinculadas aos seus projetos/eventos.
        </p>
      </div>

      {/* Filtros compartilhados — a MESMA query alimenta tela + PDF + CSV */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <Input
          type="search"
          placeholder="Nome ou email do voluntário"
          className="md:max-w-xs"
          value={filter.search}
          onChange={(e) => filter.handleSearchChange(e.target.value)}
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
            aria-label="Cadastro a partir de"
            title="Cadastro a partir de"
            value={filter.from}
            max={filter.to || undefined}
            onChange={(e) => filter.handleFromChange(e.target.value)}
          />
          <span className="text-muted-foreground text-sm">até</span>
          <Input
            type="date"
            className="md:w-36"
            aria-label="Cadastros até"
            title="Cadastros até"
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
        <EmptyState title="Nenhum registro encontrado." />
      ) : (
        <>
          {/* Resumo: total idêntico em tela/PDF/CSV (mesma query no servidor) */}
          <p className="text-sm text-muted-foreground">
            {isPlaceholderData && <span className="mr-1">Atualizando… ·</span>}
            Exibindo {rows.length} registro(s) nesta página —{` `}
            total de <span className="font-medium text-foreground">{total}</span> com os filtros
            atuais (o export contém todos).
          </p>
          {truncated && (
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
              onSearchChange: (value) => filter.handleSearchChange(value),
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
