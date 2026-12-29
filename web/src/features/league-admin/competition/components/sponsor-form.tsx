import { AlertCircle, ImageUp, Loader2, X } from 'lucide-react'
import { useId, useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { TIER_LABEL, toSponsorInput, type Sponsor, type SponsorInput, type SponsorTier } from '@/features/sponsors/sponsor'
import { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/utils'

import { useCreateSponsor, useTournaments, useUpdateSponsor, useUploadLogo } from '../api'

interface SponsorFormProps {
  leagueId: string
  /** When set the dialog edits that sponsor. */
  sponsor?: Sponsor
  /** Position given to a new sponsor (after the existing ones). */
  nextOrder: number
  onClose: () => void
}

const ALL_LEAGUE = 'league'
const DESCRIPTION_MAX = 160
const inputClass = 'h-10 border-white/15 bg-white/[0.04] text-sm text-white placeholder:text-white/35 focus-visible:border-gol-400/60 focus-visible:ring-gol-400/25'
const labelClass = 'text-xs font-medium text-white/70'

const TIER_HINT: Record<SponsorTier, string> = {
  principal: 'Destacado arriba, con logo grande',
  oro: 'Logo mediano en la franja',
  plata: 'Logo pequeño en la franja',
}

const emptyInput = (order: number): SponsorInput => ({
  name: '',
  logo_url: '',
  link_url: '',
  description: '',
  tier: 'oro',
  tournament_id: null,
  starts_on: null,
  ends_on: null,
  sort_order: order,
  is_active: true,
})

/** Client-side checks; the API validates the same rules. */
function validate(v: SponsorInput): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!v.name.trim()) errors.name = 'El nombre es obligatorio'
  else if (v.name.trim().length > 80) errors.name = 'El nombre debe tener entre 1 y 80 caracteres'
  if (v.link_url.trim() && !/^https:\/\/[^\s/]+\.[^\s]+/.test(v.link_url.trim())) errors.link_url = 'Usa un enlace que empiece con https://'
  if (v.description.length > DESCRIPTION_MAX) errors.description = `Máximo ${DESCRIPTION_MAX} caracteres`
  if (v.starts_on && v.ends_on && v.ends_on < v.starts_on) errors.ends_on = 'La fecha de fin no puede ser anterior a la de inicio'
  return errors
}

