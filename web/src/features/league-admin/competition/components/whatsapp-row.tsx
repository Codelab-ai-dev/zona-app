import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { AlertCircle, Pencil, Phone, Power, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { useDeleteWhatsAppLink, useUpdateWhatsAppLink, type LeagueUser } from '../api'
import type { WhatsAppLink } from '../types'
import { WhatsAppForm } from './whatsapp-form'
import { whatsappRowGrid } from './whatsapp-ui'

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  league_admin: 'Admin Liga',
  team_owner: 'Dueño Equipo',
  user: 'Usuario',
}

const pill = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium'

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
}

/** One link of the WhatsApp list: contact, phone, role, tournament, state and the edit / toggle / delete actions. */
export function WhatsAppRow({ leagueId, link, tournamentName, account }: { leagueId: string; link: WhatsAppLink; tournamentName?: string; account?: LeagueUser }) {
  const [showConfirm, setShowConfirm] = useState(false)
  const [editing, setEditing] = useState(false)
  const deleteLink = useDeleteWhatsAppLink(link.id)
  const toggle = useUpdateWhatsAppLink(link.id)
  const name = link.display_name || link.phone_number

  const handleDelete = async () => {
    try {
      await deleteLink.mutateAsync()
      setShowConfirm(false)
    } catch {
      // The mutation already shows the error toast; keep the dialog open.
    }
  }

  const shownName = link.display_name || account?.name || 'Sin nombre'

  return (
    <>
      <li className={cn(whatsappRowGrid, 'grid-cols-[minmax(0,1fr)_auto] gap-y-3 py-3.5')}>
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="grid size-9 shrink-0 place-items-center rounded-full border border-white/15 bg-slate-800 text-[11px] font-semibold text-white/80"
            aria-hidden="true"
          >
            {initials(shownName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{shownName}</p>
            <p className="truncate text-xs text-white/50">{account?.email || 'Sin email'}</p>
          </div>
        </div>

        <div className="col-span-2 flex flex-col items-start gap-2 pl-12 md:contents">
          <div className="flex items-center gap-2">
            <Phone className="size-3.5 text-white/35 md:hidden" aria-hidden="true" />
            <code className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-white/85">+{link.phone_number}</code>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-xs text-white/60">{roleLabels[link.role] ?? link.role}</span>
            {link.tournament_id ? (
              <span className={cn(pill, 'max-w-[12rem] border-sky-400/30 bg-sky-400/10 text-sky-200')}>
                <Trophy className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{tournamentName ?? 'Torneo'}</span>
              </span>
            ) : (
              <span className={cn(pill, 'border-amber-400/30 bg-amber-400/10 text-amber-200')}>
                <AlertCircle className="size-3" aria-hidden="true" />
                Sin torneo
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:flex-col md:items-start">
            {link.is_active ? (
              <span className={cn(pill, 'border-gol-400/30 bg-gol-400/10 text-gol-200')}>
                <span className="size-1.5 rounded-full bg-gol-400" aria-hidden="true" />
                Activo
              </span>
            ) : (
              <span className={cn(pill, 'border-white/15 bg-white/5 text-white/60')}>
                <span className="size-1.5 rounded-full bg-white/40" aria-hidden="true" />
                Inactivo
              </span>
            )}
            <span className="text-xs text-white/50">
              {link.last_interaction_at ? formatDistanceToNow(new Date(link.last_interaction_at), { addSuffix: true, locale: es }) : <span className="text-white/40">Sin interacciones</span>}
            </span>
          </div>
        </div>

        <div className="row-start-1 col-start-2 flex justify-end gap-1 md:col-start-auto md:row-start-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditing(true)}
            aria-label={`Editar vínculo de ${name}`}
            className="size-8 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggle.mutate({ is_active: !link.is_active })}
            disabled={toggle.isPending}
            aria-label={`${link.is_active ? 'Desactivar' : 'Activar'} vínculo de ${name}`}
            title={link.is_active ? 'Desactivar' : 'Activar'}
            className={cn('size-8 hover:bg-white/10', link.is_active ? 'text-gol-300 hover:text-gol-200' : 'text-white/40 hover:text-white')}
          >
            <Power className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowConfirm(true)}
            disabled={deleteLink.isPending}
            aria-label={`Eliminar vínculo de ${name}`}
            className="size-8 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </li>

      {editing && <WhatsAppForm leagueId={leagueId} link={link} onClose={() => setEditing(false)} />}

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent className="bg-slate-900 border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Eliminar Vínculo</AlertDialogTitle>
            <AlertDialogDescription className="text-white/60">
              ¿Estás seguro de eliminar este vínculo? Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleteLink.isPending} className="bg-red-500 hover:bg-red-600 text-white">
              {deleteLink.isPending ? 'Eliminando…' : 'Sí, eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
