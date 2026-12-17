/** Placeholder of the finance dashboard while the first numbers load. */
export function FinanceSkeleton() {
  const block = 'rounded bg-white/10 animate-pulse motion-reduce:animate-none'
  return (
    <div className="space-y-6" role="status" aria-label="Cargando datos financieros">
      <div>
        <h1 className="text-xl font-bold text-white sm:text-2xl">Gestión Financiera</h1>
        <p className="mt-0.5 text-sm text-white/60">Cargando datos...</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className={`h-3 w-24 ${block}`} />
            <div className={`h-7 w-28 ${block}`} />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className={`h-56 rounded-2xl border border-white/10 bg-white/[0.04]`} />
        ))}
      </div>
    </div>
  )
}
