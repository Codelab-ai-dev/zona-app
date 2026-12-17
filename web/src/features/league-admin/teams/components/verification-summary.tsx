import { CheckCircle, CreditCard, Users, XCircle } from 'lucide-react'

import { cn } from '@/lib/utils'

import type { VerificationStatus, VerificationSummary as Summary } from '../types'

interface Props {
  summary: Summary | undefined
  /** Current status filter; '' is everyone. */
  active?: VerificationStatus | ''
  onPick?: (status: VerificationStatus | '') => void
}

const TILES = [
  { status: '' as const, key: 'total' as const, label: 'Total', Icon: Users, tone: 'text-white', ring: 'border-gol-400/50 bg-gol-400/10' },
  { status: 'pending' as const, key: 'pending' as const, label: 'Pendientes', Icon: CreditCard, tone: 'text-amber-200', ring: 'border-amber-400/50 bg-amber-400/10' },
  { status: 'verified' as const, key: 'verified' as const, label: 'Verificados', Icon: CheckCircle, tone: 'text-gol-300', ring: 'border-gol-400/50 bg-gol-400/10' },
  { status: 'no_document' as const, key: 'no_document' as const, label: 'Sin INE', Icon: XCircle, tone: 'text-red-200', ring: 'border-red-400/50 bg-red-500/10' },
]

/** Counters (Total, Pendientes, Verificados, Sin INE); each one also filters the list. */
export function VerificationSummary({ summary, active, onPick }: Props) {
  const value = (n: number | undefined) => (n === undefined ? '–' : n)
  return (
    <div role="group" aria-label="Filtrar por estado" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {TILES.map(({ status, key, label, Icon, tone, ring }) => {
        const pressed = active === status
        return (
          <button
            key={key}
            type="button"
            aria-pressed={pressed}
            onClick={() => onPick?.(status)}
            className={cn(
              'flex items-center gap-3 rounded-2xl border p-4 text-left backdrop-blur-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
              pressed ? ring : 'border-white/10 bg-white/[0.04] hover:border-white/25',
            )}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
              <Icon className={cn('size-5', tone)} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className={cn('block font-display text-2xl font-bold leading-tight', tone)}>{value(summary?.[key])}</span>
              <span className="block text-xs uppercase tracking-wide text-white/50">{label}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
