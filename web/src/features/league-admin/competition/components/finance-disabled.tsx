import { BarChart3, Lock, Receipt, ShieldAlert, Wallet } from 'lucide-react'

const previews = [
  { title: 'Cuotas', description: 'Inscripción de equipos y jugadores', icon: Wallet },
  { title: 'Multas', description: 'Tarjetas, incomparecencias', icon: ShieldAlert },
  { title: 'Reportes', description: 'Estados de cuenta', icon: BarChart3 },
]

/** Shown when the league does not have the "finance" feature (the super admin toggles it). */
export function FinanceDisabled() {
  return (
    <section aria-labelledby="finance-title" className="space-y-6 pb-8">
      <header>
        <h1 id="finance-title" className="text-xl font-bold text-white sm:text-2xl">
          Gestión Financiera
        </h1>
        <p className="mt-0.5 text-sm text-white/60">Control de cuotas, multas y pagos de la liga</p>
      </header>

      <div role="note" className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400/15" aria-hidden="true">
            <Lock className="size-5 text-amber-300" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-amber-100">Módulo no activado</h2>
            <p className="mt-1 text-sm text-amber-100/75">El módulo de Gestión Financiera permite administrar:</p>
            <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm text-white/70 sm:grid-cols-2">
              {[
                'Cuotas de inscripción de equipos y jugadores',
                'Multas por tarjetas amarillas y rojas',
                'Multas por incomparecencia',
                'Estados de cuenta por equipo',
                'Reportes financieros',
                'Generación automática de multas',
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <Receipt className="mt-0.5 size-3.5 shrink-0 text-amber-300/80" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-amber-100/80">Contacta al administrador del sistema para activar esta función.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3" aria-hidden="true">
        {previews.map((item) => (
          <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 opacity-60">
            <item.icon className="mb-3 size-6 text-white/40" />
            <h3 className="font-semibold text-white/70">{item.title}</h3>
            <p className="text-sm text-white/45">{item.description}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
