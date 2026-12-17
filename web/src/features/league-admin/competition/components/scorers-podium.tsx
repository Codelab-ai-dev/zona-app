import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

import type { PlayerStats } from '../types'
import { getTeamInitials } from './standings-poster'

// Visual order 2 · 1 · 3 from sm up; on phones 1 · 2 · 3 stacked.
const places = [
  { index: 1, order: 'order-2 sm:order-1', lift: 'sm:mt-6', ring: 'border-white/25', badge: 'bg-slate-300 text-slate-950' },
  { index: 0, order: 'order-1 sm:order-2', lift: '', ring: 'border-gol-400/50 bg-gol-400/[0.08]', badge: 'bg-gol-400 text-slate-950' },
  { index: 2, order: 'order-3', lift: 'sm:mt-10', ring: 'border-amber-500/30', badge: 'bg-amber-600 text-white' },
]

/** Top-3 podium (needs at least three scorers). */
export function ScorersPodium({ scorers }: { scorers: PlayerStats[] }) {
  return (
    <section aria-label="Podio" className="grid gap-3 sm:grid-cols-3 sm:items-start">
      {places.map((p) => {
        const scorer = scorers[p.index]
        if (!scorer) return null
        return (
          <div
            key={p.index}
            className={cn('flex items-center gap-3 rounded-2xl border bg-white/[0.04] p-4 backdrop-blur-xl sm:flex-col sm:text-center', p.order, p.lift, p.ring)}
          >
            <div className="relative shrink-0">
              <Avatar className={cn('border border-white/15', p.index === 0 ? 'size-16' : 'size-14')}>
                {scorer.photo && <AvatarImage src={scorer.photo} alt="" />}
                <AvatarFallback className="bg-slate-800 text-sm font-semibold text-white/80">{getTeamInitials(scorer.player_name).slice(0, 2)}</AvatarFallback>
              </Avatar>
              <span className={cn('absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full text-xs font-bold', p.badge)}>
                {p.index + 1}
              </span>
            </div>
            <div className="min-w-0 flex-1 sm:flex-none">
              <p className="truncate font-semibold text-white">{scorer.player_name}</p>
              <p className="truncate text-sm text-white/60">{scorer.team_name}</p>
            </div>
            <p className="shrink-0 text-right sm:text-center">
              <span className={cn('font-display font-bold', p.index === 0 ? 'text-4xl text-gol-300' : 'text-3xl text-white')}>{scorer.goals}</span>
              <span className="ml-1 text-xs uppercase tracking-wide text-white/50">goles</span>
            </p>
          </div>
        )
      })}
    </section>
  )
}
