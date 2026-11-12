'use client'

// ==============================================================================
// date-picker.tsx — Pickers de data/período (Popover + Calendar)
// ==============================================================================
// Composição do Popover (Radix, `asChild`) com o Calendar (react-day-picker
// v10). Substitui o `<input type="date|month">` nativo: o `type="month"` não é
// suportado no Firefox (degrada para campo de texto) e o nativo tem UX
// inconsistente entre navegadores.
//
// Contrato de saída (compatível com os schemas Zod de relatório e os hooks de
// filtro por URL): DatePicker/DateRangePicker emitem "YYYY-MM-DD";
// MonthRangePicker emite "YYYY-MM". Conversão com date-fns (fuso local do
// browser — NÃO usar os getters UTC de utils-date, que deslocam um dia).

import * as React from 'react'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { type DateRange } from 'react-day-picker'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const START_MONTH = new Date(new Date().getFullYear() - 5, 0, 1)
const END_MONTH = new Date(new Date().getFullYear() + 1, 11, 1)

const MIN_YEAR = new Date().getFullYear() - 5
const MAX_YEAR = new Date().getFullYear() + 1

const MONTH_LABELS = Array.from({ length: 12 }, (_, index) =>
  format(new Date(2024, index, 1), 'MMM', { locale: ptBR }).toUpperCase(),
)

// ------------------------------------------------------------------------------
// DatePicker — data única ("YYYY-MM-DD")
// ------------------------------------------------------------------------------

