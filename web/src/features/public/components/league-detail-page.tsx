import { ArrowRight, Shield, Swords, Trophy } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { EmptyState, QueryState } from '@/components/states'
import { useLeagueBySlug } from '@/features/leagues/api'
import type { Tournament, TournamentFormat } from '@/features/leagues/types'

import { useStandings, useTournamentMatches, useTournamentsByLeague } from '../api'
import { formatDate, tournamentStatus, type TournamentStatus } from '../format'
import { Crest, PageHero, PublicPage, SectionHeading } from './public-shell'
import { SponsorsStrip } from './sponsors-strip'
import { StatusPill } from './status-pill'

const FORMAT_LABEL: Record<TournamentFormat, string> = {
  league: 'Liga',
  knockout: 'Eliminación',
  group_knockout: 'Grupos y eliminación',
}

/** Running tournaments first, then upcoming, then finished (newest first inside each). */
const ORDER: Record<TournamentStatus, number> = { 'En Curso': 0, Próximamente: 1, Finalizado: 2 }

function sortTournaments(list: Tournament[]): Tournament[] {
  return [...list].sort(
    (a, b) =>
      ORDER[tournamentStatus(a.start_date, a.end_date)] - ORDER[tournamentStatus(b.start_date, b.end_date)] ||
      b.start_date.localeCompare(a.start_date),
  )
}

export function LeagueDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const league = useLeagueBySlug(slug ?? '')
  const tournaments = useTournamentsByLeague(league.data?.id)
  const running = tournaments.data?.data.filter((t) => tournamentStatus(t.start_date, t.end_date) === 'En Curso').length

  return (
    <PublicPage trail={league.data ? [{ to: `/liga/${league.data.slug}`, label: league.data.name }] : undefined}>
      {!league.data && <h1 className="sr-only">Liga</h1>}
      <QueryState query={league} loadingLabel="Cargando liga…">
        {(leagueData) => (
          <div className="space-y-8">
            <PageHero
              crest={<Crest name={leagueData.name} logo={leagueData.logo} className="size-16 rounded-2xl shadow-lg md:size-24 md:rounded-3xl" />}
              eyebrow={
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-gol-400" aria-hidden="true" />
                  Liga activa
                </span>
              }
              title={leagueData.name}
              aside={
                tournaments.data && (
                  <dl className="flex gap-3">
                    <div className="flex flex-col-reverse rounded-2xl border border-slate-800 bg-slate-950/60 px-5 py-3 text-center backdrop-blur">
                      <dt className="text-[11px] uppercase tracking-wide text-slate-500">Torneos</dt>
                      <dd className="tabular font-display text-2xl font-bold text-white">{tournaments.data.data.length}</dd>
                    </div>
                    <div className="flex flex-col-reverse rounded-2xl border border-gol-400/30 bg-gol-400/10 px-5 py-3 text-center">
                      <dt className="text-[11px] uppercase tracking-wide text-gol-300/70">En curso</dt>
                      <dd className="tabular font-display text-2xl font-bold text-gol-300">{running}</dd>
                    </div>
                  </dl>
                )
              }
            >
              {leagueData.description && <p className="line-clamp-2 max-w-xl">{leagueData.description}</p>}
            </PageHero>

            <SponsorsStrip leagueId={leagueData.id} />

            <section aria-labelledby="tournaments-title">
              <SectionHeading id="tournaments-title" icon={<Trophy />} count={tournaments.data?.data.length}>
                Torneos
              </SectionHeading>
              <QueryState
                query={tournaments}
                loadingLabel="Cargando torneos…"
                isEmpty={(res) => res.data.length === 0}
                empty={<EmptyState title="Esta liga aún no tiene torneos" description="Los torneos aparecerán aquí cuando se creen" />}
              >
                {(res) => (
                  <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {sortTournaments(res.data).map((t) => (
                      <li key={t.id}>
                        <TournamentCard tournament={t} leagueSlug={leagueData.slug} />
                      </li>
                    ))}
                  </ul>
                )}
              </QueryState>
            </section>
          </div>
        )}
      </QueryState>
    </PublicPage>
  )
}

function TournamentCard({ tournament, leagueSlug }: { tournament: Tournament; leagueSlug: string }) {
  const status = tournamentStatus(tournament.start_date, tournament.end_date)
  // Counts come from the public endpoints (same cache as the tournament page); matches are only the published ones.
  const teamsCount = useStandings(tournament.id).data?.data.length
  const matches = useTournamentMatches(tournament.id).data?.data
  const played = matches?.filter((m) => m.status === 'finished').length ?? 0
  const pct = matches?.length ? Math.round((played / matches.length) * 100) : 0
  const live = status === 'En Curso'

  return (
    <Link
      to={`/liga/${leagueSlug}/torneo/${tournament.id}`}
      className={`group relative flex h-full flex-col overflow-hidden rounded-[22px] border bg-slate-900 p-5 transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 motion-reduce:hover:translate-y-0 ${
        live ? 'border-gol-400/30 hover:border-gol-400/60' : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      {live && <div aria-hidden="true" className="gol-stripes absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />}
      <div className="relative flex flex-1 flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <StatusPill status={status} />
          {tournament.tournament_format && (
            <span className="text-xs text-slate-500">{FORMAT_LABEL[tournament.tournament_format] ?? tournament.tournament_format}</span>
          )}
        </div>
        <h3 className="line-clamp-2 font-display text-xl font-bold text-white">{tournament.name}</h3>
        <p className="mt-1 text-sm text-slate-400">
          {formatDate(tournament.start_date)} - {formatDate(tournament.end_date)}
        </p>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300">
          {teamsCount !== undefined && (
            <span className="flex items-center gap-1.5">
              <Shield className="size-4 text-slate-500" aria-hidden="true" />
              {teamsCount} equipos
            </span>
          )}
          {matches !== undefined && (
            <span className="flex items-center gap-1.5">
              <Swords className="size-4 text-slate-500" aria-hidden="true" />
              {matches.length} partidos
            </span>
          )}
        </div>

        {matches !== undefined && matches.length > 0 && (
          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
              <div className="h-full rounded-full gol-gradient" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">{played} jugados</p>
          </div>
        )}

        <span className="mt-auto flex items-center justify-between pt-5 text-sm font-semibold text-gol-300">
          Ver torneo
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
        </span>
      </div>
    </Link>
  )
}
