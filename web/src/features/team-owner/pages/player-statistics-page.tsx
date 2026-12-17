import { useMemo } from 'react'
import { Clock, Handshake, Target, Users } from 'lucide-react'

import { QueryState, EmptyState } from '@/components/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

import { useTeamPlayerStats, useTeamStats } from '../api'
import { StatTile } from '../components/stat-tile'
import { glassCard, pageSubtitle, pageTitle } from '../glass'
import type { TeamPlayerStats } from '../types'
import { initials } from '../utils'

type StatKey = keyof Pick<TeamPlayerStats, 'matches_played' | 'goals' | 'assists' | 'yellow_cards' | 'red_cards' | 'minutes_played'>

const columns: { key: StatKey; label: string; title: string }[] = [
  { key: 'matches_played', label: 'PJ', title: 'Partidos jugados' },
  { key: 'goals', label: 'Goles', title: 'Goles' },
  { key: 'assists', label: 'Asist.', title: 'Asistencias' },
  { key: 'yellow_cards', label: 'TA', title: 'Tarjetas amarillas' },
  { key: 'red_cards', label: 'TR', title: 'Tarjetas rojas' },
  { key: 'minutes_played', label: 'Min.', title: 'Minutos jugados' },
]

function PlayerAvatar({ player, className }: { player: TeamPlayerStats; className?: string }) {
  return (
    <Avatar className={cn('size-9 shrink-0 border border-white/15', className)}>
      {player.photo && <AvatarImage src={player.photo} alt={player.name} className="object-cover" />}
      <AvatarFallback className="bg-slate-800 text-xs font-semibold text-white/80">{initials(player.name)}</AvatarFallback>
    </Avatar>
  )
}

/** Zeros recede so the numbers that matter stand out. */
function statClass(key: StatKey, value: number) {
  if (value === 0) return 'text-white/35'
  return key === 'goals' ? 'font-bold text-white' : 'text-white/90'
}

const leaderSpecs: { key: StatKey; title: string; unit: [string, string]; Icon: typeof Target }[] = [
  { key: 'goals', title: 'Máximo goleador', unit: ['gol', 'goles'], Icon: Target },
  { key: 'assists', title: 'Más asistencias', unit: ['asistencia', 'asistencias'], Icon: Handshake },
  { key: 'minutes_played', title: 'Más minutos', unit: ['minuto', 'minutos'], Icon: Clock },
]

