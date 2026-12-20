import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Pause, Play, Trophy, Users } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initials } from '@/features/leagues/leagues-page'
import type { League } from '@/features/leagues/types'

import { useTeamsByLeague, useTournamentsByLeague } from '../api'
import { tournamentStatus } from '../format'

/** Page size used to count teams: the list endpoint returns no total. */
const TEAMS_LIMIT = 100
/** Time each league stays on screen while the carousel plays. */
const AUTOPLAY_MS = 6000

const css = `
@keyframes zg-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.zg-fill{transform-origin:left;animation:zg-fill ${AUTOPLAY_MS}ms linear both}
`

const arrowBtn =
  'flex size-11 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900/90 text-white backdrop-blur transition-colors hover:border-gol-400/60 hover:text-gol-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

/**
 * One league at a time, full width, no clipped neighbours. Plays on its own
 * (paused on hover, keyboard focus, a hidden tab, reduced motion or by the
 * user), with side arrows, dots and touch swipe.
 */
export function LeagueCarousel({ leagues }: { leagues: League[] }) {
  const [current, setCurrent] = useState(0)
  const [userPaused, setUserPaused] = useState(prefersReducedMotion)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const swipeX = useRef<number | null>(null)

  const count = leagues.length
  // The list can shrink after a refetch; never point past its end.
  const index = Math.min(current, Math.max(count - 1, 0))
  const many = count > 1
  const playing = many && !userPaused && !hovered && !focused

  const go = (i: number) => setCurrent((i + count) % count)

  useEffect(() => {
    if (!playing) return
    const id = window.setTimeout(() => {
      if (document.visibilityState !== 'hidden') setCurrent((c) => (Math.min(c, count - 1) + 1) % count)
    }, AUTOPLAY_MS)
    return () => window.clearTimeout(id)
  }, [playing, index, count])

  return (
    <div
      role="region"
      aria-roledescription="carrusel"
      aria-label="Ligas disponibles"
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
    >
      <style>{css}</style>
      <div className="mb-3 flex items-end justify-between gap-4 md:px-16">
        <div>
          <h2 className="font-display text-lg font-bold text-white md:text-xl">Ligas disponibles</h2>
          <p className="text-xs text-slate-400 md:text-sm">{count === 1 ? '1 liga activa' : `${count} ligas activas`}</p>
        </div>
        {many && (
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            aria-label={userPaused ? 'Reanudar el carrusel' : 'Pausar el carrusel'}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-800 px-3 text-xs text-slate-400 transition-colors hover:border-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400"
          >
            {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline">{userPaused ? 'Reanudar' : 'Pausar'}</span>
          </button>
        )}
      </div>

      <div className="relative md:px-16">
        <div
          className="overflow-hidden rounded-[26px]"
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') swipeX.current = e.clientX
          }}
          onPointerUp={(e) => {
            if (swipeX.current === null) return
            const dx = e.clientX - swipeX.current
            swipeX.current = null
            if (many && Math.abs(dx) > 48) go(index + (dx < 0 ? 1 : -1))
          }}
          onPointerCancel={() => (swipeX.current = null)}
        >
          <div
            className="flex transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(-${index * 100}%)` }}
            aria-live={playing ? 'off' : 'polite'}
          >
            {leagues.map((league, i) => (
              <div
                key={league.id}
                role="group"
                aria-roledescription="liga"
                aria-label={`${i + 1} de ${count}: ${league.name}`}
                inert={i !== index}
                className="w-full shrink-0"
              >
                <LeagueSlide league={league} isCurrent={i === index} />
              </div>
            ))}
          </div>
        </div>

        {many && (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Liga anterior" className={`${arrowBtn} absolute left-0 top-1/2 hidden -translate-y-1/2 md:flex`}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Siguiente liga" className={`${arrowBtn} absolute right-0 top-1/2 hidden -translate-y-1/2 md:flex`}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {many && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(index - 1)} aria-label="Liga anterior" className={`${arrowBtn} size-10 md:hidden`}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2">
            {leagues.map((league, i) => (
              <button
                type="button"
                key={league.id}
                onClick={() => go(i)}
                aria-label={`Ir a ${league.name}`}
                aria-current={i === index ? 'true' : undefined}
                className="group flex h-6 items-center focus-visible:outline-none"
              >
                <span
                  className={`relative block h-1.5 overflow-hidden rounded-full transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-gol-400 motion-reduce:transition-none ${
                    i === index ? 'w-10 bg-slate-700' : 'w-1.5 bg-slate-600 group-hover:bg-slate-400'
                  }`}
                >
                  {i === index && (
                    <span key={`${index}-${playing}`} className={`absolute inset-0 rounded-full bg-gol-400 ${playing ? 'zg-fill' : ''}`} />
                  )}
                </span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(index + 1)} aria-label="Siguiente liga" className={`${arrowBtn} size-10 md:hidden`}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Full-width slide. Team count and tournaments are fetched only for the
 * slide in view (`isCurrent`), so the home never fires requests for every
 * league at once.
 */
function LeagueSlide({ league, isCurrent }: { league: League; isCurrent: boolean }) {
  const teams = useTeamsByLeague(isCurrent ? league.id : undefined)
  const tournaments = useTournamentsByLeague(isCurrent ? league.id : undefined)

  // The teams endpoint returns no total: a full page means "at least that many".
  const teamsCount = teams.data
    ? (teams.data.page.total ?? (teams.data.data.length >= TEAMS_LIMIT ? `${TEAMS_LIMIT}+` : teams.data.data.length))
    : null
  const running = tournaments.data?.data.find((t) => tournamentStatus(t.start_date, t.end_date) === 'En Curso')

  return (
    <article className="relative grid gap-4 overflow-hidden [@media(max-height:640px)]:gap-3 rounded-[26px] border border-slate-800 bg-slate-900 p-5 md:min-h-[250px] md:grid-cols-[1.25fr_1fr] md:grid-rows-[1fr_auto] md:gap-x-10 md:gap-y-5 md:p-8">
      <div aria-hidden="true" className="gol-stripes absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
      <div aria-hidden="true" className="absolute -right-24 -top-24 size-80 rounded-full bg-gol-400/10 blur-3xl" />

      <div className="relative flex min-w-0 flex-col justify-end gap-3 md:gap-4">
        <div className="flex items-center gap-3 md:gap-4">
          <Avatar className="size-14 shrink-0 rounded-2xl border border-slate-700 shadow-lg md:size-16">
            {league.logo && <AvatarImage src={league.logo} alt="" className="object-cover" />}
            <AvatarFallback className="rounded-2xl gol-gradient font-display text-lg font-extrabold text-slate-950 md:text-xl" aria-hidden="true">
              {initials(league.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <span className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-gol-400/30 bg-gol-400/10 px-2 py-px text-[11px] font-medium text-gol-300">
              <span className="size-1.5 rounded-full bg-gol-400" aria-hidden="true" />
              Activa
            </span>
            <h3 className="line-clamp-2 font-display text-xl font-extrabold leading-tight tracking-[-0.02em] text-white md:text-3xl">
              {league.name}
            </h3>
          </div>
        </div>
        {league.description && <p className="line-clamp-1 text-sm text-slate-400 md:line-clamp-2 [@media(max-height:640px)]:hidden">{league.description}</p>}
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-slate-500" aria-hidden="true" />
            <dt className="text-slate-400">Equipos</dt>
            <dd className="tabular font-bold text-white">{teams.isError ? '—' : (teamsCount ?? '…')}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-slate-500" aria-hidden="true" />
            <dt className="text-slate-400">Torneos</dt>
            <dd className="tabular font-bold text-white">{tournaments.isError ? '—' : (tournaments.data?.data.length ?? '…')}</dd>
          </div>
        </dl>
      </div>

      <div className="relative flex items-center md:row-span-2">
        <RunningTournament
          loading={isCurrent && tournaments.isPending}
          failed={tournaments.isError}
          running={running ? { name: running.name, start: running.start_date, end: running.end_date } : null}
        />
      </div>

      <Link
        to={`/liga/${league.slug}`}
        className="group relative inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gol-400 px-6 text-sm font-semibold text-slate-950 transition-colors hover:bg-gol-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 md:col-start-1 md:row-start-2 md:h-12 md:w-fit"
      >
        Ver liga<span className="sr-only">: {league.name}</span>
        <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </article>
  )
}

const dateFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function RunningTournament({ loading, failed, running }: { loading: boolean; failed: boolean; running: { name: string; start: string; end: string } | null }) {
  // Read once per mount: the progress bar does not need to tick.
  const [now] = useState(() => Date.now())
  const box = 'w-full rounded-2xl border border-slate-800 bg-slate-950/60 p-4 backdrop-blur md:p-5'
  if (loading) return <div className={`${box} h-[108px] animate-pulse md:h-[128px]`} aria-label="Cargando torneo" />
  if (failed || !running) {
    return (
      <div className={`${box} flex items-center gap-3 text-sm text-slate-500`}>
        <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
        {failed ? 'No se pudo cargar el torneo' : 'Sin torneo en curso por ahora'}
      </div>
    )
  }
  const start = Date.parse(running.start.slice(0, 10))
  const end = Date.parse(running.end.slice(0, 10))
  const pct = end > start ? Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)) : 0
  return (
    <div className={box}>
      <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-gol-300">
        <span className="size-1.5 animate-pulse rounded-full bg-gol-400 motion-reduce:animate-none" aria-hidden="true" />
        Torneo en curso
      </p>
      <p className="mt-1.5 truncate font-display text-lg font-bold text-white md:text-xl" title={running.name}>{running.name}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800 md:mt-4 [@media(max-height:640px)]:hidden" aria-hidden="true">
        <div className="h-full rounded-full gol-gradient" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 flex justify-between text-xs text-slate-500 [@media(max-height:640px)]:hidden">
        <span>{dateFmt.format(start)}</span>
        <span>{dateFmt.format(end)}</span>
      </p>
    </div>
  )
}
