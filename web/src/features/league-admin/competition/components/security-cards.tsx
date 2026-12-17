import { KeyRound, ShieldCheck } from 'lucide-react'

import { PasswordForm } from './password-form'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
const tips = [
  'Usa una contraseña única que no uses en otros sitios',
  'Cambia tu contraseña periódicamente',
  'No compartas tu contraseña con nadie',
  'Usa un administrador de contraseñas si es posible',
]

/** Original "Configuración" tab: change password + security tips. */
export function SecurityCards() {
  return (
    <div className="space-y-4">
      <section aria-labelledby="password-title" className={panel}>
        <div className="flex items-start gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gol-400/10" aria-hidden="true">
            <KeyRound className="size-4 text-gol-300" />
          </span>
          <div>
            <h2 id="password-title" className="font-semibold text-white">Cambiar Contraseña</h2>
            <p className="text-xs text-white/50">Al cambiarla se cerrará tu sesión en todos los dispositivos.</p>
          </div>
        </div>
        <div className="px-4 py-5 sm:px-5">
          <PasswordForm />
        </div>
      </section>

      <section aria-labelledby="tips-title" className={`${panel} px-4 py-4 sm:px-5`}>
        <h2 id="tips-title" className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="size-4 text-gol-300" aria-hidden="true" />
          Consejos de Seguridad
        </h2>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-white/60">
          {tips.map((tip) => (
            <li key={tip} className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gol-400" aria-hidden="true" />
              {tip}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
