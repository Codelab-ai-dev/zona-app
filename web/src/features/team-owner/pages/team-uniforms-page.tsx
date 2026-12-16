import { useState } from 'react'
import { QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { RotateCcw, Save } from 'lucide-react'

import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/utils'

import { useTeam, useUpdateTeam } from '../api'
import { glassInput, pageSubtitle, pageTitle } from '../glass'
import type { Team, UpdateTeamRequest } from '../types'

type ColorKey =
  | 'home_primary_color'
  | 'home_secondary_color'
  | 'home_accent_color'
  | 'away_primary_color'
  | 'away_secondary_color'
  | 'away_accent_color'
  | 'alt1_shorts_color'
  | 'alt2_shorts_color'

/**
 * The 4 kits of the original model: local and visitante use primary (shirt) and
 * secondary (shorts); the alternates keep their shirt in the accent columns
 * (home_accent_color = alterna 1, away_accent_color = alterna 2).
 */
const kits: { id: string; title: string; description: string; shirt: ColorKey; shorts: ColorKey; shirtLabel: string; shortsLabel: string }[] = [
  { id: 'local', title: 'Uniforme Local', description: 'Colores para partidos en casa', shirt: 'home_primary_color', shorts: 'home_secondary_color', shirtLabel: 'Camiseta Local', shortsLabel: 'Short Local' },
  { id: 'visitante', title: 'Uniforme Visitante', description: 'Colores para partidos de visitante', shirt: 'away_primary_color', shorts: 'away_secondary_color', shirtLabel: 'Camiseta Visitante', shortsLabel: 'Short Visitante' },
  { id: 'alterna1', title: 'Alternativo 1', description: 'Primer uniforme alternativo', shirt: 'home_accent_color', shorts: 'alt1_shorts_color', shirtLabel: 'Camiseta alterna 1', shortsLabel: 'Shorts alterna 1' },
  { id: 'alterna2', title: 'Alternativo 2', description: 'Segundo uniforme alternativo', shirt: 'away_accent_color', shorts: 'alt2_shorts_color', shirtLabel: 'Camiseta alterna 2', shortsLabel: 'Shorts alterna 2' },
]

const colorFields = kits.flatMap((k) => [k.shirt, k.shorts])

const HEX = /^#[0-9a-f]{6}$/i

export function TeamUniformsPage({ teamId }: { teamId: string }) {
  const team = useTeam(teamId)

  return (
    <QueryState query={team} loadingLabel="Cargando información del equipo…">
      {(data) => <UniformsEditor team={data} />}
    </QueryState>
  )
}

/** Mounted once the team is loaded, so the initial colors come from the API (not a placeholder). */
function UniformsEditor({ team }: { team: Team }) {
  const updateTeam = useUpdateTeam()
  const saved = Object.fromEntries(
    colorFields.map((key) => [key, (team[key] as string | undefined) ?? '']),
  ) as Record<ColorKey, string>
  const [colors, setColors] = useState<Record<ColorKey, string>>(saved)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const changed = colorFields.filter((key) => colors[key] !== saved[key])

  const handleColorChange = (key: ColorKey, value: string) => {
    setColors((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    setErrors({})
    const data: UpdateTeamRequest = {}
    for (const key of changed) data[key] = colors[key]
    try {
      await updateTeam.mutateAsync({ teamId: team.id, data })
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) setErrors(error.fields)
    }
  }

  const isSet = (key: ColorKey) => HEX.test(colors[key] ?? '')

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className={pageTitle}>Uniformes</h2>
          <p className={pageSubtitle}>Colores de camiseta y short de {team.name}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {changed.length > 0 && (
            <>
              <span className="mr-1 inline-flex items-center gap-1.5 text-sm text-gol-300" role="status">
                <span className="size-1.5 rounded-full bg-gol-400" aria-hidden="true" />
                {changed.length} {changed.length === 1 ? 'cambio sin guardar' : 'cambios sin guardar'}
              </span>
              <Button
                variant="outline"
                disabled={updateTeam.isPending}
                onClick={() => {
                  setColors(saved)
                  setErrors({})
                }}
                className="h-10 border-white/20 bg-white/5 text-white hover:bg-white/10"
              >
                <RotateCcw className="mr-2 size-4" aria-hidden="true" />
                Restablecer
              </Button>
            </>
          )}
          <Button
            onClick={() => void handleSave()}
            disabled={changed.length === 0 || updateTeam.isPending}
            className="h-10 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300"
          >
            <Save className="mr-2 size-4" aria-hidden="true" />
            {updateTeam.isPending ? 'Guardando…' : 'Guardar Cambios'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kits.map((kit) => {
          const edited = changed.includes(kit.shirt) || changed.includes(kit.shorts)
          const empty = !isSet(kit.shirt) && !isSet(kit.shorts)
          return (
            <section
              key={kit.id}
              aria-label={kit.title}
              className={cn('flex flex-col overflow-hidden rounded-2xl border bg-white/5', edited ? 'border-gol-400/40' : 'border-white/15')}
            >
              <div className="relative flex h-44 items-center justify-center bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/0.07),transparent_70%)]">
                <KitPreview shirt={isSet(kit.shirt) ? colors[kit.shirt] : undefined} shorts={isSet(kit.shorts) ? colors[kit.shorts] : undefined} />
                {edited && (
                  <span className="absolute right-3 top-3 rounded-full bg-gol-400/15 px-2 py-0.5 text-[11px] font-medium text-gol-300">Modificado</span>
                )}
                {empty && !edited && (
                  <span className="absolute right-3 top-3 rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-white/60">Sin definir</span>
                )}
              </div>
              <div className="flex-1 space-y-4 border-t border-white/10 p-4">
                <div>
                  <h3 className="text-base font-semibold text-white">{kit.title}</h3>
                  <p className="text-xs text-white/60">{kit.description}</p>
                </div>
                {[
                  { key: kit.shirt, label: kit.shirtLabel },
                  { key: kit.shorts, label: kit.shortsLabel },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <Label htmlFor={key} className="text-xs font-medium text-white/80">
                      {label}
                    </Label>
                    <div className="mt-1.5 flex items-center gap-2">
                      {/* The native picker sits invisibly on top of a swatch that can also show "no color". */}
                      <span className="relative size-10 shrink-0">
                        <span
                          aria-hidden="true"
                          className={cn('absolute inset-0 rounded-lg border', isSet(key) ? 'border-white/25' : 'border-dashed border-white/35')}
                          style={isSet(key) ? { backgroundColor: colors[key] } : undefined}
                        />
                        <input
                          id={key}
                          type="color"
                          value={HEX.test(colors[key]) ? colors[key] : '#000000'}
                          onChange={(e) => handleColorChange(key, e.target.value)}
                          disabled={updateTeam.isPending}
                          className="absolute inset-0 size-full cursor-pointer rounded-lg opacity-0 disabled:cursor-not-allowed"
                        />
                      </span>
                      <Input
                        type="text"
                        aria-label={`${label} (hex)`}
                        value={colors[key]}
                        onChange={(e) => handleColorChange(key, e.target.value)}
                        placeholder="Sin color"
                        disabled={updateTeam.isPending}
                        aria-invalid={Boolean(errors[key])}
                        aria-describedby={errors[key] ? `${key}-error` : undefined}
                        className={`h-10 min-w-0 flex-1 rounded-lg font-mono text-sm ${glassInput}`}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Colores rápidos para ${label}`}>
                      {presets.map((p) => (
                        <button
                          key={p.hex}
                          type="button"
                          title={p.name}
                          aria-label={`${p.name} para ${label}`}
                          aria-pressed={colors[key]?.toUpperCase() === p.hex}
                          disabled={updateTeam.isPending}
                          onClick={() => handleColorChange(key, p.hex)}
                          className={cn(
                            'size-6 rounded-full border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 disabled:opacity-50',
                            colors[key]?.toUpperCase() === p.hex ? 'border-gol-300 ring-2 ring-gol-400/60' : 'border-white/25',
                          )}
                          style={{ backgroundColor: p.hex }}
                        />
                      ))}
                    </div>
                    {errors[key] && (
                      <p id={`${key}-error`} className="mt-1 text-sm text-red-400">
                        {errors[key]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** Common kit colors, one tap away. */
const presets = [
  { name: 'Blanco', hex: '#FFFFFF' },
  { name: 'Negro', hex: '#111111' },
  { name: 'Rojo', hex: '#D7263D' },
  { name: 'Azul', hex: '#1D4ED8' },
  { name: 'Azul marino', hex: '#1E2A55' },
  { name: 'Celeste', hex: '#5DB7E8' },
  { name: 'Verde', hex: '#15803D' },
  { name: 'Amarillo', hex: '#FACC15' },
  { name: 'Naranja', hex: '#F97316' },
  { name: 'Morado', hex: '#6D28D9' },
  { name: 'Gris', hex: '#9CA3AF' },
]

/** A shirt over shorts in the kit colors; an unset color is drawn as a dashed outline. */
function KitPreview({ shirt, shorts }: { shirt?: string; shorts?: string }) {
  const part = (color?: string) =>
    color ? { fill: color, stroke: 'rgb(255 255 255 / 0.35)', strokeDasharray: undefined } : { fill: 'transparent', stroke: 'rgb(255 255 255 / 0.35)', strokeDasharray: '4 3' }
  const s = part(shirt)
  const sh = part(shorts)
  return (
    <svg viewBox="0 0 120 140" className="h-36 w-auto drop-shadow-[0_8px_16px_rgb(0_0_0/0.45)]" aria-hidden="true">
      {/* shirt: body, sleeves and collar */}
      <path
        d="M42 8 L28 14 L6 30 L16 50 L28 44 L28 92 L92 92 L92 44 L104 50 L114 30 L92 14 L78 8 C74 16 66 20 60 20 C54 20 46 16 42 8 Z"
        fill={s.fill}
        stroke={s.stroke}
        strokeWidth="1.5"
        strokeDasharray={s.strokeDasharray}
        strokeLinejoin="round"
      />
      <path d="M42 8 C46 16 54 20 60 20 C66 20 74 16 78 8" fill="none" stroke="rgb(0 0 0 / 0.25)" strokeWidth="2" />
      {/* shorts */}
      <path
        d="M30 98 L90 98 L94 132 L66 132 L60 112 L54 132 L26 132 Z"
        fill={sh.fill}
        stroke={sh.stroke}
        strokeWidth="1.5"
        strokeDasharray={sh.strokeDasharray}
        strokeLinejoin="round"
      />
    </svg>
  )
}
