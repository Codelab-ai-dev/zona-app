import { AlertTriangle } from 'lucide-react'
import { useMemo } from 'react'

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useSuspensions } from '../api'
import type { PlayerStats } from '../types'

/** Cards ranking; players with an active suspension are flagged. */
export function DisciplineTable({ leagueId, rows }: { leagueId: string; rows: PlayerStats[] }) {
  // A failing suspensions request must not hide the cards table, so errors are ignored here.
  const suspensions = useSuspensions(leagueId)
  const suspended = useMemo(
    () => new Map((suspensions.data?.data ?? []).filter((s) => s.status === 'active' && s.matches_to_serve - s.matches_served > 0).map((s) => [s.player_id, s.reason])),
    [suspensions.data],
  )
  const records = useMemo(
    () => rows.map((r) => ({ ...r, total: r.yellow_cards + r.red_cards })).sort((a, b) => b.total - a.total),
    [rows],
  )

  const th = 'h-10 px-2 text-[11px] font-medium uppercase tracking-wide text-white/50'
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl">
      <div className="border-b border-white/10 px-4 py-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <AlertTriangle className="size-4 text-amber-300" aria-hidden="true" />
          Tabla de Disciplina
        </h2>
        <p className="text-xs text-white/60">Registro de tarjetas amarillas y rojas de todos los jugadores</p>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-white/10 hover:bg-transparent">
              <TableHead className={`${th} w-12 text-center`}>#</TableHead>
              <TableHead className={th}>Jugador</TableHead>
              <TableHead className={`${th} hidden md:table-cell`}>Equipo</TableHead>
              <TableHead className={`${th} text-center`}>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-4 w-3 rounded-[2px] bg-yellow-400" aria-hidden="true" />
                  Amarillas
                </span>
              </TableHead>
              <TableHead className={`${th} text-center`}>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-4 w-3 rounded-[2px] bg-red-500" aria-hidden="true" />
                  Rojas
                </span>
              </TableHead>
              <TableHead className={`${th} hidden text-center sm:table-cell`}>Total</TableHead>
              <TableHead className={th}>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((record, index) => {
              const isSuspended = suspended.has(record.player_id)
              const reason = suspended.get(record.player_id)
              return (
                <TableRow key={record.player_id} className={`border-b border-white/5 ${isSuspended ? 'bg-red-500/[0.07]' : 'hover:bg-white/[0.03]'}`}>
                  <TableCell className="px-2 text-center text-sm font-medium tabular-nums text-white/70">{index + 1}</TableCell>
                  <TableCell className="px-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 min-w-9 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 px-1.5 font-display text-xs font-bold text-white/80">
                        #{record.jersey_number}
                      </span>
                      <div className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">{record.player_name}</span>
                          {isSuspended && (
                            <span className="rounded-full border border-red-400/40 bg-red-500/15 px-1.5 text-[10px] font-semibold text-red-200">SUSPENDIDO</span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-white/50 md:hidden" aria-hidden="true">{record.team_name}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden px-2 text-sm text-white/70 md:table-cell">{record.team_name}</TableCell>
                  <TableCell className="px-2 text-center font-display text-base font-bold tabular-nums">
                    {record.yellow_cards > 0 ? <span className="text-yellow-300">{record.yellow_cards}</span> : <span className="text-white/30">-</span>}
                  </TableCell>
                  <TableCell className="px-2 text-center font-display text-base font-bold tabular-nums">
                    {record.red_cards > 0 ? <span className="text-red-300">{record.red_cards}</span> : <span className="text-white/30">-</span>}
                  </TableCell>
                  <TableCell className="hidden px-2 text-center text-sm font-semibold tabular-nums text-white sm:table-cell">{record.total}</TableCell>
                  <TableCell className="px-2">
                    {isSuspended ? (
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-200">
                          <span className="size-1.5 rounded-full bg-red-400" aria-hidden="true" />
                          Suspendido
                        </span>
                        {reason && <p className="mt-1 text-xs text-white/60">{reason}</p>}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-gol-400/40 bg-gol-400/10 px-2 py-0.5 text-[11px] font-medium text-gol-300">
                        <span className="size-1.5 rounded-full bg-gol-400" aria-hidden="true" />
                        Habilitado
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
