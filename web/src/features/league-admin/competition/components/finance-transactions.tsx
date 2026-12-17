import { Plus, Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ErrorState, LoadingState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useCurrency, useTransactions } from '../api'
import { formatMoney } from '../money'
import { FinanceFilters, noFilters, type TransactionFilterState } from './finance-filters'
import { TransactionStatusBadge } from './finance-status-badge'
import { TransactionActions } from './transaction-actions'
import { financeGhost, financeHead, financePanel, financePrimary } from './finance-ui'
import { transactionTypeLabel } from './transaction-types'

const PAGE_SIZE = 25

function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

export function FinanceTransactions({ leagueId, teamNames, onAdd }: { leagueId: string; teamNames: Map<string, string>; onAdd: () => void }) {
  const [page, setPage] = useState(0)
  const currency = useCurrency(leagueId)
  const [filters, setFilters] = useState<TransactionFilterState>(noFilters)
  const q = useDebounced(filters.search.trim()).slice(0, 100)
  const transactions = useTransactions(leagueId, { limit: PAGE_SIZE, offset: page * PAGE_SIZE }, { status: filters.status, transaction_type: filters.type, q })
  const rows = transactions.data?.data ?? []
  const pendingRows = rows.filter((tx) => tx.status === 'pending').length
  const overdueRows = rows.filter((tx) => tx.status === 'overdue').length
  const filtered = filters.status !== 'all' || filters.type !== 'all' || q !== ''
  const changeFilters = (next: TransactionFilterState) => {
    // Status, type and search are server-side: they change the result set, so go back to the first page.
    if (next.status !== filters.status || next.type !== filters.type || next.search !== filters.search) setPage(0)
    setFilters(next)
  }

  const total = transactions.data?.page.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <section aria-labelledby="fin-tx-title" className={financePanel}>
      <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h3 id="fin-tx-title" className="font-semibold text-white">Transacciones</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-white/50">
            <p>{filtered ? rows.length : (transactions.data?.page.total ?? rows.length)} transacciones encontradas</p>
            {pendingRows > 0 && <TransactionCountPill tone="pending" text={`${pendingRows} pendientes`} />}
            {overdueRows > 0 && <TransactionCountPill tone="overdue" text={`${overdueRows} vencidas`} />}
          </div>
        </div>
        <Button size="sm" onClick={onAdd} className={`hidden h-9 sm:inline-flex ${financePrimary}`}>
          <Plus className="mr-1.5 size-4" aria-hidden="true" />
          Nuevo Cargo
        </Button>
      </div>
      <div className="space-y-4 px-4 py-4 sm:px-5">
        <FinanceFilters value={filters} onChange={changeFilters} />
        {transactions.isPending ? (
          <LoadingState label="Cargando transacciones…" />
        ) : transactions.isError ? (
          <ErrorState error={transactions.error} onRetry={() => void transactions.refetch()} />
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-white/10 py-10 text-center">
            <Receipt className="mb-1 size-6 text-white/30" aria-hidden="true" />
            <p className="font-medium text-white/80">{filtered ? 'Sin resultados' : 'Sin transacciones'}</p>
            <p className="text-sm text-white/50">{filtered ? 'Ninguna transacción coincide con los filtros' : 'No hay transacciones registradas'}</p>
            {filtered && (
              <Button variant="ghost" size="sm" onClick={() => changeFilters(noFilters)} className="mt-2 text-white/80 hover:bg-white/10 hover:text-white">
                Limpiar filtros
              </Button>
            )}
          </div>
        ) : (
          <div>
            <div className="-mx-4 overflow-x-auto sm:-mx-5">
              <Table className="md:min-w-[760px]">
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className={`${financeHead} hidden pl-4 sm:pl-5 lg:table-cell`}>Fecha</TableHead>
                    <TableHead className={`${financeHead} pl-4 sm:pl-5 lg:pl-2`}>Descripción</TableHead>
                    <TableHead className={`${financeHead} hidden md:table-cell`}>Equipo</TableHead>
                    <TableHead className={`${financeHead} hidden xl:table-cell`}>Tipo</TableHead>
                    <TableHead className={`${financeHead} text-right`}>Monto</TableHead>
                    <TableHead className={`${financeHead} hidden text-right md:table-cell`}>Pagado</TableHead>
                    <TableHead className={`${financeHead} hidden sm:table-cell`}>Estado</TableHead>
                    <TableHead className={`${financeHead} pr-4 text-right sm:pr-5`}>
                      <span className="sr-only">Acciones</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((tx) => (
                    <TableRow key={tx.id} className="border-white/5 hover:bg-white/[0.03]">
                      <TableCell className="hidden pl-4 text-xs tabular-nums text-white/60 sm:pl-5 lg:table-cell">{new Date(tx.transaction_date).toLocaleDateString('es-ES')}</TableCell>
                      <TableCell className="pl-4 sm:pl-5 lg:pl-2">
                        <div className="max-w-[46vw] sm:max-w-[260px]">
                          <p className="truncate text-sm font-medium text-white">{tx.description}</p>
                          {tx.player_name && (
                            <p className="text-xs text-white/50">
                              {tx.player_name}
                              {tx.player_number !== undefined && ` #${tx.player_number}`}
                            </p>
                          )}
                          <p className="truncate text-xs text-white/45 md:hidden">
                            {(tx.team_id && teamNames.get(tx.team_id)) || 'Sin equipo'} · {new Date(tx.transaction_date).toLocaleDateString('es-ES')}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-sm text-white/75 md:table-cell">{(tx.team_id && teamNames.get(tx.team_id)) || '-'}</TableCell>
                      <TableCell className="hidden text-xs text-white/55 xl:table-cell">{transactionTypeLabel(tx.transaction_type)}</TableCell>
                      <TableCell className="text-right">
                        <span className={`text-sm font-semibold tabular-nums ${tx.is_income ? 'text-gol-300' : 'text-white'}`}>
                          {tx.is_income ? '+' : '-'}
                          {formatMoney(tx.amount, currency)}
                        </span>
                        <div className="mt-1 flex justify-end sm:hidden">
                          <TransactionStatusBadge status={tx.status} />
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-right text-sm tabular-nums text-white/70 md:table-cell">{Number(tx.amount_paid) > 0 ? formatMoney(tx.amount_paid, currency) : '-'}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <TransactionStatusBadge status={tx.status} />
                      </TableCell>
                      <TableCell className="pr-4 sm:pr-5">
                        <TransactionActions leagueId={leagueId} transaction={tx} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-4">
              <p className="text-xs text-white/50">
                Página {page + 1} de {pages}
              </p>
              <div className="flex gap-2">
                <Button size="sm" className={financeGhost} onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>
                  Anterior
                </Button>
                <Button size="sm" className={financeGhost} onClick={() => setPage(page + 1)} disabled={(page + 1) * PAGE_SIZE >= total}>
                  Siguiente
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function TransactionCountPill({ tone, text }: { tone: 'pending' | 'overdue'; text: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
        tone === 'pending' ? 'border-amber-400/30 bg-amber-400/10 text-amber-200' : 'border-red-500/35 bg-red-500/10 text-red-200'
      }`}
    >
      <span className={`size-1.5 rounded-full ${tone === 'pending' ? 'bg-amber-300' : 'bg-red-400'}`} aria-hidden="true" />
      {text}
    </span>
  )
}
