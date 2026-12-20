import { CalendarClock, ChevronDown, ListOrdered, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'

import { EmptyState } from '@/components/states'

import type { Match } from '../types'
import { MatchList, type TeamLookup } from './match-list'

const SHOWN = 4

function Section({ icon, title, count, children }: { icon: ReactNode; title: string; count?: number; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-lg border border-gol-400/20 bg-gol-400/10 text-gol-300 [&_svg]:size-3.5" aria-hidden="true">{icon}</span>
        <h3 className="font-display text-base font-bold text-white">{title}</h3>
        {count !== undefined && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{count}</span>}
      </div>
      {children}
    </section>
  )
}

const byDate = (a: Match, b: Match) => a.match_date.localeCompare(b.match_date) || (a.match_time ?? '').localeCompare(b.match_time ?? '')

/** Next fixtures and latest results first; the full calendar stays one click away. */
export function MatchesTab({ matches, teams }: { matches: Match[]; teams: TeamLookup }) {
  const upcoming = matches.filter((m) => m.status === 'scheduled' || m.status === 'in_progress').sort(byDate).slice(0, SHOWN)
  const recent = matches.filter((m) => m.status === 'finished').sort((a, b) => byDate(b, a)).slice(0, SHOWN)
  const ordered = [...matches].sort(byDate)
  return (
    <div className="space-y-7">
      <Section icon={<CalendarClock />} title="Próximos Partidos">
        {upcoming.length ? <MatchList matches={upcoming} teams={teams} /> : <EmptyState title="No hay partidos próximos" />}
      </Section>
      <Section icon={<Trophy />} title="Resultados Recientes">
        {recent.length ? <MatchList matches={recent} teams={teams} /> : <EmptyState title="Aún no hay resultados" />}
      </Section>
      <details className="group rounded-2xl border border-slate-800 bg-slate-900/50 open:bg-transparent open:border-transparent">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 group-open:px-0 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2.5">
            <ListOrdered className="size-4 text-gol-300" aria-hidden="true" />
            Ver todos los partidos
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-normal text-slate-400">{ordered.length}</span>
          </span>
          <ChevronDown className="size-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="pt-2">
          <Section icon={<ListOrdered />} title="Todos los partidos">
            <MatchList matches={ordered} teams={teams} />
          </Section>
        </div>
      </details>
    </div>
  )
}
