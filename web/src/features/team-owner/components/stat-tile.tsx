import type { ReactNode } from 'react'

/** A labelled headline number, shared by the Estadísticas and Mi Equipo sections. */
export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/15 bg-white/5 p-3 sm:p-4">
      <p className="text-xs text-white/70">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-white sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-white/50">{hint}</p>}
    </div>
  )
}
