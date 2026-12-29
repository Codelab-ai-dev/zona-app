import { useMemo, useState } from 'react'
import { useParams } from 'react-router'

import { EmptyState, QueryState } from '@/components/states'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useLeagueBySlug } from '@/features/leagues/api'

import { useDiscipline, useStandings, useTeamsByLeague, useTopScorers, useTournament, useTournamentMatches } from '../api'
import { formatDate, tournamentLayout, tournamentStatus, type TournamentLayout } from '../format'
import { GroupsTab } from './groups-tab'
import { MatchesTab } from './matches-tab'
import type { TeamLookup } from './match-list'
import { PlayoffBracket } from './playoff-bracket'
import { RoundsTab } from './rounds-tab'
import { TeamsTab } from './teams-tab'
import { Crest, HeroStats, PageHero, PublicPage } from './public-shell'
import { SponsorsStrip } from './sponsors-strip'
import { StatusPill } from './status-pill'
import { DisciplineTable, StandingsTable, TopScorersTable } from './stats-tables'

const GOLEADORES = { value: 'top-scorers', label: 'Goleadores' }
const DISCIPLINA = { value: 'discipline', label: 'Disciplina' }
const TABS: Record<TournamentLayout, Array<{ value: string; label: string }>> = {
  league: [{ value: 'standings', label: 'Posiciones' }, { value: 'matches', label: 'Partidos' }, { value: 'rounds', label: 'Jornadas' }, { value: 'teams', label: 'Equipos' }, GOLEADORES, DISCIPLINA],
  group_knockout: [{ value: 'groups', label: 'Grupos' }, { value: 'knockout', label: 'Eliminación' }, { value: 'matches', label: 'Partidos' }, { value: 'teams', label: 'Equipos' }, GOLEADORES, DISCIPLINA],
  knockout: [{ value: 'knockout', label: 'Eliminación' }, { value: 'matches', label: 'Partidos' }, { value: 'teams', label: 'Equipos' }, GOLEADORES, DISCIPLINA],
}

