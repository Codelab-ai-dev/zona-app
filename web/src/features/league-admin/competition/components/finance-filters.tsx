import { Search } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

import { statusFilterLabels, transactionTypes } from './transaction-types'

export interface TransactionFilterState {
  search: string
  status: string
  type: string
}

export const noFilters: TransactionFilterState = { search: '', status: 'all', type: 'all' }

const glassField =
  'h-10 rounded-lg border-white/15 bg-white/[0.04] text-white focus-visible:border-gol-400/60 focus-visible:ring-gol-400/25 md:h-10 md:text-sm data-[size=default]:h-10'

/** Search (`q`), status and type: all server-side filters. */
export function FinanceFilters({ value, onChange }: { value: TransactionFilterState; onChange: (next: TransactionFilterState) => void }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <div className="relative md:flex-1">
        <Label htmlFor="filter-search" className="sr-only">
          Buscar transacciones
        </Label>
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
        <Input
          id="filter-search"
          placeholder="Buscar por descripción, equipo..."
          value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })}
          type="search"
          className={`pl-10 placeholder:text-white/35 ${glassField}`}
        />
      </div>
      <div className="md:w-48">
        <Label htmlFor="filter-status" className="sr-only">
          Filtrar por estado
        </Label>
        <Select value={value.status} onValueChange={(status) => onChange({ ...value, status })}>
          <SelectTrigger id="filter-status" className={`w-full ${glassField}`}>
            <SelectValue placeholder="Todos los estados" />
          </SelectTrigger>
          <SelectContent className="bg-slate-900 border-white/20 text-white">
            <SelectItem value="all">Todos los estados</SelectItem>
            {Object.entries(statusFilterLabels).map(([status, label]) => (
              <SelectItem key={status} value={status}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="md:w-56">
        <Label htmlFor="filter-type" className="sr-only">
          Filtrar por tipo
        </Label>
        <Select value={value.type} onValueChange={(type) => onChange({ ...value, type })}>
          <SelectTrigger id="filter-type" className={`w-full ${glassField}`}>
            <SelectValue placeholder="Todos los tipos" />
          </SelectTrigger>
          <SelectContent className="bg-slate-900 border-white/20 text-white max-h-72">
            <SelectItem value="all">Todos los tipos</SelectItem>
            {transactionTypes.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
