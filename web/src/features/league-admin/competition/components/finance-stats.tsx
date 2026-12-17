import { AlertTriangle, TrendingUp, Users, Wallet, type LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

import { formatMoney } from '../money'
import type { LeagueSummary, TeamBalance } from '../types'

interface StatTileProps {
  title: string
  value: string
  description: string
  icon: LucideIcon
  tone: 'gol' | 'amber' | 'red' | 'slate'
  alert?: boolean
}

const toneClass: Record<StatTileProps['tone'], string> = {
  gol: 'bg-gol-400/10 text-gol-300',
  amber: 'bg-amber-400/10 text-amber-300',
  red: 'bg-red-500/10 text-red-300',
  slate: 'bg-white/5 text-white/60',
}

function StatTile({ title, value, description, icon: Icon, tone, alert }: StatTileProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border bg-white/[0.04] p-4 backdrop-blur-xl',
        alert ? 'border-red-500/40' : 'border-white/10',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <dt className="text-xs font-medium uppercase tracking-wide text-white/50">{title}</dt>
        <span className={cn('grid size-8 place-items-center rounded-lg', toneClass[tone])} aria-hidden="true">
          <Icon className="size-4" />
        </span>
      </div>
      <dd className="mt-2">
        <span className="block font-display text-2xl font-bold tabular-nums text-white">{value}</span>
        <span className="mt-0.5 block text-xs text-white/50">{description}</span>
      </dd>
    </div>
  )
}

/** The four headline numbers of the finance dashboard. `summary` is undefined until the league has finance data. */
export function FinanceStats({
  summary,
  balances,
  currency,
  pendingCount,
}: {
  summary?: LeagueSummary
  balances: TeamBalance[]
  currency: string
  pendingCount: number
}) {
  const teamsWithDebt = balances.filter((b) => Number(b.pending_balance) > 0).length
  const overdue = summary?.overdue_transactions ?? 0
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile title="Total Cobrado" value={formatMoney(summary?.total_collected, currency)} description="Ingresos recibidos" icon={TrendingUp} tone="gol" />
      <StatTile
        title="Pendiente de Cobro"
        value={formatMoney(summary?.total_pending, currency)}
        description={`${pendingCount} transacciones`}
        icon={Wallet}
        tone="amber"
      />
      <StatTile
        title="Vencido"
        value={formatMoney(summary?.total_overdue, currency)}
        description={`${overdue} transacciones`}
        icon={AlertTriangle}
        tone={overdue > 0 ? 'red' : 'slate'}
        alert={overdue > 0}
      />
      <StatTile
        title="Equipos con Deuda"
        value={String(teamsWithDebt)}
        description={`de ${balances.length} equipos`}
        icon={Users}
        tone={teamsWithDebt > 0 ? 'amber' : 'slate'}
      />
    </dl>
  )
}
