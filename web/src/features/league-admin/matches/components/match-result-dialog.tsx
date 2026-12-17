import { useState } from 'react'

import { AlertCircle, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api/client'

import {
  useMatchById,
  useMatchRefereeReport,
  usePostMatchFinalizedNotification,
  usePostMatchResult,
  useTeamPlayers,
  useTriggerEmbedding,
} from '../api'
import type { MatchWithRelations } from '../types'
import { Crest } from './match-card'
import { ResultEventsTabs } from './result-events-tabs'
import { buildResultRequest, canHavePenalties, EMPTY_FORM, formFromMatch, goalsExceedingScore, hasUnpickedPlayer, type ResultFormState } from './result-form'

interface MatchResultDialogProps {
  match: MatchWithRelations
  leagueId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (matchId: string) => void
}

/**
 * Dialog to enter or edit a match result (score, goals with assist, cards,
 * observations). A finished match is prefilled from its stored result.
 */
export function MatchResultDialog(props: MatchResultDialogProps) {
  const { match, open, onOpenChange } = props
  const isEdit = match.status === 'finished'
  const detail = useMatchById(isEdit ? match.id : undefined)
  const report = useMatchRefereeReport(isEdit ? match.id : undefined)

  if (!isEdit) return <ResultDialogBody {...props} initial={EMPTY_FORM} isEdit={false} />
  if (detail.isPending || report.isPending || detail.isError) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="border-white/10 bg-slate-900 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Marcador</DialogTitle>
            <DialogDescription>
              {match.home_team_name} vs {match.away_team_name}
            </DialogDescription>
          </DialogHeader>
          {detail.isError ? (
            <div role="alert" className="space-y-3 text-sm text-destructive">
              <p>No se pudo cargar el resultado actual: {detail.error.message}. Para no perder goles ni tarjetas, no se puede editar.</p>
              <Button variant="outline" onClick={() => void detail.refetch()}>Reintentar</Button>
            </div>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">Cargando resultado actual…</p>
          )}
        </DialogContent>
      </Dialog>
    )
  }
  const initial = formFromMatch({ ...match, ...detail.data }, report.data?.general_observations ?? '')
  return <ResultDialogBody {...props} initial={initial} isEdit />
}

