import { Search } from 'lucide-react'
import type { ReactNode } from 'react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/*
 * Building blocks shared by the super admin sections, so they read as the
 * same Zona Gol panel as the league admin and team owner areas.
 */
export const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h2 className="text-xl font-bold text-white sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-white/60">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative md:w-72">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50" aria-hidden="true" />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-10 border-white/15 bg-white/5 pl-9 text-white placeholder:text-white/40"
      />
    </div>
  )
}

export interface Chip<T extends string> {
  id: T
  label: string
  count: number
}

export function FilterChips<T extends string>({ chips, value, onChange, label }: { chips: Chip<T>[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div role="group" aria-label={label} className="flex w-max gap-1.5">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={value === c.id}
            aria-label={`${c.label} (${c.count})`}
            onClick={() => onChange(c.id)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
              value === c.id ? 'border-gol-400/50 bg-gol-400/15 font-medium text-white' : 'border-white/15 text-white/70 hover:border-white/30 hover:text-white',
            )}
          >
            {c.label}
            <span className="text-xs tabular-nums text-white/50">{c.count}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Active / inactive with a dot and a word, never color alone. */
export function StatusPill({ active, feminine = false }: { active: boolean; feminine?: boolean }) {
  const word = active ? (feminine ? 'Activa' : 'Activo') : feminine ? 'Inactiva' : 'Inactivo'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        active ? 'border-gol-400/30 bg-gol-400/10 text-gol-300' : 'border-white/15 bg-white/5 text-white/60',
      )}
    >
      <span className={cn('size-1.5 rounded-full', active ? 'bg-gol-400' : 'bg-white/40')} aria-hidden="true" />
      {word}
    </span>
  )
}

/** Empty result of a search or filter inside a loaded list. */
export function NoMatches({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-white/60">{children}</p>
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

/** Lower case without accents, for forgiving searches. */
export const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export const formatDay = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
