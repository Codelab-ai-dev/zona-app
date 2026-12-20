import { useState } from 'react'
import { CheckCircle, CreditCard, Edit, Eye, FileX, Upload, XCircle } from 'lucide-react'
import { toast } from 'sonner'

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import type { LeaguePlayerVerification } from '../types'
import { useDecideVerification, useUploadPlayerDocument } from '../verification-api'

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

const initials = (name: string) =>
  name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback)

export interface RowAge {
  age: number
  ok: boolean | null
}

interface Props {
  row: LeaguePlayerVerification
  leagueId: string
  age: RowAge | null
  teamLogo?: string
  onView: (row: LeaguePlayerVerification) => void
  onEditBirthDate: (row: LeaguePlayerVerification) => void
}

const STATUS: Record<LeaguePlayerVerification['status'], { label: string; className: string; Icon: typeof CheckCircle }> = {
  verified: { label: 'Verificado', className: 'border-gol-400/40 bg-gol-400/10 text-gol-300', Icon: CheckCircle },
  pending: { label: 'Pendiente', className: 'border-amber-400/40 bg-amber-400/10 text-amber-200', Icon: CreditCard },
  no_document: { label: 'Sin INE', className: 'border-white/15 bg-white/5 text-white/60', Icon: FileX },
}

function StatusBadge({ status }: { status: LeaguePlayerVerification['status'] }) {
  const { label, className, Icon } = STATUS[status]
  return (
    <span className={`inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${className}`}>
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </span>
  )
}

export function VerificationRow({ row, leagueId, age, teamLogo, onView, onEditBirthDate }: Props) {
  const upload = useUploadPlayerDocument(leagueId)
  const decide = useDecideVerification(leagueId)
  const [confirm, setConfirm] = useState<'verify' | 'unverify' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!ALLOWED.includes(file.type)) return setError('Formato no permitido. Usa JPEG, PNG, WEBP o PDF.')
    if (file.size > MAX_BYTES) return setError('El archivo supera los 10 MB.')
    try {
      await upload.mutateAsync({ playerId: row.player_id, file })
      toast.success(`Documento de ${row.name} subido`)
    } catch (e) {
      setError(messageOf(e, 'No se pudo subir el documento'))
    }
  }

  const handleConfirm = async () => {
    const action = confirm
    setConfirm(null)
    if (!action) return
    setError(null)
    try {
      const body = action === 'verify' ? { verified: true, document_key: row.document_key } : { verified: false }
      await decide.mutateAsync({ playerId: row.player_id, body })
      toast.success(action === 'verify' ? `${row.name} verificado` : `Verificación de ${row.name} retirada`)
    } catch (e) {
      setError(messageOf(e, 'No se pudo actualizar la verificación'))
    }
  }

  const icon = 'size-8 p-0 text-white/70 hover:bg-white/10 hover:text-white'
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-white/[0.03] md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_auto] md:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="size-10 shrink-0 border border-white/15">
          <AvatarFallback className="bg-slate-800 text-xs font-semibold text-white/80">{initials(row.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-medium text-white">{row.name}</p>
          <p className="truncate text-xs text-white/50">Dorsal {row.jersey_number} · {row.position}</p>
        </div>
      </div>

      <div className="md:order-last">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {!row.document_key && (
            <label
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-white/25 px-3 text-xs text-white/80 transition-colors focus-within:ring-2 focus-within:ring-gol-400 hover:border-gol-400/50 hover:bg-gol-400/10 hover:text-white ${upload.isPending ? 'pointer-events-none opacity-60' : ''}`}
            >
              <Upload className="size-3.5" aria-hidden="true" />
              {upload.isPending ? 'Subiendo…' : 'Subir INE'}
              <Input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                className="sr-only"
                aria-label={`Subir documento de ${row.name}`}
                disabled={upload.isPending}
                onChange={(e) => void handleFile(e.target.files?.[0])}
              />
            </label>
          )}
          {row.document_key && (
            <Button size="sm" variant="ghost" className="h-8 gap-1.5 border border-white/15 px-3 text-xs text-white/80 hover:bg-white/10 hover:text-white" onClick={() => onView(row)} aria-label={`Ver documento de ${row.name}`}>
              <Eye className="size-3.5" aria-hidden="true" />
              <span aria-hidden="true">Ver INE</span>
            </Button>
          )}
          <Button size="sm" variant="ghost" className={icon} onClick={() => onEditBirthDate(row)} aria-label={`Editar fecha de nacimiento de ${row.name}`} title="Editar fecha de nacimiento">
            <Edit className="size-4" aria-hidden="true" />
          </Button>
          {row.status === 'pending' && (
            <Button size="sm" className="size-8 bg-gol-400 p-0 text-slate-950 hover:bg-gol-300" onClick={() => setConfirm('verify')} disabled={decide.isPending} aria-label={`Marcar verificado a ${row.name}`} title="Marcar verificado">
              <CheckCircle className="size-4" aria-hidden="true" />
            </Button>
          )}
          {row.status === 'verified' && (
            <Button size="sm" variant="ghost" className="size-8 p-0 text-red-300/80 hover:bg-red-500/15 hover:text-red-200" onClick={() => setConfirm('unverify')} disabled={decide.isPending} aria-label={`Quitar verificación a ${row.name}`} title="Quitar verificación">
              <XCircle className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
        {error && <p role="alert" className="mt-1 text-right text-xs text-red-300">{error}</p>}

        <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
          <AlertDialogContent className="border-white/10 bg-slate-900 text-white">
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm === 'verify' ? 'Marcar como verificado' : 'Quitar verificación'}</AlertDialogTitle>
              <AlertDialogDescription className="text-gray-400">
                {confirm === 'verify'
                  ? `Confirma que revisaste el documento de ${row.name} y coincide con el jugador.`
                  : `${row.name} dejará de figurar como verificado.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogCancel className="border-white/10 bg-slate-800/50 text-gray-400 hover:bg-slate-700/50 hover:text-white">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirm()} className="bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">Confirmar</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 md:contents">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar className="size-6 shrink-0 border border-white/15">
            {teamLogo && <AvatarImage src={teamLogo} alt={row.team_name} className={crestImageClass} />}
            <AvatarFallback className="bg-slate-800 text-[10px] text-white/80">{row.team_name[0]}</AvatarFallback>
          </Avatar>
          <span className="truncate text-sm text-white/70">{row.team_name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {age ? (
            age.ok === null ? (
              <span className="text-sm text-white">{age.age} años</span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${age.ok ? 'border-gol-400/40 bg-gol-400/10 text-gol-300' : 'border-red-400/40 bg-red-500/10 text-red-200'}`}
              >
                {age.age} años
                <span className="sr-only">{age.ok ? ' (cumple la edad del torneo)' : ' (no cumple la edad del torneo)'}</span>
              </span>
            )
          ) : (
            <span className="text-sm text-white/40">Sin edad</span>
          )}
          <StatusBadge status={row.status} />
        </div>

      </div>
    </li>
  )
}
