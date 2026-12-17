import { useMemo, useState } from 'react'

import { AlertTriangle, Calendar as CalendarIcon, Trophy, X } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { QueryState, LoadingState } from '@/components/states'
import { toast } from 'sonner'

import { useLeagueTournaments } from '@/features/leagues/api'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'

import { useTournamentMatches, useDeleteMatch } from './api'
import { CalendarActions } from './components/calendar-actions'
import { useRoundActions } from './use-round-actions'
import { CalendarFilters } from './components/calendar-filters'
import { RoundSection } from './components/round-section'
import { isOverdue } from './components/calendar-dates'
import { MatchScheduleDialog } from './components/match-schedule-dialog'
import { MatchResultDialog } from './components/match-result-dialog'
import { MatchQRGenerator } from './components/match-qr-generator'
import { AttendanceDialog } from './components/attendance-dialog'
import { RefereeReportDialog } from './components/referee-report-dialog'
import { MatchPosterGenerator } from './components/match-poster-generator'
import { MatchStatusDialog } from './components/match-status-dialog'
import { ReopenMatchDialog } from './components/reopen-match-dialog'
import type { MatchWithRelations } from './types'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

interface CalendarPageProps {
  leagueId: string
  /** Slug of the league, embedded in the match QR payload. */
  leagueSlug?: string
}