export function SponsorForm({ leagueId, sponsor, nextOrder, onClose }: SponsorFormProps) {
  const ids = useId()
  const [values, setValues] = useState<SponsorInput>(() => (sponsor ? toSponsorInput(sponsor) : emptyInput(nextOrder)))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const tournaments = useTournaments(leagueId)
  const upload = useUploadLogo(leagueId)
  const create = useCreateSponsor(leagueId)
  const update = useUpdateSponsor(leagueId)
  const saving = create.isPending || update.isPending
  const failure = create.error ?? update.error

  const set = <K extends keyof SponsorInput>(key: K, value: SponsorInput[K]) => setValues((v) => ({ ...v, [key]: value }))

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    try {
      const { url } = await upload.mutateAsync(file)
      if (url) set('logo_url', url)
    } catch {
      // The upload hook shows the error toast.
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const data = { ...values, name: values.name.trim(), link_url: values.link_url.trim(), description: values.description.trim() }
    const found = validate(data)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    try {
      if (sponsor) await update.mutateAsync({ id: sponsor.id, data })
      else await create.mutateAsync(data)
      onClose()
    } catch (err) {
      // Keep what was typed; show the API's field errors next to each field.
      if (err instanceof ApiError && Object.keys(err.fields).length > 0) setErrors(err.fields)
    }
  }

  const fieldError = (key: string) =>
    errors[key] && (
      <p id={`${ids}-${key}-error`} className="text-xs text-red-300">
        {errors[key]}
      </p>
    )
  const describedBy = (key: string, hint?: string) => [errors[key] && `${ids}-${key}-error`, hint].filter(Boolean).join(' ') || undefined
  const generalError = failure instanceof ApiError && Object.keys(failure.fields).length === 0 ? failure.message : undefined

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-[95vw] overflow-y-auto border-white/10 bg-slate-950 text-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{sponsor ? 'Editar patrocinador' : 'Nuevo patrocinador'}</DialogTitle>
          <DialogDescription className="text-white/60">Aparece en el portal público de tu liga mientras esté visible y dentro de sus fechas.</DialogDescription>
        </DialogHeader>

        <form id={`${ids}-form`} onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-name`} className={labelClass}>
              Nombre
            </Label>
            <Input
              id={`${ids}-name`}
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
              maxLength={80}
              placeholder="Ej. Deportes El Campeón"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={describedBy('name')}
              className={inputClass}
            />
            {fieldError('name')}
          </div>

          <div className="space-y-1.5">
            <span className={labelClass}>Logo</span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/15 bg-white">
                {values.logo_url ? (
                  <img src={values.logo_url} alt={`Logo de ${values.name || 'patrocinador'}`} className="size-full object-contain p-1.5" />
                ) : (
                  <span className="font-display text-xl font-bold text-slate-400" aria-hidden="true">
                    {(values.name.trim() || '?').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <label
                className={cn(
                  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-within:ring-2 focus-within:ring-gol-400/60',
                  upload.isPending && 'pointer-events-none opacity-60',
                )}
              >
                {upload.isPending ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ImageUp className="size-4" aria-hidden="true" />}
                {upload.isPending ? 'Subiendo…' : values.logo_url ? 'Cambiar logo' : 'Subir logo'}
                <input type="file" accept="image/*" onChange={handleLogo} disabled={upload.isPending} className="sr-only" />
              </label>
              {values.logo_url && (
                <Button type="button" variant="ghost" onClick={() => set('logo_url', '')} className="h-9 text-white/70 hover:bg-white/10 hover:text-white">
                  <X className="mr-1 size-4" aria-hidden="true" />
                  Quitar
                </Button>
              )}
            </div>
            <p className="text-xs text-white/45">PNG con fondo transparente o blanco. Sin logo se muestra el nombre.</p>
            {fieldError('logo_url')}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-link`} className={labelClass}>
              Enlace (opcional)
            </Label>
            <Input
              id={`${ids}-link`}
              type="url"
              inputMode="url"
              value={values.link_url}
              onChange={(e) => set('link_url', e.target.value)}
              placeholder="https://… o https://wa.me/52…"
              aria-invalid={Boolean(errors.link_url)}
              aria-describedby={describedBy('link_url', `${ids}-link-hint`)}
              className={inputClass}
            />
            <p id={`${ids}-link-hint`} className="text-xs text-white/45">
              Su sitio, redes o WhatsApp. Se abre en otra pestaña.
            </p>
            {fieldError('link_url')}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${ids}-description`} className={labelClass}>
              Descripción corta (opcional)
            </Label>
            <Textarea
              id={`${ids}-description`}
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
              maxLength={DESCRIPTION_MAX}
              rows={2}
              placeholder="Ej. Uniformes y balones con 10 % de descuento para la liga"
              aria-invalid={Boolean(errors.description)}
              aria-describedby={describedBy('description', `${ids}-description-count`)}
              className="border-white/15 bg-white/[0.04] text-sm text-white placeholder:text-white/35 focus-visible:border-gol-400/60 focus-visible:ring-gol-400/25"
            />
            <p id={`${ids}-description-count`} className="text-right text-xs tabular-nums text-white/45">
              {values.description.length}/{DESCRIPTION_MAX}
            </p>
            {fieldError('description')}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-tier`} className={labelClass}>
                Nivel
              </Label>
              <Select value={values.tier} onValueChange={(v) => set('tier', v as SponsorTier)}>
                <SelectTrigger id={`${ids}-tier`} aria-describedby={`${ids}-tier-hint`} className={inputClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIER_LABEL) as SponsorTier[]).map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {TIER_LABEL[tier]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p id={`${ids}-tier-hint`} className="text-xs text-white/45">
                {TIER_HINT[values.tier]}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${ids}-scope`} className={labelClass}>
                Dónde aparece
              </Label>
              <Select value={values.tournament_id ?? ALL_LEAGUE} onValueChange={(v) => set('tournament_id', v === ALL_LEAGUE ? null : v)}>
                <SelectTrigger id={`${ids}-scope`} className={inputClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_LEAGUE}>Toda la liga</SelectItem>
                  {(tournaments.data?.data ?? []).map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      Solo en {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError('tournament_id')}
            </div>
          </div>

          <fieldset className="space-y-1.5">
            <legend className={labelClass}>Vigencia (opcional)</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`${ids}-starts`} className="text-xs text-white/55">
                  Desde
                </Label>
                <Input id={`${ids}-starts`} type="date" value={values.starts_on ?? ''} onChange={(e) => set('starts_on', e.target.value || null)} className={inputClass} />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${ids}-ends`} className="text-xs text-white/55">
                  Hasta
                </Label>
                <Input
                  id={`${ids}-ends`}
                  type="date"
                  value={values.ends_on ?? ''}
                  min={values.starts_on ?? undefined}
                  onChange={(e) => set('ends_on', e.target.value || null)}
                  aria-invalid={Boolean(errors.ends_on)}
                  aria-describedby={describedBy('ends_on')}
                  className={inputClass}
                />
              </div>
            </div>
            <p className="text-xs text-white/45">Al terminar la fecha deja de mostrarse solo. Vacío: sin límite.</p>
            {fieldError('ends_on')}
          </fieldset>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
            <Label htmlFor={`${ids}-active`} className="text-sm text-white">
              Mostrar en el portal
            </Label>
            <Switch id={`${ids}-active`} checked={values.is_active} onCheckedChange={(v) => set('is_active', v)} />
          </div>

          {generalError && (
            <Alert variant="destructive" className="border-red-500/30 bg-red-500/10 text-red-200">
              <AlertCircle className="size-4" aria-hidden="true" />
              <AlertDescription>{generalError}</AlertDescription>
            </Alert>
          )}
        </form>

        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving} className="text-white/70 hover:bg-white/10 hover:text-white">
            Cancelar
          </Button>
          <Button type="submit" form={`${ids}-form`} disabled={saving || upload.isPending} className="bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
            {saving && <Loader2 className="mr-1.5 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {sponsor ? 'Guardar cambios' : 'Agregar patrocinador'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
