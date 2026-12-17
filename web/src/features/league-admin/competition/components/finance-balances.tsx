import { Eye, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { ErrorState, LoadingState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useCurrency, useTeamBalances } from '../api'
import { absAmount, formatMoney, sumAmounts } from '../money'
import type { TeamBalance } from '../types'
import { TeamAvatar, TeamStatusBadge } from './finance-status-badge'
import { financeField, financeHead, financePanel } from './finance-ui'
import { TeamBalanceDialog } from './team-balance-dialog'


/** "Balance por Equipo": charges, payments and pending balance of every team, highest debt first. */
export function FinanceBalances({ leagueId }: { leagueId: string }) {
  const balances = useTeamBalances(leagueId, { limit: 100, offset: 0 })
  const currency = useCurrency(leagueId)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<TeamBalance | null>(null)

  const all = useMemo(() => [...(balances.data?.data ?? [])].sort((a, b) => Number(b.pending_balance) - Number(a.pending_balance)), [balances.data])
  const rows = all.filter((b) => b.team_name.toLowerCase().includes(search.trim().toLowerCase()))
  const withDebt = all.filter((b) => Number(b.pending_balance) > 0).length

  return (
    <>
      <section aria-labelledby="fin-balance-title" className={financePanel}>
        <div className="flex flex-col gap-4 border-b border-white/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h3 id="fin-balance-title" className="font-semibold text-white">Balance por Equipo</h3>
            <p className="mt-0.5 text-xs text-white/50">
              {all.length} equipos - <span className="text-gol-300">{all.length - withDebt} al corriente</span>
              {withDebt > 0 && <span className="text-red-300"> - {withDebt} con deuda</span>}
            </p>
          </div>
          <div className="rounded-xl border border-red-500/25 bg-red-500/[0.07] px-3 py-2 sm:text-right">
            <p className="text-[11px] uppercase tracking-wide text-white/50">Total Pendiente</p>
            <p className="font-display text-lg font-bold tabular-nums text-red-300">{formatMoney(sumAmounts(all.map((b) => b.pending_balance)), currency)}</p>
          </div>
        </div>
        <div className="space-y-4 px-4 py-4 sm:px-5">
          <div className="relative max-w-sm">
            <Label htmlFor="balance-search" className="sr-only">
              Buscar equipo
            </Label>
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
            <Input
              id="balance-search"
              type="search"
              placeholder="Buscar equipo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`pl-10 ${financeField}`}
            />
          </div>
          {balances.isPending ? (
            <LoadingState label="Cargando equipos…" />
          ) : balances.isError ? (
            <ErrorState error={balances.error} onRetry={() => void balances.refetch()} />
          ) : (
            <div className="-mx-4 overflow-x-auto sm:-mx-5">
              <Table className="md:min-w-[640px]">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className={`${financeHead} pl-4 sm:pl-5`}>Equipo</TableHead>
                    <TableHead className={`${financeHead} hidden text-right md:table-cell`}>Total Cargos</TableHead>
                    <TableHead className={`${financeHead} hidden text-right md:table-cell`}>Total Pagado</TableHead>
                    <TableHead className={`${financeHead} text-right`}>
                      <span className="sm:hidden">Saldo</span>
                      <span className="hidden sm:inline">Saldo Pendiente</span>
                    </TableHead>
                    <TableHead className={`${financeHead} hidden sm:table-cell`}>Estado</TableHead>
                    <TableHead className={`${financeHead} pr-4 text-right sm:pr-5`}>
                      <span className="sr-only">Acciones</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length > 0 ? (
                    rows.map((team) => {
                      const pending = Number(team.pending_balance)
                      return (
                        <TableRow key={team.team_id} className="border-white/5 hover:bg-white/[0.03]">
                          <TableCell className="pl-4 sm:pl-5">
                            <div className="flex items-center gap-3">
                              <TeamAvatar name={team.team_name} logo={team.team_logo} />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-white">{team.team_name}</p>
                                {team.pending_fines_count > 0 && <p className="text-xs text-amber-300">{team.pending_fines_count} multa(s) pendiente(s)</p>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="hidden text-right text-sm tabular-nums text-white/70 md:table-cell">{formatMoney(team.total_charges, currency)}</TableCell>
                          <TableCell className={`hidden text-right text-sm tabular-nums md:table-cell ${Number(team.total_paid) > 0 ? 'text-gol-300' : 'text-white/50'}`}>{formatMoney(team.total_paid, currency)}</TableCell>
                          <TableCell className="text-right">
                            <span className={`text-sm font-semibold tabular-nums ${pending > 0 ? 'text-red-300' : pending < 0 ? 'text-gol-300' : 'text-white/50'}`}>
                              {pending > 0 ? '-' : ''}
                              {formatMoney(absAmount(team.pending_balance), currency)}
                            </span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <TeamStatusBadge pendingBalance={team.pending_balance} overdueCount={team.overdue_count} />
                          </TableCell>
                          <TableCell className="pr-4 text-right sm:pr-5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelected(team)}
                              aria-label={`Ver estado de cuenta de ${team.team_name}`}
                              className="h-8 text-white/70 hover:bg-white/10 hover:text-white"
                            >
                              <Eye className="size-4 sm:mr-1.5" aria-hidden="true" />
                              <span className="hidden sm:inline">Ver</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  ) : (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="py-8 text-center text-sm text-white/60">
                        No se encontraron equipos
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </section>
      {selected && <TeamBalanceDialog leagueId={leagueId} team={selected} onClose={() => setSelected(null)} />}
    </>
  )
}
