'use client'

// Hook de filtro do relatório de voluntários (RF_S1) — padrão use-animals-filter:
// a URL é a única fonte de verdade (compartilha filtros com o export pq a rota
// valida os mesmos parâmetros). Value "all" = filtro limpo da URL.

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { VolunteersReportInput } from '@/schemas/report.schema'

export function useVolunteersReportFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const search = searchParams.get('search') ?? ''
  const projectId = searchParams.get('projectId') ?? 'all'
  const status = searchParams.get('status') ?? 'all'
  const from = searchParams.get('from') ?? ''
  const to = searchParams.get('to') ?? ''
  const currentPage = Number(searchParams.get('page') ?? '1')

  function setFilter(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === 'all') {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    })
    if (!('page' in updates)) params.delete('page')
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  /** Filtros no formato enviado à rota (tela json e export usam o mesmo). */
  function queryFilters(page: number, limit: number): VolunteersReportInput & { page: number; limit: number } {
    return {
      ...(search && { search }),
      ...(projectId !== 'all' && { projectId }),
      ...(status !== 'all' && { status: status as VolunteersReportInput['status'] }),
      ...(from && { from }),
      ...(to && { to }),
      page,
      limit,
    }
  }

  /** Filtros puros (sem paginação) — usados pelo export (server traz tudo). */
  function exportFilters(): VolunteersReportInput {
    return {
      ...(search && { search }),
      ...(projectId !== 'all' && { projectId }),
      ...(status !== 'all' && { status: status as VolunteersReportInput['status'] }),
      ...(from && { from }),
      ...(to && { to }),
    }
  }

  return {
    search,
    projectId,
    status,
    from,
    to,
    currentPage,
    setFilter,
    queryFilters,
    exportFilters,
    handleSearchChange: (value: string) => setFilter({ search: value || null }),
    handleProjectChange: (value: string) => setFilter({ projectId: value }),
    handleStatusChange: (value: string) => setFilter({ status: value }),
    handleFromChange: (value: string) => setFilter({ from: value || null }),
    handleToChange: (value: string) => setFilter({ to: value || null }),
    /** Intervalo completo em UMA navegação (DateRangePicker emite os dois juntos). */
    handleRangeChange: (range: { from?: string; to?: string }) =>
      setFilter({ from: range.from || null, to: range.to || null }),
    handlePageChange: (page: number) => setFilter({ page: page === 1 ? null : String(page) }),
  }
}