export type DatePickerProps = {
  value?: string
  onChange?: (value: string | undefined) => void
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'Selecionar data',
  ariaLabel = 'Selecionar data',
  disabled,
  className,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const selected = value ? parseISO(value) : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          data-empty={!value}
          aria-label={ariaLabel}
          className={cn(
            'justify-start font-normal data-[empty=true]:text-muted-foreground',
            className,
          )}
        >
          <CalendarIcon />
          {selected ? format(selected, 'dd/MM/yyyy', { locale: ptBR }) : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={ptBR}
          captionLayout="dropdown"
          startMonth={START_MONTH}
          endMonth={END_MONTH}
          defaultMonth={selected}
          selected={selected}
          onSelect={(date) => {
            onChange?.(date ? format(date, 'yyyy-MM-dd') : undefined)
            if (date) setOpen(false)
          }}
        />
        <ClearRow
          disabled={!value}
          onClear={() => {
            onChange?.(undefined)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

// ------------------------------------------------------------------------------
// DateRangePicker — intervalo de datas ("YYYY-MM-DD")
// ------------------------------------------------------------------------------

export type DateRangeValue = { from?: string; to?: string }

export type DateRangePickerProps = {
  value?: DateRangeValue
  onChange?: (value: DateRangeValue) => void
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
}

export function DateRangePicker({
  value,
  onChange,
  placeholder = 'Selecionar período',
  ariaLabel = 'Selecionar período',
  disabled,
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false)
  const range: DateRange | undefined = value?.from
    ? {
        from: parseISO(value.from),
        to: value.to ? parseISO(value.to) : undefined,
      }
    : undefined

  function label(): React.ReactNode {
    if (!range?.from) return <span>{placeholder}</span>
    const fromText = format(range.from, 'dd/MM/yyyy')
    return range.to ? (
      <span>
        {fromText} – {format(range.to, 'dd/MM/yyyy')}
      </span>
    ) : (
      <span>
        {fromText} – <span className="text-muted-foreground">…</span>
      </span>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          data-empty={!range?.from}
          aria-label={ariaLabel}
          className={cn(
            'justify-start font-normal data-[empty=true]:text-muted-foreground',
            className,
          )}
        >
          <CalendarIcon />
          {label()}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          locale={ptBR}
          captionLayout="dropdown"
          numberOfMonths={2}
          startMonth={START_MONTH}
          endMonth={END_MONTH}
          defaultMonth={range?.from}
          selected={range}
          onSelect={(next) => {
            onChange?.({
              from: next?.from ? format(next.from, 'yyyy-MM-dd') : undefined,
              to: next?.to ? format(next.to, 'yyyy-MM-dd') : undefined,
            })
          }}
        />
        <ClearRow
          disabled={!range?.from}
          onClear={() => {
            onChange?.({})
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

// ------------------------------------------------------------------------------
// MonthRangePicker — intervalo de MESES ("YYYY-MM"), para o relatório mensal
// ------------------------------------------------------------------------------
// Dois cliques: primeiro marca o mês inicial, segundo o final (se invertidos,
// são ordenados). Painel de meses + navegação de ano — sem "dia ignorado".

export type MonthRangeValue = { fromMonth?: string; toMonth?: string }

export type MonthRangePickerProps = {
  value?: MonthRangeValue
  onChange?: (value: MonthRangeValue) => void
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
}

function monthLabel(month?: string): string {
  if (!month) return ''
  return format(parseISO(`${month}-01`), 'MMM/yyyy', { locale: ptBR })
}

export function MonthRangePicker({
  value,
  onChange,
  placeholder = 'Selecionar período',
  ariaLabel = 'Selecionar período',
  disabled,
  className,
}: MonthRangePickerProps) {
  const [open, setOpen] = React.useState(false)
  const fromYear = value?.fromMonth ? Number(value.fromMonth.slice(0, 4)) : undefined
  const [viewYear, setViewYear] = React.useState(fromYear ?? new Date().getFullYear())

  React.useEffect(() => {
    if (open) setViewYear(fromYear ?? new Date().getFullYear())
    // Recalcula o ano exibido ao abrir o popover com o valor atual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function selectMonth(monthIndex: number) {
    const ym = `${viewYear}-${String(monthIndex + 1).padStart(2, '0')}`
    // Nova seleção quando não há início, ou quando o intervalo já está completo.
    if (!value?.fromMonth || value.toMonth) {
      onChange?.({ fromMonth: ym, toMonth: undefined })
      return
    }
    // Segundo clique completa o intervalo (ordena se o usuário escolheu invertido).
    const start = value.fromMonth
    onChange?.(start <= ym ? { fromMonth: start, toMonth: ym } : { fromMonth: ym, toMonth: start })
    setOpen(false)
  }

  function isInRange(monthIndex: number): boolean {
    if (!value?.fromMonth || !value.toMonth) return false
    const ym = `${viewYear}-${String(monthIndex + 1).padStart(2, '0')}`
    return ym >= value.fromMonth && ym <= value.toMonth
  }

  const fullLabel =
    value?.fromMonth && value.toMonth
      ? `${monthLabel(value.fromMonth)} – ${monthLabel(value.toMonth)}`
      : value?.fromMonth
        ? `${monthLabel(value.fromMonth)} – …`
        : null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          data-empty={!fullLabel}
          aria-label={ariaLabel}
          className={cn(
            'justify-start font-normal data-[empty=true]:text-muted-foreground',
            className,
          )}
        >
          <CalendarIcon />
          {fullLabel ?? <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3" align="start">
        <div className="mb-2 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Ano anterior"
            disabled={viewYear <= MIN_YEAR}
            onClick={() => setViewYear((year) => year - 1)}
          >
            <ChevronLeft />
          </Button>
          <span className="text-sm font-medium tabular-nums">{viewYear}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Próximo ano"
            disabled={viewYear >= MAX_YEAR}
            onClick={() => setViewYear((year) => year + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="grid w-56 grid-cols-3 gap-1" role="listbox" aria-label="Meses">
          {MONTH_LABELS.map((monthLabelShort, index) => {
            const isFrom = value?.fromMonth === `${viewYear}-${String(index + 1).padStart(2, '0')}`
            const isTo = value?.toMonth === `${viewYear}-${String(index + 1).padStart(2, '0')}`
            const middle = isInRange(index) && !isFrom && !isTo
            return (
              <Button
                key={monthLabelShort}
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`${MONTH_LABELS[index]} de ${viewYear}`}
                aria-selected={isFrom || isTo}
                onClick={() => selectMonth(index)}
                className={cn(
                  'px-1 text-xs',
                  (isFrom || isTo) && 'bg-primary text-primary-foreground hover:bg-primary',
                  middle && 'bg-accent text-accent-foreground',
                )}
              >
                {monthLabelShort}
              </Button>
            )
          })}
        </div>
        <ClearRow
          className="mt-2"
          disabled={!value?.fromMonth}
          onClear={() => {
            onChange?.({})
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

// ------------------------------------------------------------------------------
// Rodapé compartilhado: botão "Limpar" fecha o popover e zera o valor.
// ------------------------------------------------------------------------------

function ClearRow({ onClear, disabled, className }: { onClear: () => void; disabled: boolean; className?: string }) {
  return (
    <div className={cn('border-t p-2', className)}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full"
        disabled={disabled}
        onClick={onClear}
      >
        <X /> Limpar
      </Button>
    </div>
  )
}
