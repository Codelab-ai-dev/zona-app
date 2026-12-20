import { Link } from 'react-router'
import { Goal } from 'lucide-react'

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

import type { Discipline, Standing, TopScorer } from '../types'
import { Crest, panelClass } from './public-shell'

const num = 'w-10 px-1 text-center tabular md:w-12'
/** Columns that phones drop so team, PJ, DG and Pts always fit. */
const wide = 'hidden sm:table-cell'
const head = '[&_th]:h-10 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-slate-500'
const row = 'border-slate-800/80 hover:bg-slate-800/40'

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

function Rank({ n, lead, zone }: { n: number; lead?: boolean; zone?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex size-7 items-center justify-center rounded-lg text-sm font-bold',
        lead ? 'bg-gol-400 text-slate-950' : zone ? 'bg-gol-400/15 text-gol-300' : 'text-slate-300',
      )}
    >
      {n}
    </span>
  )
}

export function StandingsTable({ standings, label = 'Tabla de posiciones', advancing = 0 }: { standings: Standing[]; label?: string; advancing?: number }) {
  return (
    <div className={`${panelClass} overflow-hidden`}>
      <div className="overflow-x-auto px-2 pb-2 md:px-4">
        <Table className="text-white" aria-label={label}>
          <TableHeader className={head}>
            <TableRow className="border-slate-800 hover:bg-transparent">
              <TableHead scope="col" className="w-12 text-center">#</TableHead>
              <TableHead scope="col">Equipo</TableHead>
              <TableHead scope="col" className={num} title="Partidos jugados">PJ</TableHead>
              <TableHead scope="col" className={cn(num, wide)} title="Ganados">G</TableHead>
              <TableHead scope="col" className={cn(num, wide)} title="Empatados">E</TableHead>
              <TableHead scope="col" className={cn(num, wide)} title="Perdidos">P</TableHead>
              <TableHead scope="col" className={cn(num, wide)} title="Goles a favor">GF</TableHead>
              <TableHead scope="col" className={cn(num, wide)} title="Goles en contra">GC</TableHead>
              <TableHead scope="col" className={num} title="Diferencia de goles">DG</TableHead>
              <TableHead scope="col" className="w-14 text-center !text-gol-300" title="Puntos">Pts</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {standings.map((s) => {
              const zone = s.position <= advancing
              return (
                <TableRow key={s.team_id} className={row}>
                  <TableCell className={cn('text-center', zone && 'shadow-[inset_3px_0_0_#A3FF12]')}>
                    <Rank n={s.position} lead={s.position === 1} zone={zone} />
                    {zone && <span className="sr-only"> (clasifica)</span>}
                  </TableCell>
                  <TableCell className="max-w-[11rem] sm:max-w-none">
                    <Link to={`/equipos/${s.team_id}`} className="group flex min-w-0 items-center gap-2.5 rounded-md text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400">
                      <Crest name={s.team_name} logo={s.team_logo} solid={false} className="size-7 rounded-full md:size-8" />
                      <span className="truncate text-sm font-medium group-hover:text-gol-300">{s.team_name}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-center text-sm text-slate-300">{s.matches_played}</TableCell>
                  <TableCell className={cn('text-center text-sm text-slate-400', wide)}>{s.matches_won}</TableCell>
                  <TableCell className={cn('text-center text-sm text-slate-400', wide)}>{s.matches_drawn}</TableCell>
                  <TableCell className={cn('text-center text-sm text-slate-400', wide)}>{s.matches_lost}</TableCell>
                  <TableCell className={cn('text-center text-sm text-slate-400', wide)}>{s.goals_for}</TableCell>
                  <TableCell className={cn('text-center text-sm text-slate-400', wide)}>{s.goals_against}</TableCell>
                  <TableCell className={cn('tabular text-center text-sm', s.goal_difference > 0 ? 'text-gol-300' : s.goal_difference < 0 ? 'text-red-400' : 'text-slate-500')}>
                    {signed(s.goal_difference)}
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="tabular font-display text-base font-bold text-white">{s.points + s.points_adjustment}</span>
                    {s.points_adjustment !== 0 && (
                      <span className="block whitespace-nowrap text-[10px] font-normal text-amber-300" title={s.adjustment_reason ?? undefined}>
                        Ajuste {signed(s.points_adjustment)}
                        {s.adjustment_reason && <span className="sr-only">: {s.adjustment_reason}</span>}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function TopScorersTable({ scorers }: { scorers: TopScorer[] }) {
  const leader = scorers[0]
  return (
    <div className="space-y-4">
      {leader && (
        <div className="relative overflow-hidden rounded-2xl border border-gol-400/30 bg-slate-900 p-5">
          <div aria-hidden="true" className="gol-stripes absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
          <div className="relative flex items-center gap-4">
            <Crest name={leader.player_name} className="size-14 rounded-full" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-gol-300">Líder de goleo</p>
              <p className="truncate font-display text-xl font-bold text-white">{leader.player_name}</p>
              <p className="truncate text-sm text-slate-400">{leader.team_name}</p>
            </div>
            <div className="text-right">
              <p className="tabular font-display text-4xl font-extrabold leading-none text-gol-400">{leader.goals}</p>
              <p className="mt-1 flex items-center justify-end gap-1 text-xs text-slate-400">
                <Goal className="size-3.5" aria-hidden="true" />
                goles
              </p>
            </div>
          </div>
        </div>
      )}
      <div className={`${panelClass} overflow-x-auto px-2 pb-2 md:px-4`}>
        <Table className="text-white" aria-label="Tabla de goleadores">
          <TableHeader className={head}>
            <TableRow className="border-slate-800 hover:bg-transparent">
              <TableHead scope="col" className="w-12 text-center">#</TableHead>
              <TableHead scope="col">Jugador</TableHead>
              <TableHead scope="col" className={wide}>Equipo</TableHead>
              <TableHead scope="col" className="w-16 text-center !text-gol-300">Goles</TableHead>
              <TableHead scope="col" className="w-16 text-center" title="Asistencias">Asist.</TableHead>
              <TableHead scope="col" className="w-12 text-center" title="Partidos jugados">PJ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scorers.map((p, index) => (
              <TableRow key={p.player_id} className={row}>
                <TableCell className="text-center"><Rank n={index + 1} lead={index === 0} zone={index < 3} /></TableCell>
                <TableCell className="font-medium">{p.player_name}</TableCell>
                <TableCell className={cn('text-sm text-slate-400', wide)}>{p.team_name}</TableCell>
                <TableCell className="tabular text-center font-display text-base font-bold text-gol-400">{p.goals}</TableCell>
                <TableCell className="tabular text-center text-slate-300">{p.assists}</TableCell>
                <TableCell className="tabular text-center text-slate-400">{p.matches_played}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function CardCount({ n, color }: { n: number; color: 'yellow' | 'red' }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 tabular font-semibold', n === 0 ? 'text-slate-600' : 'text-white')}>
      <span aria-hidden="true" className={cn('h-4 w-3 rounded-[3px] shadow-sm', color === 'yellow' ? 'bg-yellow-400' : 'bg-red-500', n === 0 && 'opacity-30')} />
      {n}
    </span>
  )
}

export function DisciplineTable({ rows }: { rows: Discipline[] }) {
  return (
    <div className={`${panelClass} overflow-x-auto px-2 pb-2 md:px-4`}>
      <Table className="text-white" aria-label="Tabla de disciplina">
        <TableHeader className={head}>
          <TableRow className="border-slate-800 hover:bg-transparent">
            <TableHead scope="col">Jugador</TableHead>
            <TableHead scope="col" className={wide}>Equipo</TableHead>
            <TableHead scope="col" className="w-20 text-center">Amarillas</TableHead>
            <TableHead scope="col" className="w-20 text-center">Rojas</TableHead>
            <TableHead scope="col" className="w-12 text-center" title="Partidos jugados">PJ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.player_id} className={row}>
              <TableCell className="font-medium">{p.player_name}</TableCell>
              <TableCell className={cn('text-sm text-slate-400', wide)}>{p.team_name}</TableCell>
              <TableCell className="text-center"><CardCount n={p.yellow_cards} color="yellow" /></TableCell>
              <TableCell className="text-center"><CardCount n={p.red_cards} color="red" /></TableCell>
              <TableCell className="tabular text-center text-slate-400">{p.matches_played}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
