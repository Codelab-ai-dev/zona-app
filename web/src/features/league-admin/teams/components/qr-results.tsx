import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'

import { cn } from '@/lib/utils'

import type { QRRunResult } from '../api'

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

/** Result of a QR run: counters, normalized names, failures and the final summary. */
export function QRResults({ result }: { result: QRRunResult }) {
  const success = result.updated
  const failed = result.failures.length
  const clean = failed === 0
  return (
    <section aria-labelledby="qr-result-title" className={cn(panel, 'space-y-5 p-4 sm:p-5')}>
      <div
        role="status"
        className={cn(
          'flex gap-3 rounded-xl border p-4',
          clean ? 'border-gol-400/30 bg-gol-400/10' : 'border-amber-400/30 bg-amber-400/10',
        )}
      >
        {clean ? (
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-gol-300" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden="true" />
        )}
        <div>
          <h2 id="qr-result-title" className={cn('text-sm font-semibold', clean ? 'text-gol-200' : 'text-amber-200')}>
            Actualización Completada
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-white/70">
            {success === 0 && failed === 0
              ? 'No hay jugadores activos para actualizar en los equipos seleccionados.'
              : failed === 0
                ? `¡Todos los ${success} códigos QR fueron regenerados exitosamente! Los jugadores ahora podrán escanear sus credenciales sin problemas.`
                : `${success} códigos QR fueron regenerados exitosamente. ${failed} jugadores requieren atención manual.`}
          </p>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3" aria-label="Resumen">
        <li className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gol-400/15" aria-hidden="true">
            <CheckCircle2 className="size-4 text-gol-300" />
          </span>
          <span className="font-display text-lg font-bold text-white">{success} Exitosos</span>
        </li>
        <li className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <span
            className={cn('grid size-9 shrink-0 place-items-center rounded-lg', failed > 0 ? 'bg-red-500/15' : 'bg-white/5')}
            aria-hidden="true"
          >
            <AlertTriangle className={cn('size-4', failed > 0 ? 'text-red-300' : 'text-white/35')} />
          </span>
          <span className={cn('font-display text-lg font-bold', failed > 0 ? 'text-white' : 'text-white/45')}>
            {failed} Fallidos
          </span>
        </li>
      </ul>

      {result.normalized.length > 0 && (
        <div className="space-y-3">
          <div className="flex gap-3 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-300" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-sky-200">Nombres Normalizados</h3>
              <p className="mt-1 text-xs leading-relaxed text-sky-100/75">
                Se detectaron {result.normalized.length} jugadores con caracteres especiales (ñ, acentos) que fueron normalizados automáticamente para asegurar compatibilidad con el escáner QR.
              </p>
            </div>
          </div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-white/50">Jugadores con nombres normalizados:</h3>
          <ul className="max-h-64 divide-y divide-white/5 overflow-y-auto rounded-xl border border-white/10">
            {result.normalized.map((n) => (
              <li key={n.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{n.name}</p>
                  <p className="truncate font-mono text-xs text-white/50">En QR: {n.inQR}</p>
                </div>
                <CheckCircle2 className="size-4 shrink-0 text-gol-300" aria-label="Actualizado" />
              </li>
            ))}
          </ul>
        </div>
      )}

      {failed > 0 && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-red-300">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            Jugadores con errores:
          </h3>
          <ul className="max-h-64 divide-y divide-red-500/10 overflow-y-auto rounded-xl border border-red-500/25 bg-red-500/[0.06]">
            {result.failures.map((failure, i) => (
              <li key={`${failure.label}-${i}`} className="px-3 py-2.5">
                <p className="text-sm font-medium text-white">{failure.label}</p>
                <p className="mt-0.5 text-xs text-red-300/85">{failure.error}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
