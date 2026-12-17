import { Loader2, Users } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const NONE = 'none'

interface PlayoffSeedsProps {
  numTeams: number
  /** Team id per seed, '' = not chosen. */
  seeds: string[]
  teams: Array<{ id: string; name: string }>
  error?: string
  /** Present only for group + knockout tournaments. */
  onLoadQualified?: () => void
  loadingQualified?: boolean
  onChange: (index: number, teamId: string) => void
  onClear: () => void
}

/** Optional manual seeding: leave empty to build the bracket from the standings. */
export function PlayoffSeeds({ numTeams, seeds, teams, error, onLoadQualified, loadingQualified, onChange, onClear }: PlayoffSeedsProps) {
  const chosen = new Set(seeds.filter(Boolean))
  return (
    <fieldset className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <legend className="sr-only">Equipos clasificados (opcional)</legend>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45" aria-hidden="true">
            Equipos clasificados <span className="normal-case tracking-normal text-white/35">(opcional)</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-white/55">
            Sin elegir equipos, la llave se arma con la tabla general. Para decidir tú el orden, llena los {numTeams} lugares:
            el 1.º juega contra el último, etc.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onLoadQualified && (
            <Button type="button" size="sm" onClick={onLoadQualified} disabled={loadingQualified} className="h-8 border border-gol-400/40 bg-gol-400/10 text-xs text-gol-200 hover:bg-gol-400/20">
              {loadingQualified ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Users className="size-3.5" aria-hidden="true" />}
              {loadingQualified ? 'Cargando equipos clasificados…' : 'Cargar Equipos Clasificados'}
            </Button>
          )}
          {chosen.size > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={onClear} className="h-8 text-xs text-white/70 hover:bg-white/10 hover:text-white">
              Limpiar
            </Button>
          )}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: numTeams }, (_, i) => (
          <div key={i} className="flex items-center gap-2">
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold tabular-nums ${seeds[i] ? 'bg-gol-400 text-slate-950' : 'bg-white/5 text-white/50'}`}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <Label htmlFor={`seed-${i + 1}`} className="sr-only">
              Lugar {i + 1}
            </Label>
            <Select value={seeds[i] || NONE} onValueChange={(v) => onChange(i, v === NONE ? '' : v)}>
              <SelectTrigger
                id={`seed-${i + 1}`}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'team_ids-error' : undefined}
                className={`h-9 w-full min-w-0 border-white/15 bg-white/[0.04] text-xs ${seeds[i] ? 'text-white' : 'text-white/45'}`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-white/10 bg-slate-900">
                <SelectItem value={NONE} className="text-white/60">Sin elegir</SelectItem>
                {teams
                  .filter((t) => t.id === seeds[i] || !chosen.has(t.id))
                  .map((t) => (
                    <SelectItem key={t.id} value={t.id} className="text-white">
                      {t.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
      {error && (
        <p id="team_ids-error" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </fieldset>
  )
}
