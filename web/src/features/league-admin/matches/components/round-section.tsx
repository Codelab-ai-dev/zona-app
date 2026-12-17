import { useId } from 'react'

import { Eye, EyeOff, ImageDown, Send, Trash } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type { MatchWithRelations } from '../types'
import { dateRange, isOverdue } from './calendar-dates'
import { MatchCard } from './match-card'

interface RoundSectionProps {
  /** -1 groups matches without a round. */
  round: number
  matches: MatchWithRelations[]
  publishing: boolean
  onPoster: () => void
  /** Publishes the round, or hides it again when it is already published. */
  onPublish: (publish: boolean) => void
  onDeleteRound: () => void
  onEdit: (match: MatchWithRelations) => void
  onResult: (match: MatchWithRelations) => void
  onDelete: (match: MatchWithRelations) => void
  onQr: (match: MatchWithRelations) => void
  onAttendance: (match: MatchWithRelations) => void
  onReport: (match: MatchWithRelations) => void
  onStatus: (match: MatchWithRelations) => void
  onReopen: (match: MatchWithRelations) => void
}

/** One round: header with progress, publish/poster actions, then its match rows. */
export function RoundSection({
  round,
  matches,
  publishing,
  onPoster,
  onPublish,
  onDeleteRound,
  onEdit,
  onResult,
  onDelete,
  onQr,
  onAttendance,
  onReport,
  onStatus,
  onReopen,
}: RoundSectionProps) {
  const headingId = useId()
  const isRoundPublished = matches.every((m) => m.is_published)
  const playable = matches.filter((m) => m.status !== 'cancelled')
  const played = playable.filter((m) => m.status === 'finished').length
  const overdue = matches.filter((m) => isOverdue(m)).length
  const percent = playable.length ? Math.round((played / playable.length) * 100) : 0
  const range = dateRange(matches)
  const facts = [range, `${matches.length} ${matches.length === 1 ? 'partido' : 'partidos'}`, `${played} de ${playable.length} jugados`].filter(Boolean)

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'overflow-hidden rounded-2xl border bg-white/[0.04] backdrop-blur-xl',
        round !== -1 && isRoundPublished ? 'border-gol-400/25' : 'border-white/10',
      )}
    >
      <div className="flex flex-col gap-3 border-b border-white/10 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border font-display leading-none',
              played === playable.length && playable.length > 0
                ? 'border-gol-400/40 bg-gol-400/15 text-gol-300'
                : 'border-white/15 bg-white/5 text-white',
            )}
            aria-hidden="true"
          >
            {round === -1 ? (
              <span className="text-base">–</span>
            ) : (
              <>
                <span className="text-[9px] uppercase tracking-wider text-white/50">J</span>
                <span className="text-lg font-bold">{round}</span>
              </>
            )}
          </div>
          <div className="min-w-0">
            <h2 id={headingId} className="text-base font-semibold text-white">
              {round === -1 ? 'Partidos sin jornada' : `Jornada ${round}`}
            </h2>
            <p className="text-xs text-white/60">{facts.join(' · ')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overdue > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-200">
              <span className="size-1.5 rounded-full bg-amber-400" aria-hidden="true" />
              {overdue} sin resultado
            </span>
          )}
          {round !== -1 && (
            <>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                  isRoundPublished ? 'border-gol-400/40 bg-gol-400/10 text-gol-300' : 'border-amber-400/40 bg-amber-400/10 text-amber-200',
                )}
              >
                {isRoundPublished ? <Eye className="size-3" aria-hidden="true" /> : <EyeOff className="size-3" aria-hidden="true" />}
                {isRoundPublished ? 'Visible' : 'Sin publicar'}
              </span>
              <Button size="sm" variant="ghost" onClick={onPoster} className="h-8 border border-white/15 text-xs text-white/80 hover:bg-white/10 hover:text-white">
                <ImageDown className="mr-1 size-3.5" aria-hidden="true" />
                Póster de la jornada
              </Button>
              <Button
                size="sm"
                onClick={() => onPublish(!isRoundPublished)}
                disabled={publishing || matches.length === 0}
                className={
                  isRoundPublished
                    ? 'h-8 border border-white/15 bg-transparent text-xs text-white/80 hover:bg-white/10 hover:text-white'
                    : 'h-8 bg-gol-400 text-xs font-semibold text-slate-950 hover:bg-gol-300'
                }
              >
                {isRoundPublished ? (
                  <>
                    <EyeOff className="mr-1 size-3.5" aria-hidden="true" />
                    Despublicar
                  </>
                ) : (
                  <>
                    <Send className="mr-1 size-3.5" aria-hidden="true" />
                    Publicar jornada
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onDeleteRound}
                title="Eliminar jornada"
                className="size-8 p-0 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
              >
                <Trash className="size-3.5" aria-hidden="true" />
                <span className="sr-only">Eliminar jornada</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {playable.length > 0 && (
        <div className="h-1 bg-white/5" aria-hidden="true">
          <div className="h-full bg-gol-400 transition-all" style={{ width: `${percent}%` }} />
        </div>
      )}

      <ul className="divide-y divide-white/5">
        {matches.map((match) => (
          <li key={match.id}>
            <MatchCard
              match={match}
              onEdit={() => onEdit(match)}
              onResult={() => onResult(match)}
              onDelete={() => onDelete(match)}
              onQr={() => onQr(match)}
              onAttendance={() => onAttendance(match)}
              onReport={() => onReport(match)}
              onStatus={() => onStatus(match)}
              onReopen={() => onReopen(match)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
