'use client'

// Hook de filtro do Relatório de Animais (RF_S3) — mesma base dos hooks de
// filtro por URL: a fonte única é a URL, "all" limpa o parâmetro.

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { AnimalsReportInput } from '@/schemas/report.schema'

const FILTER_KEYS = ['species', 'size', 'ageRange', 'gender', 'status'] as const

export function useAnimalsReportFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const currentPage = Number(searchParams.get('page') ?? '1')

  function get(key: string): string {
    return searchParams.get(key) ?? 'all'
  }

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

  function baseFilters(): AnimalsReportInput {
    return FILTER_KEYS.reduce((acc, key) => {
      const value = searchParams.get(key)
      if (value && value !== 'all') {
        // Cast ok: os valores validados vêm dos <Select> com options dos enums.
        ;(acc as Record<string, unknown>)[key] = value
      }
      return acc
    }, {} as AnimalsReportInput)
  }

  function queryFilters(page: number, limit: number): AnimalsReportInput & { page: number; limit: number } {
    return { ...baseFilters(), page, limit }
  }

  return {
    currentPage,
    baseFilters,
    queryFilters,
    get,
    handleEnumChange: (key: (typeof FILTER_KEYS)[number]) => (value: string) =>
      setFilter({ [key]: value }),
    handlePageChange: (page: number) => setFilter({ page: page === 1 ? null : String(page) }),
  }
}
