import { AlertCircle, Lock } from 'lucide-react'

/** "Registro de Jugadores Cerrado" banner of the original Jugadores tab. */
export function RegistrationClosedBanner() {
  return (
    <div className="border-2 border-red-400/50 rounded-xl p-4 backdrop-blur-xl bg-red-500/20 shadow-xl">
      <div className="flex items-start">
        <Lock className="w-6 h-6 mr-3 mt-0.5 text-red-300 flex-shrink-0" aria-hidden="true" />
        <div className="flex-1">
          <h3 className="font-bold text-white drop-shadow-lg text-base sm:text-lg">Registro de Jugadores Cerrado</h3>
          <p className="text-sm mt-2 text-white/90 drop-shadow">
            La liga ha cerrado el periodo de registro de jugadores para este torneo. Si necesitas registrar un jugador debido a una
            lesión u otra circunstancia excepcional, puedes solicitar una aprobación especial más abajo.
          </p>
        </div>
      </div>
    </div>
  )
}

interface LimitBannerProps {
  /** "jugadores" / "cuerpo técnico". */
  title: string
  /** Sentence of the at-limit state, e.g. "Has registrado el máximo de 5 jugadores permitidos para este torneo." */
  atLimitText: string
  used: number
  max: number
  noun: string
}

/** Roster capacity: a meter of used vs allowed places, red once the limit is reached. */
export function LimitBanner({ title, atLimitText, used, max, noun }: LimitBannerProps) {
  const remaining = max - used
  const atLimit = remaining <= 0
  const pct = Math.min(100, max > 0 ? (used / max) * 100 : 100)
  return (
    <div className={`rounded-xl border p-4 ${atLimit ? 'border-red-400/40 bg-red-500/10' : 'border-white/15 bg-white/5'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <AlertCircle className={`size-4 ${atLimit ? 'text-red-300' : 'text-white/60'}`} aria-hidden="true" />
          {atLimit ? `${title} alcanzado` : title}
        </h3>
        <p className="text-sm tabular-nums text-white">
          <span className="font-bold">{used}</span>
          <span className="text-white/60"> de {max}</span>
        </p>
      </div>
      <div
        role="meter"
        aria-label={`${noun} registrados`}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={used}
        className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
      >
        <div className={`h-full rounded-full ${atLimit ? 'bg-red-400' : 'bg-[#62a000]'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-white/70">
        {atLimit
          ? atLimitText
          : `Tienes ${remaining} ${remaining === 1 ? 'espacio disponible' : 'espacios disponibles'} de ${max} ${noun} permitidos.`}
      </p>
    </div>
  )
}
