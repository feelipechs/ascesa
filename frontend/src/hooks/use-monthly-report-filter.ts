'use client'

// Hook de filtro do Relatório de Evolução Mensal (RF_S4) — padrão dos outros
// hooks de relatório: a URL é a fonte única de filtros (tela/e-export).

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { MonthlyReportInput } from '@/schemas/report.schema'

export function useMonthlyReportFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const fromMonth = searchParams.get('fromMonth') ?? ''
  const toMonth = searchParams.get('toMonth') ?? ''
  const projectId = searchParams.get('projectId') ?? 'all'

  function setFilter(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === 'all') {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    })
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  function baseFilters(): MonthlyReportInput {
    return {
      ...(fromMonth && { fromMonth }),
      ...(toMonth && { toMonth }),
      ...(projectId !== 'all' && { projectId }),
    }
  }

  return {
    fromMonth,
    toMonth,
    projectId,
    baseFilters,
    handleFromMonthChange: (value: string) => setFilter({ fromMonth: value || null }),
    handleToMonthChange: (value: string) => setFilter({ toMonth: value || null }),
    /** Intervalo completo em UMA navegação (MonthRangePicker emite os dois juntos). */
    handleMonthRangeChange: (range: { fromMonth?: string; toMonth?: string }) =>
      setFilter({ fromMonth: range.fromMonth || null, toMonth: range.toMonth || null }),
    handleProjectChange: (value: string) => setFilter({ projectId: value }),
  }
}
