import { AlertTriangle, ArrowRight, CheckCircle2, Receipt } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { formatMoney } from '../money'
import type { TeamBalance, Transaction } from '../types'
import { TeamAvatar, TransactionStatusBadge } from './finance-status-badge'
import { financePanel } from './finance-ui'

const linkButton = 'h-8 gap-1 px-2 text-xs text-white/60 hover:bg-white/10 hover:text-white'

interface Props {
  recent: Transaction[]
  balances: TeamBalance[]
  teamNames: Map<string, string>
  overdueCount: number
  totalOverdue?: string
  currency: string
  onTab: (tab: string) => void
}

function PanelHeader({ id, title, description, action, onAction }: { id: string; title: string; description: string; action: string; onAction: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5">
      <div>
        <h3 id={id} className="font-semibold text-white">{title}</h3>
        <p className="text-xs text-white/50">{description}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={onAction} className={linkButton}>
        {action}
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Button>
    </div>
  )
}

function Empty({ icon: Icon, text }: { icon: typeof Receipt; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <Icon className="size-6 text-white/30" aria-hidden="true" />
      <p className="text-sm text-white/60">{text}</p>
    </div>
  )
}

/** "Resumen" tab: overdue alert, latest movements and teams with the highest debt. */
export function FinanceOverview({ recent, balances, teamNames, overdueCount, totalOverdue, currency, onTab }: Props) {
  const topDebt = balances
    .filter((b) => Number(b.pending_balance) > 0)
    .sort((a, b) => Number(b.pending_balance) - Number(a.pending_balance))
    .slice(0, 5)
  const maxDebt = Number(topDebt[0]?.pending_balance ?? 0)

  return (
    <div className="space-y-4">
      {overdueCount > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0 text-red-300" aria-hidden="true" />
          <div className="flex-1">
            <h3 className="font-semibold text-red-100">Hay {overdueCount} transacciones vencidas</h3>
            <p className="text-sm text-red-100/70">Total vencido: {formatMoney(totalOverdue, currency)}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-red-400/40 bg-transparent text-red-100 hover:bg-red-500/20 hover:text-white"
            onClick={() => onTab('transactions')}
          >
            Ver transacciones vencidas
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="fin-recent" className={financePanel}>
          <PanelHeader id="fin-recent" title="Transacciones Recientes" description="Últimos movimientos registrados" action="Ver todas" onAction={() => onTab('transactions')} />
          {recent.length > 0 ? (
            <ul className="divide-y divide-white/5">
              {recent.map((tx) => (
                <li key={tx.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{tx.description}</p>
                    <p className="truncate text-xs text-white/50">
                      {(tx.team_id && teamNames.get(tx.team_id)) || 'Sin equipo'} - {new Date(tx.created_at).toLocaleDateString('es-ES')}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn('text-sm font-semibold tabular-nums', tx.is_income ? 'text-gol-300' : 'text-white')}>
                      {tx.is_income ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </span>
                    <TransactionStatusBadge status={tx.status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={Receipt} text="No hay transacciones registradas" />
          )}
        </section>

        <section aria-labelledby="fin-debt" className={financePanel}>
          <PanelHeader id="fin-debt" title="Equipos con Mayor Deuda" description="Equipos con saldo pendiente" action="Ver todos" onAction={() => onTab('balances')} />
          {topDebt.length > 0 ? (
            <ul className="divide-y divide-white/5">
              {topDebt.map((team) => {
                const share = maxDebt > 0 ? Math.max(4, (Number(team.pending_balance) / maxDebt) * 100) : 0
                return (
                  <li key={team.team_id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <TeamAvatar name={team.team_name} logo={team.team_logo} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate text-sm font-medium text-white">{team.team_name}</p>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-red-300">{formatMoney(team.pending_balance, currency)}</span>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                        <div className="h-full rounded-full bg-red-400/70" style={{ width: `${share}%` }} />
                      </div>
                      {(team.overdue_count > 0 || team.pending_fines_count > 0) && (
                        <p className="mt-1 flex gap-3 text-xs">
                          {team.overdue_count > 0 && <span className="text-red-300">{team.overdue_count} vencido(s)</span>}
                          {team.pending_fines_count > 0 && <span className="text-amber-300">{team.pending_fines_count} multa(s)</span>}
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Empty icon={CheckCircle2} text="Todos los equipos están al corriente" />
          )}
        </section>
      </div>
    </div>
  )
}
