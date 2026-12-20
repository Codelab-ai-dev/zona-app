import { AlertCircle, ImageUp, Loader2, Save } from 'lucide-react'
import { useState } from 'react'

import { QueryState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/utils'

import { useLeague, useUpdateLeague, useUploadLogo } from '../api'
import type { League } from '../types'
import { SecurityCards } from './security-cards'

const settingsPanel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'
const settingsInput =
  'h-10 rounded-lg border-white/15 bg-white/[0.04] text-white placeholder:text-white/35 focus-visible:border-gol-400/60 focus-visible:ring-gol-400/25 md:h-10 md:text-sm'

export function SettingsPage({ leagueId }: { leagueId: string }) {
  const league = useLeague(leagueId)

  return (
    <section aria-labelledby="settings-title" className="space-y-6 pb-8">
      <header>
        <h1 id="settings-title" className="text-xl font-bold text-white sm:text-2xl">
          Configuración de la Liga
        </h1>
        <p className="mt-0.5 text-sm text-white/60">Administra los datos de tu liga y la seguridad de tu cuenta.</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <QueryState query={league} loadingLabel="Cargando configuración…">
          {(data) => (
            <section aria-labelledby="league-profile" className={settingsPanel}>
              <div className="border-b border-white/10 px-4 py-4 sm:px-6">
                <h2 id="league-profile" className="font-semibold text-white">Perfil de la liga</h2>
                <p className="text-xs text-white/50">Nombre, logo y descripción de tu liga.</p>
              </div>
              <LogoBlock league={data} />
              <GeneralForm league={data} />
            </section>
          )}
        </QueryState>
        <SecurityCards />
      </div>
    </section>
  )
}

function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  )
}

/** Uploading stores the file and immediately saves the returned public URL as the league logo. */
function LogoBlock({ league }: { league: League }) {
  const upload = useUploadLogo(league.id)
  const update = useUpdateLeague(league.id)
  const isPending = upload.isPending || update.isPending

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    try {
      const { url } = await upload.mutateAsync(file)
      if (url) await update.mutateAsync({ logo: url })
    } catch {
      // The mutations already show the error toast.
    }
  }

  return (
    <div className="space-y-3 border-b border-white/10 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="size-16 shrink-0 rounded-2xl sm:size-20 border border-white/15">
          {league.logo && <AvatarImage src={league.logo} alt={`Logo de ${league.name}`} className={crestImageClass} />}
          <AvatarFallback className="rounded-2xl bg-gol-400/10 font-display text-2xl text-gol-300">
            {league.name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-sm font-semibold text-white">Logo de la Liga</p>
          <p className="text-xs text-white/50">JPG, PNG o GIF (máx. 5MB). Usa una imagen cuadrada para que no se recorte.</p>
        </div>
        <label
          className={cn(
            'inline-flex h-9 cursor-pointer items-center justify-center gap-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-within:ring-2 focus-within:ring-gol-400/60 sm:w-auto',
            isPending && 'pointer-events-none opacity-60',
          )}
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <ImageUp className="size-4" aria-hidden="true" />
          )}
          {isPending ? 'Cargando…' : 'Cargar Logo'}
          <input type="file" accept="image/*" onChange={handleChange} disabled={isPending} className="sr-only" />
        </label>
      </div>
      {upload.isError && <ErrorNote>{upload.error.message}</ErrorNote>}
    </div>
  )
}

function GeneralForm({ league }: { league: League }) {
  const update = useUpdateLeague(league.id)
  const [formData, setFormData] = useState({
    name: league.name,
    slug: league.slug,
    description: league.description,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    try {
      await update.mutateAsync(formData)
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length > 0) setErrors(err.fields)
    }
  }

  const fieldError = (key: string) =>
    errors[key] && (
      <p id={`${key}-error`} className="text-xs text-red-300">
        {errors[key]}
      </p>
    )

  return (
    <form onSubmit={handleSubmit} className="space-y-5 px-4 py-5 sm:px-6" aria-label="Información General">
      {update.isError && Object.keys(errors).length === 0 && <ErrorNote>{update.error.message}</ErrorNote>}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs font-medium text-white/70">Nombre de la Liga</Label>
          <Input
            id="name"
            className={settingsInput}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'name-error' : undefined}
            disabled={update.isPending}
          />
          {fieldError('name')}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="slug" className="text-xs font-medium text-white/70">URL Slug</Label>
          <Input
            id="slug"
            className={cn(settingsInput, 'font-mono')}
            forceLowercase
            value={formData.slug}
            onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
            placeholder="mi-liga"
            aria-invalid={!!errors.slug}
            aria-describedby={errors.slug ? 'slug-error' : 'slug-hint'}
            disabled={update.isPending}
          />
          {fieldError('slug') || (
            <p id="slug-hint" className="text-xs text-white/40">Identificador corto, en minúsculas y sin espacios.</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="description" className="text-xs font-medium text-white/70">Descripción</Label>
        <Textarea
          id="description"
          className={cn(settingsInput, 'h-auto min-h-28 md:h-auto')}
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Describe tu liga…"
          aria-invalid={!!errors.description}
          aria-describedby={errors.description ? 'description-error' : undefined}
          disabled={update.isPending}
          rows={4}
        />
        {fieldError('description')}
      </div>

      <div className="flex justify-end border-t border-white/10 pt-4">
        <Button
          type="submit"
          disabled={update.isPending}
          className="w-full bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300 sm:w-auto"
        >
          {update.isPending ? (
            <Loader2 className="mr-2 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Save className="mr-2 size-4" aria-hidden="true" />
          )}
          {update.isPending ? 'Guardando…' : 'Guardar Cambios'}
        </Button>
      </div>
    </form>
  )
}
