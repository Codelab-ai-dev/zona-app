import { AlertCircle, AlertTriangle, CheckCircle } from 'lucide-react'

import { cn } from '@/lib/utils'

import { statusLabels } from './transaction-types'

const statusClass: Record<string, string> = {
  pending: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
  paid: 'border-gol-400/30 bg-gol-400/10 text-gol-200',
  partial: 'border-sky-400/30 bg-sky-400/10 text-sky-200',
  overdue: 'border-red-500/35 bg-red-500/10 text-red-200',
  cancelled: 'border-white/15 bg-white/5 text-white/60',
  waived: 'border-white/15 bg-white/5 text-white/60',
}

const dotClass: Record<string, string> = {
  pending: 'bg-amber-300',
  paid: 'bg-gol-400',
  partial: 'bg-sky-300',
  overdue: 'bg-red-400',
  cancelled: 'bg-white/40',
  waived: 'bg-white/40',
}

const pill = 'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium'

export function TransactionStatusBadge({ status }: { status: string }) {
  return (
    <span className={cn(pill, statusClass[status] ?? statusClass.pending)}>
      <span className={cn('size-1.5 rounded-full', dotClass[status] ?? dotClass.pending)} aria-hidden="true" />
      {statusLabels[status] ?? status}
    </span>
  )
}

/** Account standing of a team: overdue charges, outstanding debt or up to date. */
export function TeamStatusBadge({ pendingBalance, overdueCount }: { pendingBalance: string; overdueCount: number }) {
  if (overdueCount > 0) {
    return (
      <span className={cn(pill, statusClass.overdue)}>
        <AlertTriangle className="size-3" aria-hidden="true" />
        {overdueCount} vencido(s)
      </span>
    )
  }
  if (Number(pendingBalance) > 0) {
    return (
      <span className={cn(pill, statusClass.pending)}>
        <AlertCircle className="size-3" aria-hidden="true" />
        Con deuda
      </span>
    )
  }
  return (
    <span className={cn(pill, statusClass.paid)}>
      <CheckCircle className="size-3" aria-hidden="true" />
      Al corriente
    </span>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
}

/** Team logo, or its initials on a round chip. */
export function TeamAvatar({ name, logo, size = 'sm' }: { name: string; logo?: string; size?: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'size-10 text-xs' : 'size-8 text-[10px]'
  return logo ? (
    <img src={logo} alt="" className={cn(box, 'shrink-0 rounded-full border border-white/15 object-cover')} />
  ) : (
    <span
      className={cn(box, 'grid shrink-0 place-items-center rounded-full border border-white/15 bg-slate-800 font-semibold text-white/80')}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}
