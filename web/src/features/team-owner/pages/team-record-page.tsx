import { BarChart3, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'

import { QueryState } from '@/components/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer } from '@/components/ui/chart'

import { useTeamMatches, useTeamStats } from '../api'
import { StatTile } from '../components/stat-tile'
import { glassCard } from '../glass'
import { useTeamNames } from '../team-names'
import type { Match, TeamStats } from '../types'

/*
 * Chart colors, validated for the dark card surface (lightness band, CVD and
 * normal-vision separation, 3:1 contrast). The brand lime #A3FF12 is too light
 * for marks, so wins use a darker step of the same green. Draws are the
 * neutral midpoint between win and loss.
 */
const COLOR = {
  win: '#62a000',
  draw: '#7c8799',
  loss: '#eb6263',
  goalsFor: '#62a000',
  goalsAgainst: '#338ced',
  points: '#62a000',
} as const

const axisTick = { fill: '#94a3b8', fontSize: 11 }
const gridStroke = 'rgb(255 255 255 / 0.08)'

/** One finished match from the team's point of view, in date order. */
type MatchPoint = {
  key: string
  label: string
  rival: string
  goalsFor: number
  goalsAgainst: number
  points: number
  cumulative: number
}

function matchPoints(matches: Match[], teamId: string, nameOf: (id: string) => string | undefined): MatchPoint[] {
  let total = 0
  return matches
    .filter((m) => m.is_published && m.status === 'finished')
    .sort((a, b) => a.match_date.localeCompare(b.match_date))
    .map((m, i) => {
      const home = m.home_team_id === teamId
      const goalsFor = home ? m.home_score : m.away_score
      const goalsAgainst = home ? m.away_score : m.home_score
      const points = goalsFor > goalsAgainst ? 3 : goalsFor === goalsAgainst ? 1 : 0
      total += points
      const rivalId = home ? m.away_team_id : m.home_team_id
      const rival = (home ? m.away_team?.name : m.home_team?.name) ?? nameOf(rivalId) ?? 'Rival'
      return { key: m.id, label: m.round ? `J${m.round}` : `P${i + 1}`, rival, goalsFor, goalsAgainst, points, cumulative: total }
    })
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-white/60">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function LegendItem({ color, label, value }: { color: string; label: string; value?: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5 text-xs text-white/80">
      <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
      {label}
      {value !== undefined && <span className="font-semibold tabular-nums text-white">{value}</span>}
    </li>
  )
}

/** Won / drawn / lost as one bar: part of the matches played. */
function ResultsBar({ stat }: { stat: TeamStats }) {
  const parts = [
    { label: 'Ganados', value: stat.matches_won, color: COLOR.win },
    { label: 'Empatados', value: stat.matches_drawn, color: COLOR.draw },
    { label: 'Perdidos', value: stat.matches_lost, color: COLOR.loss },
  ]
  const total = parts.reduce((s, p) => s + p.value, 0)
  return (
    <div>
      {total > 0 ? (
        <div
          role="img"
          aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}
          className="flex h-8 w-full gap-0.5 overflow-hidden rounded-md"
        >
          {parts
            .filter((p) => p.value > 0)
            .map((p) => (
              <div
                key={p.label}
                title={`${p.label}: ${p.value}`}
                className="flex min-w-6 items-center justify-center text-xs font-semibold text-white first:rounded-l-md last:rounded-r-md"
                style={{ flexGrow: p.value, flexBasis: 0, backgroundColor: p.color }}
              >
                {p.value}
              </div>
            ))}
        </div>
      ) : (
        <div className="h-8 rounded-md border border-dashed border-white/20" aria-hidden="true" />
      )}
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {parts.map((p) => (
          <LegendItem key={p.label} color={p.color} label={p.label} value={p.value} />
        ))}
      </ul>
    </div>
  )
}

