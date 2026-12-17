import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useSetManualStats, type ManualStats } from '../api'

/** Manual (extemporaneous) entries of a tournament, with edit and delete. */
export function ManualStatsList({
  tournamentId,
  entries,
  onEdit,
}: {
  tournamentId: string
  entries: ManualStats[]
  onEdit: (entry: ManualStats) => void
}) {
  const [deleting, setDeleting] = useState<ManualStats | null>(null)
  const remove = useSetManualStats(tournamentId)

  const confirm = () => {
    if (!deleting) return
    remove.mutate(
      { playerId: deleting.player_id, goals: 0, assists: 0, yellow_cards: 0, red_cards: 0 },
      { onSuccess: () => setDeleting(null) },
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl">
      <div className="border-b border-white/10 px-4 py-3">
        <h2 className="text-base font-semibold text-white">Estadísticas manuales</h2>
        <p className="text-xs text-white/60">Goles extemporáneos agregados a mano; ya están incluidos en las tablas.</p>
      </div>
      <div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-white/10 hover:bg-transparent">
                <TableHead className="text-[11px] font-medium uppercase tracking-wide text-white/50">Jugador</TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wide text-white/50">Equipo</TableHead>
                <TableHead className="text-center text-[11px] font-medium uppercase tracking-wide text-white/50">Goles</TableHead>
                <TableHead className="text-center text-[11px] font-medium uppercase tracking-wide text-white/50">Asistencias</TableHead>
                <TableHead className="text-center text-[11px] font-medium uppercase tracking-wide text-white/50">Amarillas</TableHead>
                <TableHead className="text-center text-[11px] font-medium uppercase tracking-wide text-white/50">Rojas</TableHead>
                <TableHead className="text-center text-[11px] font-medium uppercase tracking-wide text-white/50">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <TableRow key={entry.player_id} className="border-b border-white/5 hover:bg-white/[0.03]">
                  <TableCell className="font-semibold text-white">
                    {entry.player_name} <span className="ml-1 rounded-md border border-white/15 bg-white/5 px-1.5 text-xs font-bold text-white/70">#{entry.jersey_number}</span>
                  </TableCell>
                  <TableCell className="text-white/80">{entry.team_name}</TableCell>
                  <TableCell className="text-center text-white/80">{entry.goals}</TableCell>
                  <TableCell className="text-center text-white/80">{entry.assists}</TableCell>
                  <TableCell className="text-center text-white/80">{entry.yellow_cards}</TableCell>
                  <TableCell className="text-center text-white/80">{entry.red_cards}</TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => onEdit(entry)} aria-label={`Editar manuales de ${entry.player_name}`} className="text-white/70 hover:text-white hover:bg-white/10">
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleting(entry)} aria-label={`Eliminar manuales de ${entry.player_name}`} className="text-red-300 hover:text-red-200 hover:bg-red-500/10">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        name={deleting ? `Estadísticas manuales de ${deleting.player_name}` : ''}
        consequences={
          deleting
            ? [
                `${deleting.goals} gol(es) y ${deleting.assists} asistencia(s) extemporáneos`,
                `${deleting.yellow_cards} amarilla(s) y ${deleting.red_cards} roja(s) manuales`,
                'Las tablas de goleadores y disciplina dejarán de contarlos',
              ]
            : []
        }
        hint="Los goles y tarjetas de partidos registrados no se tocan."
        pending={remove.isPending}
        onConfirm={confirm}
      />
    </div>
  )
}
