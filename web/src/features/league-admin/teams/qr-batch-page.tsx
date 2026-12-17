import { useState } from 'react'
import { AlertTriangle, Check, Info, Loader2, QrCode, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState, QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Crest } from '@/features/league-admin/matches/components/match-card'
import { cn } from '@/lib/utils'

import { useQRBatchUpdate, useTeamsByLeague, type QRProgress, type QRRunResult } from './api'
import { LeaguePicker } from './components/league-picker'
import { QRInfo } from './components/qr-info'
import { QRResults } from './components/qr-results'
import { useSelectedLeague } from './use-selected-league'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
const ghost = 'h-8 border border-white/15 bg-white/5 text-xs text-white hover:bg-white/10'

export function QRBatchPage() {
  const { leaguesQuery, leagueId, setLeagueId } = useSelectedLeague()
  // `ids: null` means every team (the original always updated all players).
  const [selection, setSelection] = useState<{ leagueId: string; ids: string[] | null }>({ leagueId: '', ids: null })
  const [progress, setProgress] = useState<QRProgress>({ percent: 0, total: 0 })
  const [result, setResult] = useState<QRRunResult | null>(null)
  const [runError, setRunError] = useState<string | null>(null)

  const teamsQuery = useTeamsByLeague(leagueId)
  const qrMutation = useQRBatchUpdate()
  const processing = qrMutation.isPending

  const teams = teamsQuery.data?.data ?? []
  const picked = selection.leagueId === leagueId ? selection.ids : null
  const selectedIds = picked ?? teams.map((t) => t.id)
  const setIds = (ids: string[] | null) => setSelection({ leagueId, ids })
  const toggle = (id: string) => setIds(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id])

  const run = async () => {
    const chosen = teams.filter((t) => selectedIds.includes(t.id)).map((t) => ({ id: t.id, name: t.name }))
    setProgress({ percent: 0, total: 0 })
    setResult(null)
    setRunError(null)
    try {
      const outcome = await qrMutation.mutateAsync({ leagueId, teams: chosen, onProgress: setProgress })
      setResult(outcome)
      const failed = outcome.failures.length
      if (outcome.updated === 0 && failed === 0) toast.info('No hay jugadores activos para actualizar')
      else if (failed === 0) toast.success(`¡Todos los ${outcome.updated} códigos QR fueron actualizados exitosamente!`)
      else toast.warning(`${outcome.updated} códigos QR actualizados, ${failed} fallaron`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error desconocido'
      setRunError(message)
      toast.error(`Error: ${message}`)
    }
  }

  const allSelected = teams.length > 0 && selectedIds.length === teams.length
  const done = Math.round((progress.percent / 100) * progress.total)

  return (
    <section aria-labelledby="qr-title" className="space-y-6 pb-8">
      <header className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-gol-400/30 bg-gol-400/10" aria-hidden="true">
          <QrCode className="size-5 text-gol-300" />
        </span>
        <div className="min-w-0">
          <h1 id="qr-title" className="text-xl font-bold text-white sm:text-2xl">
            Actualización Masiva de Códigos QR
          </h1>
          <p className="mt-0.5 text-sm text-white/60">
            Regenera los códigos QR de los jugadores activos para que la app móvil los escanee sin problemas.
          </p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <QueryState
            query={leaguesQuery}
            isEmpty={(data) => data.data.length === 0}
            loadingLabel="Cargando ligas…"
            empty={<EmptyState title="No hay ligas" description="No administras ninguna liga" />}
          >
            {(leaguesRes) => {
              const league = leaguesRes.data.find((l) => l.id === leagueId)
              const supportsQR = league?.product_mode === 'full'
              return (
                <div className="space-y-6">
                  <LeaguePicker leagues={leaguesRes.data} value={leagueId} onChange={setLeagueId} />

                  {!supportsQR && (
                    <div className="flex gap-3 rounded-xl border border-sky-400/25 bg-sky-400/10 p-4 text-sm text-sky-200">
                      <Info className="mt-0.5 size-4 shrink-0 text-sky-300" aria-hidden="true" />
                      <p>No hay ligas con modo Completo que soporten códigos QR</p>
                    </div>
                  )}

                  <QueryState
                    query={teamsQuery}
                    isEmpty={(data) => data.data.length === 0}
                    loadingLabel="Cargando equipos…"
                    empty={<EmptyState title="No hay equipos" description="Crea equipos primero en la sección de Equipos" />}
                  >
                    {(teamsRes) => (
                      <div className="space-y-6">
                        <section aria-labelledby="qr-teams" className={cn(panel, 'p-4 sm:p-5')}>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 id="qr-teams" className="font-semibold text-white">Equipos</h2>
                              <p className="text-xs text-white/50">
                                {selectedIds.length} de {teamsRes.data.length} seleccionados
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" className={ghost} onClick={() => setIds(teamsRes.data.map((t) => t.id))}>
                                Seleccionar todos
                              </Button>
                              <Button size="sm" className={ghost} onClick={() => setIds([])}>
                                Deseleccionar todos
                              </Button>
                            </div>
                          </div>
                          <ul className="mt-4 grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                            {teamsRes.data.map((team) => {
                              const checked = selectedIds.includes(team.id)
                              return (
                                <li key={team.id}>
                                  <label
                                    className={cn(
                                      'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-gol-400/60',
                                      checked
                                        ? 'border-gol-400/40 bg-gol-400/[0.07]'
                                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]',
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      className="peer sr-only"
                                      checked={checked}
                                      onChange={() => toggle(team.id)}
                                      aria-label={`Seleccionar ${team.name}`}
                                    />
                                    <span
                                      className={cn(
                                        'grid size-5 shrink-0 place-items-center rounded-md border',
                                        checked ? 'border-gol-400 bg-gol-400 text-slate-950' : 'border-white/30',
                                      )}
                                      aria-hidden="true"
                                    >
                                      {checked && <Check className="size-3.5" strokeWidth={3} />}
                                    </span>
                                    <Crest name={team.name} logo={team.logo} />
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-sm font-medium text-white">{team.name}</span>
                                      <span className="block truncate text-xs text-white/45">{team.slug}</span>
                                    </span>
                                  </label>
                                </li>
                              )
                            })}
                          </ul>
                        </section>

                        <div className={cn(panel, 'space-y-4 p-4 sm:p-5')}>
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-white/60">
                              {selectedIds.length === 0
                                ? 'Selecciona al menos un equipo.'
                                : `Se regenerarán los QR de los jugadores activos de ${selectedIds.length} ${selectedIds.length === 1 ? 'equipo' : 'equipos'}.`}
                            </p>
                            <Button
                              onClick={run}
                              disabled={processing || selectedIds.length === 0 || !supportsQR}
                              className="h-10 bg-gol-400 px-5 font-semibold text-slate-950 hover:bg-gol-300 sm:shrink-0"
                            >
                              {processing ? (
                                <>
                                  <Loader2 className="mr-2 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                  Actualizando QR Codes...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="mr-2 size-4" aria-hidden="true" />
                                  {allSelected ? 'Actualizar Todos los QR Codes' : `Actualizar QR (${selectedIds.length} equipos)`}
                                </>
                              )}
                            </Button>
                          </div>
                          {processing && (
                            <div className="space-y-2">
                              <Progress
                                value={progress.percent}
                                className="h-2 w-full bg-white/10 [&>*]:bg-gol-400"
                                aria-label="Progreso"
                              />
                              <p className="text-xs text-white/60" aria-live="polite">
                                {progress.total > 0
                                  ? `Procesando ${Math.round(progress.percent)}% (${done}/${progress.total} jugadores)`
                                  : `Leyendo plantillas… ${Math.round(progress.percent)}%`}
                              </p>
                            </div>
                          )}
                          {runError && (
                            <p role="alert" className="flex items-center gap-2 text-sm text-red-300">
                              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                              {runError}
                            </p>
                          )}
                        </div>

                        {result && !processing && <QRResults result={result} />}
                      </div>
                    )}
                  </QueryState>
                </div>
              )
            }}
          </QueryState>
        </div>

        <aside className="space-y-4">
          <div className="flex gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-amber-200">Importante</h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                Esta función regenerará los códigos QR de todos los jugadores activos de los equipos seleccionados. Los nuevos QR incluirán toda la información necesaria: ID del jugador, nombre, equipo, número de camiseta y liga. Esto corrige el problema de QR codes que no escaneaban correctamente en la app móvil.
              </p>
            </div>
          </div>
          <QRInfo />
        </aside>
      </div>
    </section>
  )
}
