import { useState } from 'react'
import { Users } from 'lucide-react'

import { QueryState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { initials } from '@/features/leagues/leagues-page'

import { useTeamPlayerStats } from '../api'
import type { TeamPlayerStats } from '../types'
import { PlayerDetailDialog } from './player-detail-dialog'

const th = 'pb-2 text-[11px] font-medium uppercase tracking-wide text-slate-500 md:pb-3'
const num = 'tabular py-2.5 text-center text-xs md:text-sm'

export function TeamPlayersTable({ teamId }: { teamId: string }) {
  const stats = useTeamPlayerStats(teamId)
  const [selected, setSelected] = useState<TeamPlayerStats | null>(null)

  return (
    <>
      <QueryState
        query={stats}
        loadingLabel="Cargando jugadores…"
        isEmpty={(res) => res.data.length === 0}
        empty={
          <div className="py-6 text-center">
            <Users className="mx-auto mb-3 size-10 text-slate-600" aria-hidden="true" />
            <p className="text-sm text-slate-400">Aún no hay jugadores registrados.</p>
          </div>
        }
      >
        {(res) => (
          <div className="overflow-x-auto">
            <table className="w-full" aria-label="Plantilla de jugadores">
              <thead>
                <tr className="border-b border-slate-800 text-left">
                  <th scope="col" className={`${th} w-12 text-center`}>#</th>
                  <th scope="col" className={th}>Jugador</th>
                  <th scope="col" className={`${th} hidden sm:table-cell`}>Posición</th>
                  <th scope="col" className={`${th} text-center`}>PJ</th>
                  <th scope="col" className={`${th} text-center`}>Goles</th>
                  <th scope="col" className={`${th} hidden text-center sm:table-cell`}>Asist.</th>
                  <th scope="col" className={`${th} hidden text-center sm:table-cell`}>TA</th>
                  <th scope="col" className={`${th} hidden text-center sm:table-cell`}>TR</th>
                  <th scope="col" className={`${th} hidden text-center md:table-cell`}>Min.</th>
                </tr>
              </thead>
              <tbody>
                {res.data.map((p) => (
                  <tr key={p.player_id} className="border-b border-slate-800/80 last:border-0 hover:bg-slate-800/40">
                    <td className="tabular py-2.5 text-center font-display text-sm font-bold text-gol-300">{p.jersey_number || '-'}</td>
                    <td className="py-2.5">
                      <button type="button" onClick={() => setSelected(p)} aria-label={`Ver estadísticas de ${p.name}`} className="flex w-full items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gol-400 md:gap-3">
                        <Avatar className="size-7 border border-slate-700 md:size-8">
                          {p.photo && <AvatarImage src={p.photo} alt="" />}
                          <AvatarFallback className="bg-slate-800 text-[10px] text-gol-300 md:text-xs" aria-hidden="true">{initials(p.name)}</AvatarFallback>
                        </Avatar>
                        <span className="truncate text-xs font-medium text-white hover:text-gol-300 md:text-sm">{p.name}</span>
                      </button>
                    </td>
                    <td className="hidden py-2.5 text-xs text-slate-500 sm:table-cell md:text-sm">{p.position || '-'}</td>
                    <td className={`${num} text-slate-300`}>{p.matches_played}</td>
                    <td className={`${num} font-bold text-white`}>{p.goals}</td>
                    <td className={`${num} hidden text-slate-300 sm:table-cell`}>{p.assists}</td>
                    <td className={`${num} hidden sm:table-cell ${p.yellow_cards ? 'text-yellow-300' : 'text-slate-600'}`}>{p.yellow_cards}</td>
                    <td className={`${num} hidden sm:table-cell ${p.red_cards ? 'text-red-400' : 'text-slate-600'}`}>{p.red_cards}</td>
                    <td className={`${num} hidden text-slate-400 md:table-cell`}>{p.minutes_played}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
      <PlayerDetailDialog player={selected} onClose={() => setSelected(null)} />
    </>
  )
}
