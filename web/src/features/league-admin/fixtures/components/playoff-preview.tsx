import { Calendar, Clock, Trophy } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { firstRoundPairs } from '../playoff-seeding'

interface PlayoffPreviewProps {
  numTeams: 4 | 8
  /** Team names by seed order. */
  seedNames: string[]
  startDate: string
  startTime: string
  field: number
  thirdPlace: boolean
  homeAndAway: boolean
  pending: boolean
  onBack: () => void
  onConfirm: () => void
}

const addMinutes = (time: string, minutes: number) => {
  const [h = 0, m = 0] = time.split(':').map(Number)
  const total = h * 60 + m + minutes
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Preview of the first-round pairings (the API schedules every match 90 minutes apart). */
export function PlayoffPreview({ numTeams, seedNames, startDate, startTime, field, thirdPlace, homeAndAway, pending, onBack, onConfirm }: PlayoffPreviewProps) {
  const date = new Date(`${startDate}T00:00:00Z`).toLocaleDateString('es-MX', { dateStyle: 'medium', timeZone: 'UTC' })
  const later = [...(numTeams === 8 ? ['semifinales'] : []), ...(thirdPlace ? ['tercer lugar'] : []), 'final'].join(', ')
  const roundName = numTeams === 8 ? 'Cuartos de final' : 'Semifinales'
  const pairs = firstRoundPairs(numTeams)
  return (
    <div className="space-y-4">
      <section aria-labelledby="po-preview" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 id="po-preview" className="flex items-center gap-2 text-sm font-semibold text-white">
            <Trophy className="size-4 text-gol-300" aria-hidden="true" />
            {roundName}
          </h3>
          <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">{pairs.length} partidos</span>
        </div>
        <ul className="space-y-2">
          {pairs.map(([home, away], i) => (
            <li key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-white">
                <span>{seedNames[home]}</span> <span className="text-xs font-normal text-white/45">vs</span> <span>{seedNames[away]}</span>
                {homeAndAway && <span className="ml-1 rounded-full border border-sky-400/30 bg-sky-400/10 px-1.5 text-[10px] font-semibold text-sky-200">IDA</span>}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/55">
                <span className="flex items-center gap-1"><Calendar className="size-3" aria-hidden="true" />{date}</span>
                <span className="flex items-center gap-1"><Clock className="size-3" aria-hidden="true" />{addMinutes(startTime, i * 90)}</span>
                <span>Cancha {field}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
      <p className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-white/60">
        {homeAndAway ? 'Cada eliminatoria se juega a ida y vuelta. ' : ''}
        Las siguientes rondas ({later}) se crean solas con los ganadores al capturar los resultados. Si una eliminatoria
        termina empatada (o empatada en el global, a ida y vuelta), se define por penales.
      </p>
      <div className="flex flex-col-reverse gap-2 border-t border-white/10 pt-4 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onBack} disabled={pending} className="text-white/70 hover:bg-white/10 hover:text-white">
          Volver
        </Button>
        <Button onClick={onConfirm} disabled={pending} className="bg-gol-400 px-5 font-semibold text-slate-950 hover:bg-gol-300">
          {pending ? 'Generando…' : 'Confirmar y generar'}
        </Button>
      </div>
    </div>
  )
}