function ResultDialogBody({
  match,
  leagueId,
  open,
  onOpenChange,
  onSaved,
  initial,
  isEdit,
}: MatchResultDialogProps & { initial: ResultFormState; isEdit: boolean }) {
  const postResult = usePostMatchResult()
  const triggerEmbedding = useTriggerEmbedding()
  const notifyFinalized = usePostMatchFinalizedNotification()

  const homePlayers = useTeamPlayers(match.home_team_id)
  const awayPlayers = useTeamPlayers(match.away_team_id)
  const rosters = { home: homePlayers.data?.data ?? [], away: awayPlayers.data?.data ?? [] }
  const teamNames = { home: match.home_team_name, away: match.away_team_name }

  const [form, setForm] = useState<ResultFormState>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handlePostResult = async () => {
    setErrors({})
    if (hasUnpickedPlayer(form)) {
      setErrors({ player_id: 'Selecciona el jugador de cada gol y tarjeta.' })
      return
    }
    const exceeding = goalsExceedingScore(form)
    if (exceeding.length > 0) {
      const msgs = exceeding.map((side) => {
        const goals = form.goals.filter((g) => (g.goal_type === 'own_goal' ? g.side !== side : g.side === side)).length
        const score = side === 'home' ? form.homeScore : form.awayScore
        return `Los goles registrados del ${side === 'home' ? 'local' : 'visitante'} (${goals}) exceden el marcador (${score})`
      })
      setErrors({ goals: msgs.join('. ') })
      toast.error(msgs[0] ?? '')
      return
    }
    try {
      await postResult.mutateAsync({ matchId: match.id, data: buildResultRequest(match, form) })
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fields).length > 0) setErrors(err.fields)
        toast.error(err.message)
      } else {
        toast.error('Error al registrar resultado')
      }
      return
    }

    toast.success(isEdit ? 'Marcador actualizado exitosamente' : 'Resultado registrado exitosamente')
    // The result is saved; follow-ups failing must not undo or hide that.
    const followUps = await Promise.allSettled([
      triggerEmbedding.mutateAsync({
        trigger_type: 'match_result_update',
        league_id: leagueId,
        tournament_id: match.tournament_id,
        match_id: match.id,
      }),
      // The original also re-sent the result notification after editing a score.
      notifyFinalized.mutateAsync(match.id),
      // Standings changed (the API recalculates them): refresh their knowledge too.
      isEdit
        ? triggerEmbedding.mutateAsync({ trigger_type: 'standings_update', league_id: leagueId, tournament_id: match.tournament_id })
        : Promise.resolve(),
    ])
    if (followUps.some((r) => r.status === 'rejected')) {
      toast.warning('El resultado se guardó, pero no se pudo actualizar el conocimiento o enviar la notificación del partido.')
    }
    onSaved(match.id)
  }

  const pending = postResult.isPending || triggerEmbedding.isPending || notifyFinalized.isPending

  const scoreInput =
    'h-16 w-20 rounded-xl border-white/15 bg-white/5 py-0 text-center font-display text-3xl font-bold md:h-16 md:py-0 md:text-3xl text-white [appearance:textfield] focus-visible:ring-gol-400 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
  const step = (key: 'homeScore' | 'awayScore', delta: number) =>
    setForm((f) => ({ ...f, [key]: Math.max(0, (Number(f[key]) || 0) + delta) }))
  const tabTrigger =
    'rounded-lg text-xs text-white/70 data-[state=active]:bg-gol-400 data-[state=active]:font-semibold data-[state=active]:text-slate-950 sm:text-sm'
  const goalsCount = form.goals.length
  const cardsCount = form.cards.length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-white/10 bg-slate-900 text-white sm:max-w-3xl [&>*]:min-w-0">
        <DialogHeader className="text-left">
          <DialogTitle className="text-white">{isEdit ? 'Editar Marcador' : 'Ingresar resultado'}</DialogTitle>
          <DialogDescription className="text-white/60">
            {teamNames.home} vs {teamNames.away}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="score" className="w-full gap-4">
          <TabsList className="grid h-auto w-full grid-cols-4 rounded-xl border border-white/10 bg-white/5 p-1">
            <TabsTrigger value="score" className={tabTrigger}>Marcador</TabsTrigger>
            <TabsTrigger value="goals" className={tabTrigger}>
              Goles
              {goalsCount > 0 && <span aria-hidden="true" className="ml-1 rounded-full bg-black/20 px-1.5 text-[10px]">{goalsCount}</span>}
            </TabsTrigger>
            <TabsTrigger value="cards" className={tabTrigger}>
              Tarjetas
              {cardsCount > 0 && <span aria-hidden="true" className="ml-1 rounded-full bg-black/20 px-1.5 text-[10px]">{cardsCount}</span>}
            </TabsTrigger>
            <TabsTrigger value="observations" className={tabTrigger}>
              <span className="sr-only sm:not-sr-only">Observaciones</span>
              <span className="sm:hidden" aria-hidden="true">Notas</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="score" className="space-y-4">
            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] py-4 sm:py-6">
              {(['home', 'away'] as const).map((side) => {
                const key = side === 'home' ? 'homeScore' : 'awayScore'
                const id = side === 'home' ? 'home-score' : 'away-score'
                const team = (
                  <div key={side} className="flex min-w-0 flex-col items-center gap-2 px-3 text-center sm:px-6">
                    <Crest name={teamNames[side]} logo={side === 'home' ? match.home_team_logo : match.away_team_logo} />
                    <p className="line-clamp-2 break-words text-sm font-semibold text-white">{teamNames[side]}</p>
                    <p className="text-[11px] uppercase tracking-wide text-white/40">{side === 'home' ? 'Local' : 'Visitante'}</p>
                    <Label htmlFor={id} className="sr-only">Goles {teamNames[side]}</Label>
                    <div className="grid grid-cols-2 place-items-center gap-2 sm:flex sm:items-center sm:gap-1.5">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => step(key, -1)}
                        disabled={pending || Number(form[key]) <= 0}
                        aria-label={`Quitar gol a ${teamNames[side]}`}
                        className="size-9 rounded-full border border-white/15 text-white/80 hover:bg-white/10 hover:text-white"
                      >
                        <Minus className="size-4" aria-hidden="true" />
                      </Button>
                      <Input
                        id={id}
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={form[key]}
                        onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                        disabled={pending}
                        aria-invalid={!!errors[side === 'home' ? 'home_score' : 'away_score']}
                        className={`${scoreInput} order-first col-span-2 sm:order-none`}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => step(key, 1)}
                        disabled={pending}
                        aria-label={`Sumar gol a ${teamNames[side]}`}
                        className="size-9 rounded-full border border-white/15 text-white/80 hover:bg-white/10 hover:text-white"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )
                return team
              })}
            </div>
            {canHavePenalties(match) && (
              <fieldset className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <legend className="px-1 text-sm font-semibold text-white">Penales</legend>
                <p className="text-xs text-white/60">
                  Solo si la eliminatoria quedó empatada{match.leg === 'second' ? ' en el global' : ''}. Déjalos vacíos si no hubo.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="home-penalties" className="text-white/80">Penales {teamNames.home}</Label>
                    <Input
                      id="home-penalties"
                      type="number"
                      min="0"
                      value={form.homePenalties}
                      onChange={(e) => setForm({ ...form, homePenalties: e.target.value })}
                      disabled={pending}
                      aria-invalid={!!errors.home_penalties}
                      className="border-white/15 bg-white/5 text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="away-penalties" className="text-white/80">Penales {teamNames.away}</Label>
                    <Input
                      id="away-penalties"
                      type="number"
                      min="0"
                      value={form.awayPenalties}
                      onChange={(e) => setForm({ ...form, awayPenalties: e.target.value })}
                      disabled={pending}
                      aria-invalid={!!errors.home_penalties}
                      className="border-white/15 bg-white/5 text-white"
                    />
                  </div>
                </div>
              </fieldset>
            )}
          </TabsContent>

          <ResultEventsTabs form={form} setForm={setForm} teamNames={teamNames} rosters={rosters} rostersLoading={homePlayers.isPending || awayPlayers.isPending} />

          <TabsContent value="observations" className="space-y-4">
            <div>
              <Label htmlFor="observations" className="text-white/80">Observaciones (opcional)</Label>
              <Textarea
                id="observations"
                placeholder="Ej. Lluvia, jugador lesionado en el minuto 30, espectadores agresivos, etc."
                value={form.observations}
                onChange={(e) => setForm({ ...form, observations: e.target.value })}
                disabled={pending}
                className="mt-2 min-h-32 border-white/15 bg-white/5 text-white placeholder:text-white/40"
                maxLength={500}
              />
              <p className="mt-1 text-right text-xs text-white/50">{form.observations.length}/500 caracteres</p>
            </div>
          </TabsContent>
        </Tabs>

        {Object.keys(errors).length > 0 && (
          <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
            <ul className="list-inside list-disc space-y-1">
              {Object.entries(errors).map(([field, msg]) => (
                <li key={field}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="flex items-start gap-2 text-xs text-white/50">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Al guardar, se reemplazará completamente el resultado anterior (si existe) y la tabla de posiciones se recalcula.
        </p>

        <div className="flex flex-col-reverse gap-2 border-t border-white/10 pt-4 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending} className="border border-white/15 text-white/80 hover:bg-white/10 hover:text-white">
            Cancelar
          </Button>
          <Button onClick={handlePostResult} disabled={pending} className="bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
            {pending ? 'Guardando…' : 'Guardar resultado'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
