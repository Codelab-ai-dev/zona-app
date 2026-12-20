import { QueryState, EmptyState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

import { useTeam, useTournament, useTournamentStandings } from '../api'
import { glassCard, pageSubtitle, pageTitle } from '../glass'
import { initials } from '../utils'
import type { Standings } from '../types'

const signed = (n: number) => (n > 0 ? `+${n}` : String(n))
const pts = (n: number) => `${n} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`

/** Podium tint for the position number; only a hint, the number itself carries the rank. */
const podium: Record<number, string> = { 1: 'text-yellow-300', 2: 'text-slate-300', 3: 'text-orange-300' }

/** Standings of the team's tournament: where the team stands, then the full table. */
export function TeamStandingsPage({ teamId }: { teamId: string }) {
  const team = useTeam(teamId)

  return (
    <div className="space-y-6">
      <QueryState query={team} loadingLabel="Cargando equipo…">
        {(data) =>
          data.tournament_id ? (
            <StandingsView tournamentId={data.tournament_id} teamId={teamId} teamName={data.name} />
          ) : (
            <EmptyState title="Sin torneo" description="Tu equipo aún no está inscrito en un torneo." />
          )
        }
      </QueryState>
    </div>
  )
}

/** The gap to the team above (or the lead over the second) in plain words. */
function gapText(table: Standings[], index: number): string | null {
  const own = table[index]
  if (!own) return null
  if (index === 0) {
    const second = table[1]
    if (!second) return null
    const lead = own.points - second.points
    return lead > 0 ? `Líder por ${pts(lead)}` : 'Líder, empatado en puntos con el segundo'
  }
  const leader = table[0]
  const above = table[index - 1]
  if (!leader || !above) return null
  const toLeader = leader.points - own.points
  const toAbove = above.points - own.points
  if (toAbove === 0) return `Empatado en puntos con ${above.team_name}`
  return index === 1 ? `A ${pts(toLeader)} del líder` : `A ${pts(toAbove)} del ${index}º · a ${pts(toLeader)} del líder`
}

function OwnPosition({ row, name, position, total, gap }: { row: Standings; name: string; position: number; total: number; gap: string | null }) {
  return (
    <Card className={cn(glassCard, 'relative overflow-hidden')}>
      <div aria-hidden="true" className="gol-stripes pointer-events-none absolute inset-0 opacity-40 [mask-image:linear-gradient(110deg,black,transparent_60%)]" />
      <CardContent className="relative flex flex-col gap-5 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className="font-display text-5xl font-extrabold leading-none tracking-[-0.04em] text-white tabular-nums">{position}º</p>
            <p className="mt-1 text-xs text-white/60">de {total}</p>
          </div>
          <div className="h-12 w-px bg-white/15" aria-hidden="true" />
          <Avatar className="size-12 shrink-0 border border-white/15">
            {row.team_logo && <AvatarImage src={row.team_logo} alt="" className={crestImageClass} />}
            <AvatarFallback className="bg-slate-800 text-sm font-bold text-gol-300">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-lg font-bold text-white">{name}</p>
            {gap && <p className="text-sm text-gol-300">{gap}</p>}
          </div>
        </div>
        <dl className="grid grid-cols-4 gap-2 text-center md:gap-3">
          {[
            { label: 'Puntos', value: row.points, strong: true },
            { label: 'Ganados', value: row.matches_won },
            { label: 'Empatados', value: row.matches_drawn },
            { label: 'Perdidos', value: row.matches_lost },
          ].map((s) => (
            <div key={s.label} className={cn('rounded-xl border px-3 py-2 md:min-w-20', s.strong ? 'border-gol-400/30 bg-gol-400/10' : 'border-white/10 bg-white/5')}>
              <dd className={cn('text-xl font-bold tabular-nums', s.strong ? 'text-gol-300' : 'text-white')}>{s.value}</dd>
              <dt className="text-[11px] text-white/60">{s.label}</dt>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

const th = 'h-10 px-2 text-center text-xs font-medium text-white/60'
const td = 'px-2 text-center tabular-nums text-white/80'

function StandingsView({ tournamentId, teamId, teamName }: { tournamentId: string; teamId: string; teamName: string }) {
  const standings = useTournamentStandings(tournamentId)
  const tournament = useTournament(tournamentId)

  return (
    <QueryState
      query={standings}
      isEmpty={(res) => res.data.length === 0}
      empty={<EmptyState title="Sin posiciones" description="Aún no hay tabla de posiciones para este torneo." />}
    >
      {(res) => {
        const table = res.data
        const ownIndex = table.findIndex((s) => s.team_id === teamId)
        const own = table[ownIndex]
        const adjusted = table.some((s) => s.points_adjustment !== 0)
        return (
          <>
            <div>
              <h2 className={pageTitle}>Tabla de Posiciones</h2>
              <p className={pageSubtitle}>
                {tournament.data?.name ? `${tournament.data.name} · ` : ''}
                {table.length} equipos
              </p>
            </div>

            {own && <OwnPosition row={own} name={teamName} position={ownIndex + 1} total={table.length} gap={gapText(table, ownIndex)} />}

            <Card className={cn(glassCard, 'gap-0 py-0 sm:py-0')}>
              <CardContent className="px-0 sm:px-0">
                <Table aria-label={`Clasificación de ${tournament.data?.name ?? 'el torneo'}`} className="text-sm">
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className={cn(th, 'w-12 pl-4 text-left sm:pl-6')}>#</TableHead>
                      <TableHead className={cn(th, 'text-left')}>Equipo</TableHead>
                      <TableHead className={th} title="Partidos jugados">PJ</TableHead>
                      <TableHead className={cn(th, 'hidden sm:table-cell')} title="Ganados">G</TableHead>
                      <TableHead className={cn(th, 'hidden sm:table-cell')} title="Empatados">E</TableHead>
                      <TableHead className={cn(th, 'hidden sm:table-cell')} title="Perdidos">P</TableHead>
                      <TableHead className={cn(th, 'hidden md:table-cell')} title="Goles a favor">GF</TableHead>
                      <TableHead className={cn(th, 'hidden md:table-cell')} title="Goles en contra">GC</TableHead>
                      <TableHead className={th} title="Diferencia de goles">DG</TableHead>
                      <TableHead className={cn(th, 'pr-4 text-white sm:pr-6')} title="Puntos">Pts</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {table.map((s, index) => {
                      const position = index + 1
                      const isOwn = s.team_id === teamId
                      return (
                        <TableRow
                          key={s.team_id}
                          aria-current={isOwn ? 'true' : undefined}
                          className={cn('h-14 border-white/10', isOwn ? 'bg-gol-400/10 shadow-[inset_3px_0_0_#A3FF12] hover:bg-gol-400/15' : 'hover:bg-white/5')}
                        >
                          <TableCell className={cn('pl-4 font-bold tabular-nums sm:pl-6', podium[position] ?? 'text-white/60')}>{position}</TableCell>
                          <TableCell className="px-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar className="size-8 shrink-0 border border-white/15" aria-hidden="true">
                                {s.team_logo && <AvatarImage src={s.team_logo} alt="" className={crestImageClass} />}
                                <AvatarFallback className="bg-slate-800 text-[11px] text-white/80">{initials(s.team_name)}</AvatarFallback>
                              </Avatar>
                              <span className={cn('truncate font-semibold', isOwn ? 'text-gol-200' : 'text-white')}>{s.team_name}</span>
                              {isOwn && <span className="hidden shrink-0 rounded-full bg-gol-400/15 px-2 py-0.5 text-[11px] font-medium text-gol-300 sm:inline">Tu equipo</span>}
                            </div>
                          </TableCell>
                          <TableCell className={td}>{s.matches_played}</TableCell>
                          <TableCell className={cn(td, 'hidden sm:table-cell')}>{s.matches_won}</TableCell>
                          <TableCell className={cn(td, 'hidden sm:table-cell')}>{s.matches_drawn}</TableCell>
                          <TableCell className={cn(td, 'hidden sm:table-cell')}>{s.matches_lost}</TableCell>
                          <TableCell className={cn(td, 'hidden md:table-cell')}>{s.goals_for}</TableCell>
                          <TableCell className={cn(td, 'hidden md:table-cell')}>{s.goals_against}</TableCell>
                          <TableCell className={td}>{signed(s.goal_difference)}</TableCell>
                          <TableCell className="pr-4 text-center text-base font-bold tabular-nums text-white sm:pr-6">
                            {s.points}
                            {s.points_adjustment !== 0 && (
                              <sup className="ml-0.5 text-[10px] font-medium text-white/60" title={s.adjustment_reason ?? 'Ajuste de puntos'}>
                                {signed(s.points_adjustment)}
                              </sup>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                <p className="border-t border-white/10 px-4 py-3 text-[11px] text-white/50 sm:px-6">
                  PJ partidos jugados · G ganados · E empatados · P perdidos · GF goles a favor · GC goles en contra · DG diferencia de goles
                  {adjusted && ' · El número junto a los puntos es un ajuste de la liga'}
                </p>
              </CardContent>
            </Card>
          </>
        )
      }}
    </QueryState>
  )
}
