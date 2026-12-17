import { Calendar as CalendarIcon, Shield, Trophy } from 'lucide-react'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface CalendarFiltersProps {
  round: number | 'all'
  team: string
  rounds: number[]
  teams: { id: string; name: string }[]
  onRound: (round: number | 'all') => void
  onTeam: (team: string) => void
}

/** Round and team filters of the calendar. */
export function CalendarFilters({ round, team, rounds, teams, onRound, onTeam }: CalendarFiltersProps) {
  return (
    <div role="group" aria-label="Filtrar partidos" className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
      <div className="w-full sm:w-48">
        <Select value={String(round)} onValueChange={(v) => onRound(v === 'all' ? 'all' : Number(v))}>
          <SelectTrigger
            aria-label="Jornada"
            className="h-10 w-full border-white/15 bg-white/5 text-sm text-white"
          >
            <SelectValue placeholder="Jornada" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-slate-900">
            <SelectItem value="all" className="text-white">
              <span className="flex items-center gap-2">
                <CalendarIcon className="h-3.5 w-3.5 text-white/50" aria-hidden="true" />
                Todas las jornadas
              </span>
            </SelectItem>
            {rounds.map((r) => (
              <SelectItem key={r} value={String(r)} className="text-white">
                <span className="flex items-center gap-2">
                  <Trophy className="h-3.5 w-3.5 text-gol-400" aria-hidden="true" />
                  Jornada {r}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="w-full sm:w-52">
        <Select value={team} onValueChange={onTeam}>
          <SelectTrigger
            aria-label="Equipo"
            className="h-10 w-full border-white/15 bg-white/5 text-sm text-white"
          >
            <SelectValue placeholder="Equipo" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-slate-900">
            <SelectItem value="all" className="text-white">
              <span className="flex items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-white/50" aria-hidden="true" />
                Todos los equipos
              </span>
            </SelectItem>
            {teams.map((t) => (
              <SelectItem key={t.id} value={t.id} className="text-white">
                <span className="flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 text-gol-400" aria-hidden="true" />
                  {t.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