/** Calendar view for match scheduling, results entry, and publishing. */
export function CalendarPage({ leagueId, leagueSlug = '' }: CalendarPageProps) {
  const tournaments = useLeagueTournaments(leagueId)
  const [pickedTournamentId, setPickedTournamentId] = useState<string>('')
  // Until the admin picks one, default to the active tournament (or the first).
  const tournamentList = tournaments.data?.data
  const defaultTournamentId = tournamentList ? (tournamentList.find((t) => t.is_active) ?? tournamentList[0])?.id ?? '' : ''
  const selectedTournamentId = pickedTournamentId || defaultTournamentId

  const tournamentName = tournamentList?.find((t) => t.id === selectedTournamentId)?.name ?? ''

  const matches = useTournamentMatches(selectedTournamentId || undefined)
  const deleteMatch = useDeleteMatch()
  const rounds = useRoundActions(leagueId, selectedTournamentId)

  const [selectedRound, setSelectedRound] = useState<number | 'all'>('all')
  const [selectedTeam, setSelectedTeam] = useState<string | 'all'>('all')
  const [editingMatch, setEditingMatch] = useState<MatchWithRelations | null>(null)
  const [resultMatch, setResultMatch] = useState<MatchWithRelations | null>(null)
  const [qrMatch, setQrMatch] = useState<MatchWithRelations | null>(null)
  const [attendanceMatch, setAttendanceMatch] = useState<MatchWithRelations | null>(null)
  const [reportMatch, setReportMatch] = useState<MatchWithRelations | null>(null)
  const [posterRound, setPosterRound] = useState<number | null>(null)
  const [deletingMatchId, setDeletingMatchId] = useState<string | null>(null)
  const [statusMatch, setStatusMatch] = useState<MatchWithRelations | null>(null)
  const [reopenMatch, setReopenMatch] = useState<MatchWithRelations | null>(null)

  // Filter rounds and teams
  const availableRounds = useMemo(() => {
    const data = matches.data?.data
    if (!data) return []
    return Array.from(new Set(data.map((m) => m.round).filter((r): r is number => r !== undefined)))
      .sort((a, b) => a - b)
  }, [matches.data])

  const availableTeams = useMemo(() => {
    const data = matches.data?.data
    if (!data) return []
    const map = new Map<string, { id: string; name: string }>()
    data.forEach((m) => {
      map.set(m.home_team_id, { id: m.home_team_id, name: m.home_team_name })
      map.set(m.away_team_id, { id: m.away_team_id, name: m.away_team_name })
    })
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [matches.data])

  // Filter matches
  const filteredMatches = useMemo(() => {
    let filtered = matches.data?.data ?? []
    if (selectedRound !== 'all') filtered = filtered.filter((m) => m.round === selectedRound)
    if (selectedTeam !== 'all') {
      filtered = filtered.filter((m) => m.home_team_id === selectedTeam || m.away_team_id === selectedTeam)
    }
    return [...filtered].sort((a, b) => new Date(a.match_date).getTime() - new Date(b.match_date).getTime())
  }, [matches.data?.data, selectedRound, selectedTeam])

  // Group matches by round
  const matchesByRound = useMemo(() => {
    const grouped = new Map<number, MatchWithRelations[]>()
    filteredMatches.forEach((m) => {
      const round = m.round ?? -1
      if (!grouped.has(round)) grouped.set(round, [])
      grouped.get(round)!.push(m)
    })
    return Array.from(grouped.entries())
      .sort(([a], [b]) => ((a === -1 ? Infinity : a) - (b === -1 ? Infinity : b)))
  }, [filteredMatches])

  const handleDeleteMatch = async () => {
    if (!deletingMatchId) return
    try {
      await deleteMatch.mutateAsync(deletingMatchId)
      toast.success('Partido eliminado exitosamente')
      setDeletingMatchId(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al eliminar el partido')
    }
  }

  // Mutations invalidate the matches queries, so the list refreshes on its own.
  const handleMatchSaved = () => setEditingMatch(null)
  const handleResultSaved = () => setResultMatch(null)

  if (tournaments.isPending) {
    return <LoadingState label="Cargando torneos…" />
  }

  const all = matches.data?.data ?? []
  const playable = all.filter((m) => m.status !== 'cancelled')
  const played = playable.filter((m) => m.status === 'finished').length
  const overdue = all.filter((m) => isOverdue(m)).length
  const drafts = all.filter((m) => !m.is_published).length
  const filtered = selectedRound !== 'all' || selectedTeam !== 'all'
  const clearFilters = () => {
    setSelectedRound('all')
    setSelectedTeam('all')
  }

  return (
    <section aria-labelledby="calendar-title" className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 id="calendar-title" className="text-xl font-bold text-white sm:text-2xl">
            Calendario y Resultados
          </h1>
          <p className="mt-0.5 text-sm text-white/60">Gestiona la programación, resultados y publicación de jornadas.</p>
        </div>
        <QueryState
          query={tournaments}
          isEmpty={(res) => res.data.length === 0}
          empty={<p className="text-sm text-white/60">No hay torneos disponibles</p>}
        >
          {(res) => (
            <div className="w-full md:w-72">
              <Select value={selectedTournamentId} onValueChange={(id) => { setPickedTournamentId(id); setSelectedRound('all') }}>
                <SelectTrigger aria-label="Torneo" className="h-10 w-full border-white/15 bg-white/5 text-white">
                  <SelectValue placeholder="Selecciona un torneo" />
                </SelectTrigger>
                <SelectContent className="border-white/10 bg-slate-900">
                  {res.data.map((t) => (
                    <SelectItem key={t.id} value={t.id} className="text-white">
                      <span className="flex items-center gap-2">
                        <Trophy className={`h-4 w-4 ${t.is_active ? 'text-gol-400' : 'text-white/40'}`} aria-hidden="true" />
                        {t.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </QueryState>
      </header>

      {all.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className={`${panel} col-span-2 p-4 lg:col-span-1`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Jugados</dt>
            <dd className="mt-1">
              <span className="font-display text-2xl font-bold text-white">{played}</span>
              <span className="text-sm text-white/60"> de {playable.length} partidos</span>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                <div className="h-full rounded-full bg-gol-400" style={{ width: `${playable.length ? Math.round((played / playable.length) * 100) : 0}%` }} />
              </div>
            </dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Jornadas</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-white">{availableRounds.length}</dd>
          </div>
          <div className={`${panel} p-4`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Sin publicar</dt>
            <dd className={`mt-1 font-display text-2xl font-bold ${drafts > 0 ? 'text-amber-200' : 'text-white'}`}>{drafts}</dd>
          </div>
          <div className={`${panel} col-span-2 p-4 lg:col-span-1`}>
            <dt className="text-xs uppercase tracking-wide text-white/50">Falta resultado</dt>
            <dd className="mt-1 flex items-center gap-2">
              <span className={`font-display text-2xl font-bold ${overdue > 0 ? 'text-amber-200' : 'text-white'}`}>{overdue}</span>
              {overdue > 0 && <AlertTriangle className="size-4 text-amber-300" aria-hidden="true" />}
              <span className="text-xs text-white/50">{overdue > 0 ? 'con fecha pasada' : 'al día'}</span>
            </dd>
          </div>
        </dl>
      )}

      {selectedTournamentId && (
        <div className={`${panel} flex flex-col gap-3 p-3 xl:flex-row xl:items-center xl:justify-between`}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <CalendarFilters
              round={selectedRound}
              team={selectedTeam}
              rounds={availableRounds}
              teams={availableTeams}
              onRound={setSelectedRound}
              onTeam={setSelectedTeam}
            />
            {filtered && (
              <Button size="sm" variant="ghost" onClick={clearFilters} className="h-10 text-white/70 hover:bg-white/10 hover:text-white">
                <X className="mr-1 size-4" aria-hidden="true" />
                Limpiar filtros
              </Button>
            )}
          </div>
          <CalendarActions
            leagueId={leagueId}
            tournamentId={selectedTournamentId}
            tournamentName={tournamentName}
            matches={all}
          />
        </div>
      )}

      {/* Matches by round */}
      <QueryState
        query={matches}
        isEmpty={(res) => res.data.length === 0}
        empty={
          <div className={`${panel} p-8 text-center`}>
            <CalendarIcon className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
            <h3 className="mb-1 text-sm font-medium text-white">No hay partidos programados</h3>
            <p className="text-sm text-white/60">No hay partidos para este torneo. Genera las jornadas en la sección Jornadas.</p>
            <Button asChild size="sm" className="mt-4 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
              <Link to="/liga-admin/fixtures">Ir a Jornadas</Link>
            </Button>
          </div>
        }
      >
        {() => (
          <div className="space-y-4">
            {matchesByRound.length === 0 ? (
              <div className={`${panel} p-8 text-center`}>
                <CalendarIcon className="mx-auto mb-3 size-10 text-white/30" aria-hidden="true" />
                <h3 className="mb-1 text-sm font-medium text-white">No hay partidos con estos filtros</h3>
                <p className="mb-4 text-sm text-white/60">No hay partidos que coincidan con los filtros.</p>
                <Button size="sm" variant="ghost" onClick={clearFilters} className="border border-white/15 text-white/80 hover:bg-white/10 hover:text-white">
                  Limpiar filtros
                </Button>
              </div>
            ) : (
              matchesByRound.map(([round, roundMatches]) => {
                const roundNum = round as number
                return (
                  <RoundSection
                    key={round}
                    round={roundNum}
                    matches={roundMatches}
                    publishing={rounds.publishing}
                    onPoster={() => setPosterRound(roundNum)}
                    onPublish={(publish) => void rounds.togglePublish(roundNum, publish)}
                    onDeleteRound={() => rounds.setDeletingRound(roundNum)}
                    onEdit={setEditingMatch}
                    onResult={setResultMatch}
                    onDelete={(m) => setDeletingMatchId(m.id)}
                    onQr={setQrMatch}
                    onAttendance={setAttendanceMatch}
                    onReport={setReportMatch}
                    onStatus={setStatusMatch}
                    onReopen={setReopenMatch}
                  />
                )
              })
            )}
          </div>
        )}
      </QueryState>

      {/* Dialogs */}
      {editingMatch && <MatchScheduleDialog match={editingMatch} leagueId={leagueId} open onOpenChange={() => setEditingMatch(null)} onSaved={handleMatchSaved} />}
      {resultMatch && <MatchResultDialog match={resultMatch} leagueId={leagueId} open onOpenChange={() => setResultMatch(null)} onSaved={handleResultSaved} />}

      {qrMatch && (
        <MatchQRGenerator match={qrMatch} tournamentName={tournamentName} leagueSlug={leagueSlug} open onOpenChange={() => setQrMatch(null)} />
      )}
      {reopenMatch && <ReopenMatchDialog match={reopenMatch} onClose={() => setReopenMatch(null)} />}
      {statusMatch && <MatchStatusDialog match={statusMatch} onClose={() => setStatusMatch(null)} />}
      {reportMatch && <RefereeReportDialog match={reportMatch} open onOpenChange={() => setReportMatch(null)} />}
      {attendanceMatch && <AttendanceDialog match={attendanceMatch} onClose={() => setAttendanceMatch(null)} />}
      {posterRound !== null && (
        <MatchPosterGenerator
          open
          onOpenChange={() => setPosterRound(null)}
          matches={(matches.data?.data ?? []).filter((m) => m.round === posterRound)}
          tournamentName={tournamentName}
          initialRound={posterRound}
        />
      )}

      {rounds.deletingRound !== null && (
        <ConfirmDeleteDialog
          open
          onOpenChange={(open) => !open && rounds.setDeletingRound(null)}
          name={`Jornada ${rounds.deletingRound}`}
          consequences={[
            'Todos los partidos de la jornada, incluidos los ya finalizados',
            'Sus resultados, goles y tarjetas',
            'La tabla de posiciones se recalcula sin esos partidos',
          ]}
          hint="Los demás partidos del torneo no se tocan."
          pending={rounds.deletePending}
          onConfirm={() => void rounds.confirmDeleteRound()}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog open={deletingMatchId !== null} onOpenChange={(open) => !open && setDeletingMatchId(null)}>
        <AlertDialogContent className="border-white/10 bg-slate-900 text-white">
          <AlertDialogTitle>Eliminar partido</AlertDialogTitle>
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 flex-shrink-0 text-red-400" aria-hidden="true" />
            <div className="space-y-2">
              <AlertDialogDescription className="text-gray-400">Esto elimina el partido de forma permanente. Esta acción no se puede deshacer.</AlertDialogDescription>
              <p className="text-sm font-semibold text-white">¿Continuar?</p>
            </div>
          </div>
          <div className="flex gap-3">
            <AlertDialogCancel className="border-white/10 bg-slate-800/50 text-gray-400 hover:bg-slate-700/50 hover:text-white">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteMatch}
              disabled={deleteMatch.isPending}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleteMatch.isPending ? 'Eliminando…' : 'Eliminar'}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
