'use client'

// Hook de filtro do Relatório de Inscrições por Projeto (RF_S2) — padrão do
// use-volunteers-report-filter: a URL é a fonte única (tela/e-mail/export).

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { RegistrationsReportInput } from '@/schemas/report.schema'

export function useRegistrationsReportFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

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

  function baseFilters(): RegistrationsReportInput {
    return {
      ...(projectId !== 'all' && { projectId }),
      ...(status !== 'all' && { status: status as RegistrationsReportInput['status'] }),
      ...(from && { from }),
      ...(to && { to }),
    }
  }

  /** Filtros + paginação (tela json). */
  function queryFilters(page: number, limit: number): RegistrationsReportInput & { page: number; limit: number } {
    return { ...baseFilters(), page, limit }
  }

  return {
    projectId,
    status,
    from,
    to,
    currentPage,
    baseFilters,
    queryFilters,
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