/** Goals for vs against as two horizontal bars on one scale. */
function GoalsBars({ stat }: { stat: TeamStats }) {
  const rows = [
    { label: 'A Favor', value: stat.goals_for, color: COLOR.goalsFor },
    { label: 'En Contra', value: stat.goals_against, color: COLOR.goalsAgainst },
  ]
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <dl className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3">
          <dt className="text-xs text-white/80">{r.label}</dt>
          <div className="h-4 overflow-hidden rounded-r-[4px]" aria-hidden="true">
            <div className="h-full rounded-r-[4px]" style={{ width: `${(r.value / max) * 100}%`, backgroundColor: r.color }} />
          </div>
          <dd className="text-right text-sm font-semibold tabular-nums text-white">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function MatchTooltip({ active, payload }: TooltipProps<number, string>) {
  const point = payload?.[0]?.payload as MatchPoint | undefined
  if (!active || !point) return null
  const outcome = point.points === 3 ? 'Victoria' : point.points === 1 ? 'Empate' : 'Derrota'
  return (
    <div className="rounded-lg border border-white/15 bg-slate-900/95 px-3 py-2 text-xs text-white shadow-xl">
      <p className="font-semibold">
        {point.label.startsWith('J') ? `Jornada ${point.label.slice(1)}` : `Partido ${point.label.slice(1)}`} · vs {point.rival}
      </p>
      <p className="mt-1 text-white/70">
        {point.goalsFor}-{point.goalsAgainst} · {outcome}
      </p>
      <p className="text-white/70">{point.cumulative} pts acumulados</p>
    </div>
  )
}

/** Per-match charts: goals for/against and the running points total. */
function MatchCharts({ teamId }: { teamId: string }) {
  const matches = useTeamMatches(teamId)
  const nameOf = useTeamNames(teamId)
  return (
    <QueryState query={matches}>
      {(res) => {
        const points = matchPoints(res.data, teamId, nameOf)
        if (points.length === 0) {
          return <p className="text-sm text-white/60">Las gráficas por partido aparecen cuando el equipo juegue su primer partido.</p>
        }
        return (
          <div className="space-y-6">
            <Section title="Goles por partido" description="Toca o pasa el cursor sobre una jornada para ver el rival y el marcador">
              <ul className="mb-2 flex gap-4">
                <LegendItem color={COLOR.goalsFor} label="A favor" />
                <LegendItem color={COLOR.goalsAgainst} label="En contra" />
              </ul>
              <ChartContainer config={{}} className="aspect-auto h-56 w-full">
                <BarChart data={points} barGap={2} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                  <CartesianGrid vertical={false} stroke={gridStroke} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} />
                  <Tooltip content={<MatchTooltip />} cursor={{ fill: 'rgb(255 255 255 / 0.06)' }} />
                  <Bar dataKey="goalsFor" name="A favor" fill={COLOR.goalsFor} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Bar dataKey="goalsAgainst" name="En contra" fill={COLOR.goalsAgainst} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ChartContainer>
            </Section>

            <Section title="Puntos acumulados" description="Suma de puntos partido a partido (3 por victoria, 1 por empate), sin ajustes de la liga">
              <ChartContainer config={{}} className="aspect-auto h-48 w-full">
                <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                  <CartesianGrid vertical={false} stroke={gridStroke} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} padding={{ left: 16, right: 16 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} />
                  <Tooltip content={<MatchTooltip />} cursor={{ stroke: 'rgb(255 255 255 / 0.25)' }} />
                  <Line
                    type="linear"
                    dataKey="cumulative"
                    name="Puntos"
                    stroke={COLOR.points}
                    strokeWidth={2}
                    dot={{ r: 5, fill: COLOR.points, stroke: '#1e2433', strokeWidth: 2 }}
                    activeDot={{ r: 6, stroke: '#1e2433', strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ChartContainer>
            </Section>

            <details className="group rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <summary className="cursor-pointer text-xs font-medium text-white/80 hover:text-white">Ver como tabla</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs text-white/80">
                  <thead className="text-white/60">
                    <tr>
                      <th className="py-1 pr-3 font-medium">Partido</th>
                      <th className="py-1 pr-3 font-medium">Rival</th>
                      <th className="py-1 pr-3 text-right font-medium">A favor</th>
                      <th className="py-1 pr-3 text-right font-medium">En contra</th>
                      <th className="py-1 text-right font-medium">Pts acumulados</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.key} className="border-t border-white/10">
                        <td className="py-1 pr-3">{p.label}</td>
                        <td className="py-1 pr-3">{p.rival}</td>
                        <td className="py-1 pr-3 text-right tabular-nums">{p.goalsFor}</td>
                        <td className="py-1 pr-3 text-right tabular-nums">{p.goalsAgainst}</td>
                        <td className="py-1 text-right tabular-nums">{p.cumulative}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        )
      }}
    </QueryState>
  )
}

function RecordCard({ stat, teamId }: { stat: TeamStats; teamId: string }) {
  const played = stat.matches_played
  const winRate = played > 0 ? (stat.matches_won / played) * 100 : 0
  const diff = stat.goal_difference
  const adjustment =
    stat.points_adjustment !== 0 ? `Incluye ajuste de ${stat.points_adjustment > 0 ? '+' : ''}${stat.points_adjustment}` : undefined

  return (
    <div className="space-y-4 md:space-y-6">
      <Card className={glassCard}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white drop-shadow-lg">
            <Trophy className="w-5 h-5" aria-hidden="true" />
            Récord del Equipo
          </CardTitle>
          <CardDescription className="text-white/70 drop-shadow">Estadísticas de la temporada</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Puntos" value={stat.points} hint={adjustment} />
            <StatTile label="Jugados" value={played} />
            <StatTile label="% de Victorias" value={`${winRate.toFixed(0)}%`} />
            <StatTile label="Diferencia de Goles" value={diff > 0 ? `+${diff}` : diff} />
          </div>
          {stat.adjustment_reason && <p className="-mt-3 text-xs text-white/60">Motivo del ajuste: {stat.adjustment_reason}</p>}

          <div className="grid gap-6 md:grid-cols-2">
            <Section title="Resultados" description={`${played} ${played === 1 ? 'partido jugado' : 'partidos jugados'}`}>
              <ResultsBar stat={stat} />
            </Section>
            <Section
              title="Goles"
              description={`Promedio por partido: ${played > 0 ? (stat.goals_for / played).toFixed(2) : '0'} a favor`}
            >
              <GoalsBars stat={stat} />
            </Section>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <StatTile label="Vallas Invictas" value={stat.clean_sheets} />
            <StatTile label="Tarjetas Amarillas" value={stat.yellow_cards} />
            <StatTile label="Tarjetas Rojas" value={stat.red_cards} />
          </div>
        </CardContent>
      </Card>

      <Card className={glassCard}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white drop-shadow-lg">
            <BarChart3 className="w-5 h-5" aria-hidden="true" />
            Partido a Partido
          </CardTitle>
          <CardDescription className="text-white/70 drop-shadow">Partidos finalizados y publicados</CardDescription>
        </CardHeader>
        <CardContent>
          <MatchCharts teamId={teamId} />
        </CardContent>
      </Card>
    </div>
  )
}

/** Estadísticas tab: the season record and per-match charts. */
export function TeamRecordPage({ teamId }: { teamId: string }) {
  const stats = useTeamStats(teamId)
  return (
    <QueryState query={stats} isEmpty={(res) => res.data.length === 0}>
      {(res) => (res.data[0] ? <RecordCard stat={res.data[0]} teamId={teamId} /> : null)}
    </QueryState>
  )
}
