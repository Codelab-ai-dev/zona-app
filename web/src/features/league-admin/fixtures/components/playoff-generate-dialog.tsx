import { Clock, Eye, Loader2, Sparkles, Trophy } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Tournament } from '@/features/leagues/types'
import { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/utils'

import { useGeneratePlayoffs } from '../api'
import { usePlayoffSeeds } from '../use-playoff-seeds'
import type { GeneratePlayoffsRequest } from '../types'
import { PlayoffPreview } from './playoff-preview'
import { PlayoffSeeds } from './playoff-seeds'

const field =
  'h-10 rounded-lg border-white/15 bg-white/[0.04] text-white focus-visible:border-gol-400/60 focus-visible:ring-gol-400/25 md:h-10 md:text-sm data-[size=default]:h-10'
const labelClass = 'text-xs font-medium text-white/70'
const sectionTitle = 'text-[11px] font-semibold uppercase tracking-wide text-white/45'

interface PlayoffGenerateDialogProps {
  leagueId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  tournaments: Tournament[]
  tournamentId: string
  onTournamentChange: (id: string) => void
  title: string
  description: string
}

/** Form that asks the API to generate the playoff bracket. */
export function PlayoffGenerateDialog({
  leagueId,
  open,
  onOpenChange,
  tournaments,
  tournamentId,
  onTournamentChange,
  title,
  description,
}: PlayoffGenerateDialogProps) {
  const [numTeams, setNumTeams] = useState<'4' | '8'>('8')
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('10:00')
  const [fieldNumber, setFieldNumber] = useState('1')
  const [thirdPlaceMatch, setThirdPlaceMatch] = useState(true)
  const [homeAndAway, setHomeAndAway] = useState(false)

  const [previewing, setPreviewing] = useState(false)
  const generatePlayoffs = useGeneratePlayoffs()
  const tournament = tournaments.find((t) => t.id === tournamentId)
  const isGroups = tournament?.tournament_format === 'group_knockout'
  const n = parseInt(numTeams, 10) as 4 | 8
  const seeds = usePlayoffSeeds(leagueId, tournament, n)
  const resetSeeds = () => {
    seeds.clear()
    setPreviewing(false)
  }
  const [errors, setErrors] = useState<Record<string, string>>({})
  const clearError = (field: string) =>
    setErrors((prev) => {
      if (!(field in prev)) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  const errorProps = (field: string) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
  })
  const errorText = (field: string) =>
    errors[field] ? (
      <p id={`${field}-error`} className="text-xs text-red-300">
        {errors[field]}
      </p>
    ) : null

  const handleGenerate = async () => {
    if (!tournamentId) return
    if (seeds.chosen > 0 && (!seeds.complete || seeds.hasDuplicates)) {
      setErrors({ team_ids: `Elige los ${n} equipos o deja todos los lugares sin elegir.` })
      return
    }
    // Manually seeded brackets are reviewed before anything is created.
    if (seeds.complete && !previewing) {
      setErrors({})
      setPreviewing(true)
      return
    }

    const req: GeneratePlayoffsRequest = {
      tournament_id: tournamentId,
      num_teams: parseInt(numTeams, 10) as 4 | 8,
      start_date: startDate,
      start_time: startTime,
      field_number: parseInt(fieldNumber, 10) || 0,
      third_place_match: thirdPlaceMatch,
      home_and_away: homeAndAway,
      ...(seeds.complete ? { team_ids: seeds.seedList } : {}),
    }

    try {
      await generatePlayoffs.mutateAsync(req)
      setErrors({})
      resetSeeds()
      onOpenChange(false)
    } catch (err) {
      setPreviewing(false)
      if (err instanceof ApiError && err.isValidation) setErrors(err.fields)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-white/10 bg-slate-900 text-white sm:max-w-xl [&>*]:min-w-0">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-3 text-lg font-semibold text-white">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gol-400/10" aria-hidden="true">
              <Trophy className="size-5 text-gol-300" />
            </span>
            {title}
          </DialogTitle>
          <DialogDescription className="text-sm text-white/60">{description}</DialogDescription>
        </DialogHeader>

        {previewing ? (
          <PlayoffPreview
            numTeams={n}
            seedNames={seeds.seedList.map(seeds.teamName)}
            startDate={startDate}
            startTime={startTime}
            field={parseInt(fieldNumber, 10) || 1}
            thirdPlace={thirdPlaceMatch}
            homeAndAway={homeAndAway}
            pending={generatePlayoffs.isPending}
            onBack={() => setPreviewing(false)}
            onConfirm={() => void handleGenerate()}
          />
        ) : (
        <div className="space-y-5">
          <section aria-labelledby="po-format" className="space-y-3">
            <h3 id="po-format" className={sectionTitle}>Formato</h3>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <div className="space-y-1.5">
                <Label htmlFor="tournament-select" className={labelClass}>
                  Torneo
                </Label>
                <Select value={tournamentId} onValueChange={(id) => { resetSeeds(); onTournamentChange(id) }}>
                  <SelectTrigger id="tournament-select" className={cn(field, 'w-full')} {...errorProps('tournament_id')}>
                    <SelectValue placeholder="Elige un torneo" />
                  </SelectTrigger>
                  <SelectContent className="border-white/10 bg-slate-900">
                    {tournaments.map((t) => (
                      <SelectItem key={t.id} value={t.id} className="text-white">
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errorText('tournament_id')}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="num-teams" className={labelClass}>
                  Equipos
                </Label>
                <Select value={numTeams} onValueChange={(v) => { setNumTeams(v as '4' | '8'); resetSeeds() }}>
                  <SelectTrigger id="num-teams" className={cn(field, 'w-full')} {...errorProps('num_teams')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-white/10 bg-slate-900">
                    <SelectItem value="4" className="text-white">4 equipos</SelectItem>
                    <SelectItem value="8" className="text-white">8 equipos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <OptionCard
                id="third-place"
                label="Partido por tercer lugar"
                hint="Los perdedores de semifinales juegan por el 3.º"
                checked={thirdPlaceMatch}
                onChange={setThirdPlaceMatch}
              />
              <OptionCard
                id="home-away"
                label="Ida y vuelta"
                hint="Cada eliminatoria se juega en dos partidos"
                checked={homeAndAway}
                onChange={setHomeAndAway}
              />
            </div>
          </section>

          <section aria-labelledby="po-schedule" className="space-y-3">
            <h3 id="po-schedule" className={sectionTitle}>Programación</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
              <div className="col-span-2 space-y-1.5 sm:col-span-1">
                <Label htmlFor="start_date" className={labelClass}>
                  Inicio
                </Label>
                <Input
                  id="start_date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    clearError('start_date')
                  }}
                  className={cn(field, '[color-scheme:dark]')}
                  {...errorProps('start_date')}
                />
                {errorText('start_date')}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="start_time" className={labelClass}>
                  Hora
                </Label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
                  <Input
                    id="start_time"
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value)
                      clearError('start_time')
                    }}
                    className={cn(field, 'pl-9 [color-scheme:dark]')}
                    {...errorProps('start_time')}
                  />
                </div>
                {errorText('start_time')}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field_number" className={labelClass}>
                  Cancha
                </Label>
                <Input
                  id="field_number"
                  type="number"
                  min="1"
                  value={fieldNumber}
                  onChange={(e) => {
                    setFieldNumber(e.target.value)
                    clearError('field_number')
                  }}
                  className={field}
                  {...errorProps('field_number')}
                />
                {errorText('field_number')}
              </div>
            </div>
            <p className="text-xs text-white/45">Los partidos de la primera ronda se programan cada 90 minutos a partir de la hora de inicio.</p>
          </section>

          {tournamentId && (
            <PlayoffSeeds
              numTeams={n}
              seeds={seeds.seedList}
              teams={seeds.teams}
              error={errors.team_ids}
              onLoadQualified={isGroups ? () => void seeds.loadQualified(() => setErrors({})) : undefined}
              loadingQualified={seeds.loadingQualified}
              onChange={(i, id) => {
                seeds.setSeed(i, id)
                clearError('team_ids')
              }}
              onClear={resetSeeds}
            />
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-white/10 pt-4 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-white/70 hover:bg-white/10 hover:text-white">
              Cancelar
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generatePlayoffs.isPending || !tournamentId || !startDate}
              className="bg-gol-400 px-5 font-semibold text-slate-950 hover:bg-gol-300"
            >
              {generatePlayoffs.isPending ? (
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : seeds.complete ? (
                <Eye className="size-4" aria-hidden="true" />
              ) : (
                <Sparkles className="size-4" aria-hidden="true" />
              )}
              {generatePlayoffs.isPending ? 'Generando…' : seeds.complete ? 'Vista previa' : 'Generar'}
            </Button>
          </div>
          {!startDate && tournamentId && <p className="-mt-2 text-right text-xs text-white/45">Elige la fecha de inicio para generar.</p>}
        </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function OptionCard({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border p-3 transition-colors',
        checked ? 'border-gol-400/40 bg-gol-400/[0.07]' : 'border-white/10 bg-white/[0.02]',
      )}
    >
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(Boolean(value))}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 border-white/30 data-[state=checked]:border-gol-400 data-[state=checked]:bg-gol-400 data-[state=checked]:text-slate-950"
      />
      <div className="min-w-0">
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium text-white">
          {label}
        </Label>
        <p id={`${id}-hint`} className="mt-0.5 text-xs text-white/50">
          {hint}
        </p>
      </div>
    </div>
  )
}
