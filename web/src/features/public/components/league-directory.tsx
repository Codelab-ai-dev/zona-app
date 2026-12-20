import { Link, Navigate, useLocation } from 'react-router'
import { LogIn, Trophy } from 'lucide-react'

import { ZonaGolLogo } from '@/components/brand/zona-logo'
import { QueryState } from '@/components/states'
import { useActiveLeagues } from '@/features/leagues/api'
import { useAuth } from '@/lib/auth/auth-context'

import { LeagueCarousel } from './league-carousel'

const css = `
@keyframes zg-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.zg-in{animation:zg-in .45s cubic-bezier(.2,.8,.2,1) both}
@media (prefers-reduced-motion: reduce){.zg-in{animation:none}}
`

export function LeagueDirectory() {
  const leagues = useActiveLeagues()
  const { status } = useAuth()
  const { pathname } = useLocation()
  // Signed-in visitors of the home go straight to their dashboard (never while the session is loading).
  if (pathname === '/' && status === 'authenticated') return <Navigate to="/dashboard" replace />
  const fade = (extra = '') => `zg-in ${extra}`

  return (
    <div className="relative min-h-dvh overflow-hidden bg-slate-950 text-white">
      <style>{css}</style>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-48 left-1/2 h-[560px] w-[960px] -translate-x-1/2 rounded-full bg-gol-400/[0.07] blur-[140px]" />
        <div className="zona-grid absolute inset-x-0 top-0 h-[640px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
      </div>

      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className={`px-4 pt-3 sm:px-6 md:pt-4 lg:px-8 ${fade()}`}>
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <Link to="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400">
              <ZonaGolLogo className="h-8 w-auto md:h-9" />
            </Link>
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                aria-label="Administradores"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gol-400 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-gol-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <LogIn className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Administradores</span>
              </Link>
            </div>
          </div>
        </header>

        <section className="px-4 pb-4 pt-4 sm:px-6 md:pb-6 md:pt-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className={`mb-4 hidden flex-col items-center sm:flex md:mb-5 [@media(max-height:760px)]:!hidden ${fade()}`}>
              <ZonaGolLogo className="max-w-[220px] md:max-w-[260px] [@media(min-height:860px)]:max-w-[320px]" />
            </div>
            <h1 className={`text-balance font-display text-[2rem] font-extrabold leading-[1.05] tracking-[-0.035em] md:text-5xl [@media(min-height:860px)]:md:text-6xl ${fade('[animation-delay:80ms]')}`}>
              Tu liga, <span className="gol-text-gradient">siempre al día</span>.
            </h1>
            <p className={`mx-auto mt-2 max-w-xl text-sm text-slate-400 md:mt-3 md:text-base [@media(max-height:640px)]:hidden ${fade('[animation-delay:160ms]')}`}>
              Calendario, resultados, tabla de posiciones y estadísticas de tu liga de fútbol.
            </p>
          </div>
        </section>

        <section className="flex flex-1 flex-col justify-center px-4 pb-4 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <div className={fade('[animation-delay:240ms]')}>
              <QueryState
                query={leagues}
                loadingLabel="Cargando ligas…"
                isEmpty={(res) => res.data.length === 0}
                empty={<EmptyLeagues />}
              >
                {(res) => <LeagueCarousel leagues={res.data} />}
              </QueryState>
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-900 py-2.5 text-center">
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Zona Gol</p>
        </footer>
      </div>
    </div>
  )
}

function EmptyLeagues() {
  return (
    <div className="py-8 text-center">
      <div className="relative mb-4 inline-block">
        <div className="relative flex size-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900">
          <Trophy className="size-6 text-slate-500" aria-hidden="true" />
        </div>
      </div>
      <h2 className="mb-1 text-base font-bold text-white">No hay ligas disponibles</h2>
      <p className="mx-auto mb-4 max-w-xs text-sm text-slate-400">Las ligas aparecerán aquí cuando estén disponibles</p>
      <Link to="/login" className="inline-flex items-center gap-1.5 min-h-10 rounded-xl bg-gol-400 px-4 text-slate-950 transition-colors hover:bg-gol-300">
        <LogIn className="size-3.5" aria-hidden="true" />
        <span className="text-xs font-medium">Acceder al Panel</span>
      </Link>
    </div>
  )
}
