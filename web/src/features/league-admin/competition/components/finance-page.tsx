import { Info, Plus, Settings } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTeamsByLeague } from '@/features/league-admin/teams/api'
import { useMyLeagues } from '@/features/leagues/api'
import { ApiError } from '@/lib/api/client'

import { useCurrency, useFinanceConfig, useLeagueSummary, useTeamBalances, useTransactionCount, useTransactions } from '../api'
import { FinanceBalances } from './finance-balances'
import { FinanceConfigDialog } from './finance-config-dialog'
import { FinanceDisabled } from './finance-disabled'
import { FinanceOverview } from './finance-overview'
import { FinanceSkeleton } from './finance-skeleton'
import { FinanceStats } from './finance-stats'
import { FinanceTransactions } from './finance-transactions'
import { financeGhost, financePrimary } from './finance-ui'
import { NewTransactionDialog } from './new-transaction-dialog'

const tabClass =
  'rounded-lg px-4 text-sm text-white/60 hover:text-white data-[state=active]:bg-gol-400 data-[state=active]:font-semibold data-[state=active]:text-slate-950 data-[state=active]:shadow-none'

/** Finance dashboard; a league without the "finance" feature sees the "Módulo no activado" notice instead. */
export function FinancePage({ leagueId }: { leagueId: string }) {
  const leagues = useMyLeagues()
  const features = leagues.data?.data.find((l) => l.id === leagueId)?.features
  if (features && features.finance === false) return <FinanceDisabled />
  return <FinanceDashboard leagueId={leagueId} />
}

function FinanceDashboard({ leagueId }: { leagueId: string }) {
  const [tab, setTab] = useState('overview')
  const [creating, setCreating] = useState(false)
  const [configuring, setConfiguring] = useState(false)

  const summary = useLeagueSummary(leagueId)
  const balances = useTeamBalances(leagueId, { limit: 100, offset: 0 })
  const config = useFinanceConfig(leagueId)
  const recent = useTransactions(leagueId, { limit: 5, offset: 0 })
  const currency = useCurrency(leagueId)
  const pendingCount = useTransactionCount(leagueId, 'pending')
  const teams = useTeamsByLeague(leagueId)
  const teamNames = useMemo(() => new Map((teams.data?.data ?? []).map((t) => [t.id, t.name])), [teams.data])

  // A league without finance data yet answers 404 on summary/config: that is "not configured", not a failure.
  const notConfigured = summary.error instanceof ApiError && summary.error.status === 404
  const summaryFailed = summary.isError && !notConfigured

  if (summary.isPending || balances.isPending || recent.isPending) return <FinanceSkeleton />

  return (
    <section aria-labelledby="finance-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="finance-title" className="text-xl font-bold text-white sm:text-2xl">
            Gestión Financiera
          </h1>
          <p className="mt-0.5 text-sm text-white/60">Control de cuotas, multas y pagos de la liga</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setConfiguring(true)} className={`h-9 flex-1 sm:flex-none ${financeGhost}`}>
            <Settings className="mr-1.5 size-4" aria-hidden="true" />
            Configurar
          </Button>
          <Button size="sm" onClick={() => setCreating(true)} className={`h-9 flex-1 sm:flex-none ${financePrimary}`}>
            <Plus className="mr-1.5 size-4" aria-hidden="true" />
            Nuevo Cargo
          </Button>
        </div>
      </header>

      {notConfigured && (
        <p role="status" className="flex gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100/90">
          <Info className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            Esta liga aún no tiene movimientos ni configuración financiera. Usa <strong>Configurar</strong> para definir cuotas y multas, o crea el primer cargo.
          </span>
        </p>
      )}
      {summaryFailed && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {summary.error instanceof ApiError ? summary.error.message : 'No se pudo cargar el resumen financiero'}
        </p>
      )}

      <FinanceStats summary={summary.data} balances={balances.data?.data ?? []} currency={currency} pendingCount={pendingCount.data ?? 0} />

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] p-1 sm:w-fit sm:self-start">
          <TabsTrigger value="overview" className={tabClass}>Resumen</TabsTrigger>
          <TabsTrigger value="transactions" className={tabClass}>Transacciones</TabsTrigger>
          <TabsTrigger value="balances" className={tabClass}>Equipos</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <FinanceOverview
            recent={recent.data?.data ?? []}
            balances={balances.data?.data ?? []}
            teamNames={teamNames}
            overdueCount={summary.data?.overdue_transactions ?? 0}
            totalOverdue={summary.data?.total_overdue}
            currency={currency}
            onTab={setTab}
          />
        </TabsContent>
        <TabsContent value="transactions">
          <FinanceTransactions leagueId={leagueId} teamNames={teamNames} onAdd={() => setCreating(true)} />
        </TabsContent>
        <TabsContent value="balances">
          <FinanceBalances leagueId={leagueId} />
        </TabsContent>
      </Tabs>

      {creating && <NewTransactionDialog leagueId={leagueId} onClose={() => setCreating(false)} />}
      {configuring && <FinanceConfigDialog leagueId={leagueId} config={config.data} onClose={() => setConfiguring(false)} />}
    </section>
  )
}
