import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { EmptyState } from '@/components/states'
import { cn } from '@/lib/utils'

import type { Match } from '../types'
import { MatchList, type TeamLookup } from './match-list'

/** The round in play: the first one with matches still to finish, else the last one. */
function currentRound(rounds: number[], matches: Match[]): number | undefined {
  return rounds.find((r) => matches.some((m) => m.round === r && m.status !== 'finished' && m.status !== 'cancelled')) ?? rounds.at(-1)
}

/** Round picker (Jornada N) over the regular-phase matches; opens on the round in play. */
export function RoundsTab({ matches, teams }: { matches: Match[]; teams: TeamLookup }) {
  const regular = matches.filter((m) => m.phase === 'regular' && m.round)
  const rounds = [...new Set(regular.map((m) => m.round as number))].sort((a, b) => a - b)
  const [chosen, setChosen] = useState<number>()
  const selected = chosen ?? currentRound(rounds, regular)
  const activeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [selected])

  if (selected === undefined) return <EmptyState title="Aún no hay jornadas publicadas" />

  const at = rounds.indexOf(selected)
  const inRound = regular.filter((m) => m.round === selected)
  const played = inRound.filter((m) => m.status === 'finished').length
  const step = 'flex size-9 shrink-0 items-center justify-center rounded-full border border-slate-700 text-white transition-colors hover:border-gol-400/60 hover:text-gol-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 disabled:pointer-events-none disabled:opacity-30'

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button type="button" className={step} onClick={() => setChosen(rounds[at - 1])} disabled={at <= 0} aria-label="Jornada anterior">
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <div role="group" aria-label="Seleccionar Jornada" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {rounds.map((r) => (
            <button
              key={r}
              ref={r === selected ? activeRef : undefined}
              type="button"
              aria-pressed={r === selected}
              aria-label={`Jornada ${r}`}
              onClick={() => setChosen(r)}
              className={cn(
                'h-9 min-w-9 shrink-0 rounded-full px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400',
                r === selected ? 'bg-gol-400 text-slate-950' : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white',
              )}
            >
              <span aria-hidden="true">J{r}</span>
            </button>
          ))}
        </div>
        <button type="button" className={step} onClick={() => setChosen(rounds[at + 1])} disabled={at >= rounds.length - 1} aria-label="Jornada siguiente">
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-white">Jornada {selected}</h3>
        <p className="text-xs text-slate-500">
          {played} de {inRound.length} jugados
        </p>
      </div>
      <MatchList matches={inRound} teams={teams} />
    </div>
  )
}
