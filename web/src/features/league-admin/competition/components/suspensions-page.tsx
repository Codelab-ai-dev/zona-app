import { Ban, Loader2, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { useTeamsByLeague } from '@/features/league-admin/teams/api'
import { cn } from '@/lib/utils'

import { useClearSuspensions, useSuspensions } from '../api'
import type { Suspension } from '../types'
import { DisciplineRulesCard } from './discipline-rules-card'
import { SuspensionForm } from './suspension-form'
import { SuspensionRow } from './suspension-card'

const newButton = 'h-10 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300'
const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

type Filter = 'all' | Suspension['status']

export function SuspensionsPage({ leagueId }: { leagueId: string }) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Suspension | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const clear = useClearSuspensions(leagueId)
  const suspensions = useSuspensions(leagueId)
  const teams = useTeamsByLeague(leagueId)
  const teamNames = useMemo(() => new Map((teams.data?.data ?? []).map((t) => [t.id, t.name])), [teams.data])

  const all = suspensions.data?.data ?? []
  const count = (status: Suspension['status']) => all.filter((s) => s.status === status).length
  const active = all.filter((s) => s.status === 'active')
  const pendingMatches = active.reduce((sum, s) => sum + Math.max(0, s.matches_to_serve - s.matches_served), 0)
  // Active first, then the most recent.
  const order: Record<Suspension['status'], number> = { active: 0, completed: 1, cancelled: 2 }
  const shown = all
    .filter((s) => filter === 'all' || s.status === filter)
    .sort((a, b) => order[a.status] - order[b.status] || b.created_at.localeCompare(a.created_at))
  const chips: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Todas', count: all.length },
    { id: 'active', label: 'Activas', count: count('active') },
    { id: 'completed', label: 'Completadas', count: count('completed') },
    { id: 'cancelled', label: 'Canceladas', count: count('cancelled') },
  ]

  return (
    <section aria-labelledby="suspensions-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 id="suspensions-title" className="text-xl font-bold text-white sm:text-2xl">
            Gestión de Suspensiones
          </h1>
          <p className="mt-0.5 text-sm text-white/60">Administra las suspensiones de jugadores por tarjetas o decisiones disciplinarias</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {all.length > 0 && (
            <Button
              variant="ghost"
              onClick={() => setClearOpen(true)}
              className="h-10 border border-red-400/30 text-red-300 hover:bg-red-500/15 hover:text-red-200"
            >
              <Trash2 className="mr-2 size-4" aria-hidden="true" />
              Limpiar Suspensiones
            </Button>
          )}
          <Button onClick={() => setShowForm(true)} className={newButton}>
            <Plus className="mr-2 size-4" aria-hidden="true" />
            Nueva Suspensión
          </Button>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-4">
          {all.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className={`${panel} p-4`}>
                <dt className="text-xs uppercase tracking-wide text-white/50">Activas</dt>
                <dd className={cn('mt-1 font-display text-2xl font-bold', active.length > 0 ? 'text-red-200' : 'text-white')}>{active.length}</dd>
              </div>
              <div className={`${panel} p-4`}>
                <dt className="text-xs uppercase tracking-wide text-white/50">Partidos por cumplir</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-white">{pendingMatches}</dd>
              </div>
              <div className={`${panel} p-4`}>
                <dt className="text-xs uppercase tracking-wide text-white/50">Completadas</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-white">{count('completed')}</dd>
              </div>
              <div className={`${panel} p-4`}>
                <dt className="text-xs uppercase tracking-wide text-white/50">Canceladas</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-white">{count('cancelled')}</dd>
              </div>
            </dl>
          )}

          {all.length > 1 && (
            <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <div role="group" aria-label="Filtrar por estado" className="flex w-max gap-1.5">
                {chips.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={filter === c.id}
                    aria-label={`${c.label} (${c.count})`}
                    onClick={() => setFilter(c.id)}
                    className={cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
                      filter === c.id ? 'border-gol-400/50 bg-gol-400/15 font-medium text-white' : 'border-white/15 text-white/70 hover:border-white/30 hover:text-white',
                    )}
                  >
                    {c.label}
                    <span className="rounded-full bg-white/10 px-1.5 text-xs tabular-nums">{c.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {suspensions.isPending ? (
            <div role="status" className={`${panel} flex items-center justify-center py-12`}>
              <Loader2 className="mr-2 size-6 animate-spin text-gol-400" aria-hidden="true" />
              <span className="text-sm text-white/60">Cargando suspensiones...</span>
            </div>
          ) : suspensions.isError ? (
            <ErrorState error={suspensions.error} onRetry={() => void suspensions.refetch()} />
          ) : all.length === 0 ? (
            <div className={`${panel} py-12 text-center`}>
              <Ban className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
              <h3 className="mb-1 text-sm font-medium text-white">No hay suspensiones registradas</h3>
              <p className="mb-4 text-sm text-white/60">No se han registrado suspensiones en esta liga.</p>
              <Button onClick={() => setShowForm(true)} className={newButton}>
                <Plus className="mr-2 size-4" aria-hidden="true" />
                Crear Primera Suspensión
              </Button>
            </div>
          ) : shown.length === 0 ? (
            <div className={`${panel} py-10 text-center`}>
              <p className="text-sm text-white/60">No hay suspensiones con este estado.</p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {shown.map((suspension) => (
                <SuspensionRow
                  key={suspension.id}
                  suspension={suspension}
                  teamName={teamNames.get(suspension.team_id)}
                  onEdit={() => setEditing(suspension)}
                />
              ))}
            </div>
          )}
        </div>

        <DisciplineRulesCard leagueId={leagueId} />
      </div>

      <ConfirmDeleteDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        name="todas las suspensiones de la liga"
        consequences={[
          `Suspensiones activas (${all.filter((s) => s.status === 'active').length})`,
          `Suspensiones completadas (${all.filter((s) => s.status === 'completed').length})`,
          `Suspensiones canceladas (${all.filter((s) => s.status === 'cancelled').length})`,
          `Total a eliminar: ${all.length} suspensiones, con todo el historial`,
        ]}
        hint="Esta acción es permanente: los registros se eliminan de la base de datos."
        pending={clear.isPending}
        onConfirm={() => clear.mutate(undefined, { onSuccess: () => setClearOpen(false) })}
      />
      {showForm && <SuspensionForm leagueId={leagueId} onClose={() => setShowForm(false)} />}
      {editing && <SuspensionForm leagueId={leagueId} suspension={editing} teamName={teamNames.get(editing.team_id)} onClose={() => setEditing(null)} />}
    </section>
  )
}