export function TournamentDetailPage() {
  const { slug, tournamentId } = useParams<{ slug: string; tournamentId: string }>()
  const [chosenTab, setActiveTab] = useState<string>()

  const league = useLeagueBySlug(slug ?? '')
  const tournament = useTournament(tournamentId)
  const standings = useStandings(tournamentId)
  const matches = useTournamentMatches(tournamentId)
  const topScorers = useTopScorers(tournamentId)
  const discipline = useDiscipline(tournamentId)
  const leagueTeams = useTeamsByLeague(tournament.data?.league_id)

  // Match payloads only carry team ids; standings list every team of the tournament.
  const teams = useMemo<TeamLookup>(() => {
    const map: TeamLookup = new Map()
    for (const tm of leagueTeams.data?.data ?? []) {
      if (tm.tournament_id === tournamentId) map.set(tm.id, { name: tm.name, logo: tm.logo })
    }
    for (const s of standings.data?.data ?? []) map.set(s.team_id, { name: s.team_name, logo: s.team_logo })
    return map
  }, [standings.data, leagueTeams.data, tournamentId])
  const t = tournament.data
  const layout = tournamentLayout(t?.tournament_format)
  const tabs = TABS[layout]
  const activeTab = chosenTab && tabs.some((x) => x.value === chosenTab) ? chosenTab : (tabs[0]?.value ?? 'standings')
  const lg = league.data
  const played = matches.data?.data.filter((m) => m.status === 'finished') ?? []
  const goals = played.reduce((n, m) => n + m.home_score + m.away_score, 0)

  return (
    <PublicPage trail={[{ to: `/liga/${slug}`, label: lg?.name ?? 'Liga' }]}>
      <PageHero
        crest={<Crest name={lg?.name ?? 'Liga'} logo={lg?.logo} className="size-16 rounded-2xl md:size-20" />}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <span>{lg?.name ?? 'Liga'}</span>
            {t && <StatusPill status={tournamentStatus(t.start_date, t.end_date)} />}
          </span>
        }
        title={t?.name ?? 'Torneo'}
        aside={
          <HeroStats
            items={[
              { label: 'Equipos', value: teams.size },
              { label: 'Jugados', value: matches.data ? `${played.length}/${matches.data.data.length}` : '–' },
              { label: 'Goles', value: matches.data ? goals : '–' },
            ]}
          />
        }
      >
        {t && (
          <p>
            {formatDate(t.start_date)} - {formatDate(t.end_date)}
          </p>
        )}
        {tournament.isError && <p role="alert" className="mt-2 text-sm text-red-400">No se pudo cargar el torneo.</p>}
      </PageHero>

      {t && (
        <div className="mt-5 md:mt-7">
          <SponsorsStrip leagueId={t.league_id} tournamentId={t.id} />
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-5 w-full gap-5 md:mt-7">
        <div className="sticky top-14 z-20 -mx-4 bg-slate-950/85 px-4 py-2 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:px-0">
          <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((x) => (
              <TabsTrigger
                key={x.value}
                value={x.value}
                className="h-9 flex-none shrink-0 rounded-xl px-4 text-sm font-medium text-slate-400 transition-colors hover:text-white data-[state=active]:bg-gol-400 data-[state=active]:font-semibold data-[state=active]:text-slate-950 data-[state=active]:shadow-none sm:flex-1"
              >
                {x.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="standings" className="min-h-[300px]">
          <QueryState query={standings} loadingLabel="Cargando tabla…" isEmpty={(res) => res.data.length === 0} empty={<EmptyState title="Aún no hay tabla de posiciones" />}>
            {(res) => <StandingsTable standings={res.data} />}
          </QueryState>
        </TabsContent>

        <TabsContent value="groups" className="min-h-[300px]">
          <QueryState query={standings} loadingLabel="Cargando grupos…" isEmpty={(res) => res.data.length === 0} empty={<EmptyState title="Aún no hay grupos" />}>
            {(res) => <GroupsTab standings={res.data} teams={leagueTeams.data?.data ?? []} advancing={t?.teams_advancing_per_group} />}
          </QueryState>
        </TabsContent>

        <TabsContent value="knockout" className="min-h-[300px]">
          <QueryState query={matches} loadingLabel="Cargando eliminatoria…" isEmpty={(res) => !res.data.some((m) => m.phase === 'playoffs')} empty={<EmptyState title="Aún no hay llaves de eliminación" description="Las llaves aparecerán cuando se publiquen" />}>
            {(res) => <PlayoffBracket matches={res.data} teams={teams} />}
          </QueryState>
        </TabsContent>

        <TabsContent value="matches" className="min-h-[300px]">
          <QueryState query={matches} loadingLabel="Cargando partidos…" isEmpty={(res) => res.data.length === 0} empty={<EmptyState title="No hay partidos" />}>
            {(res) => <MatchesTab matches={res.data} teams={teams} />}
          </QueryState>
        </TabsContent>

        <TabsContent value="rounds" className="min-h-[300px]">
          <QueryState query={matches} loadingLabel="Cargando jornadas…" isEmpty={(res) => res.data.length === 0} empty={<EmptyState title="Aún no hay jornadas publicadas" />}>
            {(res) => <RoundsTab matches={res.data} teams={teams} />}
          </QueryState>
        </TabsContent>

        <TabsContent value="teams" className="min-h-[300px]">
          {teams.size === 0 ? <EmptyState title="Aún no hay equipos en este torneo" /> : <TeamsTab teams={teams} />}
        </TabsContent>

        <TabsContent value="top-scorers" className="min-h-[300px]">
          <QueryState query={topScorers} loadingLabel="Cargando goleadores…" isEmpty={(res) => res.data.length === 0} empty={<EmptyState title="Aún no hay goleadores" />}>
            {(res) => <TopScorersTable scorers={res.data} />}
          </QueryState>
        </TabsContent>

        <TabsContent value="discipline" className="min-h-[300px]">
          <QueryState query={discipline} loadingLabel="Cargando disciplina…" isEmpty={(res) => res.data.length === 0} empty={<EmptyState title="Sin tarjetas registradas" />}>
            {(res) => <DisciplineTable rows={res.data} />}
          </QueryState>
        </TabsContent>
      </Tabs>
    </PublicPage>
  )
}