/** The player leading each category; categories nobody has scored in yet are skipped. */
function Leaders({ players }: { players: TeamPlayerStats[] }) {
  const leaders = leaderSpecs
    .map((spec) => {
      const best = players.reduce<TeamPlayerStats | undefined>((top, p) => (p[spec.key] > (top?.[spec.key] ?? 0) ? p : top), undefined)
      return best ? { ...spec, player: best, value: best[spec.key] } : null
    })
    .filter((l) => l !== null)
  if (leaders.length === 0) return null
  return (
    <section aria-labelledby="leaders-title">
      <h3 id="leaders-title" className="mb-3 text-sm font-semibold text-white">
        Líderes del equipo
      </h3>
      <ul className="grid gap-3 sm:grid-cols-3">
        {leaders.map(({ key, title, unit, Icon, player, value }) => (
          <li key={key} className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-3">
            <PlayerAvatar player={player} className="size-11" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs text-white/60">
                <Icon className="size-3.5" aria-hidden="true" />
                {title}
              </p>
              <p className="truncate text-sm font-semibold text-white">{player.name}</p>
              <p className="text-xs text-white/70">
                <span className="font-semibold tabular-nums text-white">{value}</span> {value === 1 ? unit[0] : unit[1]}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Desktop: one row per player with every stat column. */
function SquadTable({ players }: { players: TeamPlayerStats[] }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <Table>
        <TableHeader>
          <TableRow className="border-white/10 hover:bg-transparent">
            <TableHead className="text-white/60">Jugador</TableHead>
            <TableHead className="text-center text-white/60">Posición</TableHead>
            <TableHead className="text-center text-white/60">Número</TableHead>
            {columns.map((c) => (
              <TableHead key={c.key} className="text-center text-white/60" title={c.title}>
                {c.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {players.map((player) => (
            <TableRow key={player.player_id} className="border-white/10 hover:bg-white/5">
              <TableCell>
                <div className="flex items-center gap-3">
                  <PlayerAvatar player={player} />
                  <p className="font-medium text-white">{player.name}</p>
                </div>
              </TableCell>
              <TableCell className="text-center text-white/70">{player.position}</TableCell>
              <TableCell className="text-center">
                <span className="inline-flex min-w-9 justify-center rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                  #{player.jersey_number}
                </span>
              </TableCell>
              {columns.map((c) => (
                <TableCell key={c.key} className={cn('text-center tabular-nums', statClass(c.key, player[c.key]))}>
                  {player[c.key]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/** Phones: one card per player, stats in a compact row (no sideways scrolling). */
function SquadList({ players }: { players: TeamPlayerStats[] }) {
  return (
    <ul className="space-y-2 md:hidden" aria-label="Plantilla">
      {players.map((player) => (
        <li key={player.player_id} className="rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-3">
            <PlayerAvatar player={player} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{player.name}</p>
              <p className="text-xs text-white/60">{player.position}</p>
            </div>
            <span className="rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">#{player.jersey_number}</span>
          </div>
          <dl className="mt-3 grid grid-cols-6 gap-1 text-center">
            {columns.map((c) => (
              <div key={c.key}>
                <dt className="text-[10px] text-white/50" title={c.title}>
                  {c.label}
                </dt>
                <dd className={cn('text-sm tabular-nums', statClass(c.key, player[c.key]))}>{player[c.key]}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  )
}

export function PlayerStatisticsPage({ teamId }: { teamId: string }) {
  const players = useTeamPlayerStats(teamId)
  const stats = useTeamStats(teamId)

  // Most goals first; ties keep the jersey order so the table is stable.
  const playersWithStats = useMemo(
    () => [...(players.data?.data ?? [])].sort((a, b) => b.goals - a.goals || a.jersey_number - b.jersey_number),
    [players.data],
  )

  const totals = stats.data?.data[0]

  return (
    <div className="space-y-6">
      <div>
        <h2 className={pageTitle}>Estadísticas de Jugadores</h2>
        <p className={pageSubtitle}>Rendimiento individual de cada jugador del equipo.</p>
      </div>

      {stats.isError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-300/30 bg-red-500/20 text-white p-3 text-sm">
          <span>No se pudieron cargar las estadísticas del equipo.</span>
          <Button variant="outline" size="sm" className="backdrop-blur-md bg-white/10 border-white/30 text-white hover:bg-white/20" onClick={() => void stats.refetch()}>
            Reintentar
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Jugadores" value={playersWithStats.length} />
        <StatTile label="Goles Totales" value={totals?.goals_for ?? 0} />
        <StatTile label="Tarjetas Amarillas" value={totals?.yellow_cards ?? 0} />
        <StatTile label="Tarjetas Rojas" value={totals?.red_cards ?? 0} />
      </div>

      <Leaders players={playersWithStats} />

      <Card className={glassCard}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Users className="size-5" aria-hidden="true" />
            Plantilla
          </CardTitle>
          <CardDescription className="text-white/70">Jugadores registrados en el equipo, ordenados por goles</CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState
            query={players}
            isEmpty={(res) => res.data.length === 0}
            empty={
              <EmptyState
                title="Sin jugadores registrados"
                description="Los jugadores y sus estadísticas aparecerán aquí cuando se registren en el equipo"
              />
            }
          >
            {() => (
              <>
                <SquadTable players={playersWithStats} />
                <SquadList players={playersWithStats} />
              </>
            )}
          </QueryState>
        </CardContent>
      </Card>
    </div>
  )
}
