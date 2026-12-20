import { CalendarDays, Edit, Link2, Shirt } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { QueryState } from '@/components/states'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { crestImageClass } from '@/lib/crest'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

import { useTeam, useUpdateTeam } from '../api'
import { TeamForm } from '../components/team-form'
import { glassCard } from '../glass'
import type { Team, UpdateTeamRequest } from '../types'
import { formatDate, initials } from '../utils'
import { PlayerStatisticsPage } from './player-statistics-page'

/** The home kit colors that are set, in kit order. */
function homeKit(team: Team): string[] {
  return [team.home_primary_color, team.home_secondary_color, team.home_accent_color].filter((c): c is string => Boolean(c))
}

/** Top band of the club card: the home kit colors, or the Zona Gol stripe when there are none. */
function KitBand({ colors }: { colors: string[] }) {
  if (colors.length === 0) return <div className="h-16 gol-stripes bg-gol-400/10 sm:h-20" aria-hidden="true" />
  return (
    <div className="relative flex h-16 sm:h-20" aria-hidden="true">
      {colors.map((c, i) => (
        <div key={`${c}-${i}`} className="h-full" style={{ backgroundColor: c, flexGrow: i === 0 ? 3 : 1 }} />
      ))}
      {/* Softens solid kit colors so the band reads as a backdrop, not a block. */}
      <div className="gol-stripes absolute inset-0 bg-gradient-to-b from-slate-950/10 to-slate-950/55" />
    </div>
  )
}

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
      <span className="mt-0.5 text-white/60" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-white/60">{label}</dt>
        <dd className="mt-0.5 truncate text-sm font-medium text-white">{children}</dd>
      </div>
    </div>
  )
}

function ClubCard({ team, onEdit }: { team: Team; onEdit: ReactNode }) {
  const kit = homeKit(team)
  return (
    <Card className={cn(glassCard, 'gap-0 overflow-hidden p-0 sm:p-0')}>
      <KitBand colors={kit} />
      <CardContent className="px-4 pb-5 sm:px-6 sm:pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <Avatar className="-mt-10 size-20 shrink-0 border-4 border-slate-900 shadow-xl sm:-mt-12 sm:size-24">
              {team.logo && <AvatarImage src={team.logo} alt={`Escudo de ${team.name}`} className={crestImageClass} />}
              <AvatarFallback className="bg-slate-800 text-xl font-bold text-gol-300 sm:text-2xl">{initials(team.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 pt-3">
              <h2 className="truncate font-display text-2xl font-extrabold tracking-[-0.02em] text-white sm:text-3xl">{team.name}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
                    team.is_active ? 'border-gol-400/30 bg-gol-400/10 text-gol-300' : 'border-white/20 bg-white/5 text-white/70',
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', team.is_active ? 'bg-gol-400' : 'bg-white/50')} aria-hidden="true" />
                  {team.is_active ? 'Activo' : 'Inactivo'}
                </span>
                {team.group_name && (
                  <span className="rounded-full border border-white/20 bg-white/5 px-2 py-0.5 text-xs font-medium text-white/80">Grupo {team.group_name}</span>
                )}
              </div>
            </div>
          </div>
          {onEdit}
        </div>

        <p className={cn('mt-5 max-w-3xl text-sm leading-relaxed sm:text-base', team.description ? 'text-white/80' : 'text-white/50 italic')}>
          {team.description || 'Sin descripción. Usa “Editar” para contar la historia del equipo.'}
        </p>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <Fact icon={<CalendarDays className="size-4" />} label="En Zona Gol desde">
            {formatDate(team.created_at)}
          </Fact>
          <Fact icon={<Link2 className="size-4" />} label="Dirección pública">
            /{team.slug}
          </Fact>
          <Fact icon={<Shirt className="size-4" />} label="Uniforme local">
            {kit.length > 0 ? (
              <span className="flex items-center gap-1.5">
                {kit.map((c, i) => (
                  <span key={`${c}-${i}`} title={c} className="size-4 rounded-full border border-white/30" style={{ backgroundColor: c }} />
                ))}
                <span className="sr-only">{kit.join(', ')}</span>
              </span>
            ) : (
              <span className="text-white/50">Sin colores</span>
            )}
          </Fact>
        </dl>
      </CardContent>
    </Card>
  )
}

/** Mi Equipo section: the club card with its edit dialog, then the squad. */
export function TeamInfoPage({ teamId }: { teamId: string }) {
  const team = useTeam(teamId)
  const updateTeam = useUpdateTeam()
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const handleUpdateTeam = async (data: UpdateTeamRequest) => {
    // Errors propagate to the form, which maps 422 fields onto its inputs.
    await updateTeam.mutateAsync({ teamId, data })
    setIsDialogOpen(false)
  }

  return (
    <div className="space-y-6 md:space-y-8">
      <QueryState query={team} loadingLabel="Cargando información del equipo…">
        {(data) => (
          <ClubCard
            team={data}
            onEdit={
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="h-10 w-full border-white/20 bg-white/10 text-white hover:bg-white/20 sm:mt-3 sm:w-auto">
                    <Edit className="mr-2 size-4" aria-hidden="true" />
                    Editar
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-slate-900 border-slate-700">
                  <DialogHeader>
                    <DialogTitle className="text-white">Editar Información del Equipo</DialogTitle>
                    <DialogDescription className="text-slate-400">Actualiza los detalles del equipo</DialogDescription>
                  </DialogHeader>
                  <TeamForm initialData={data} onSubmit={handleUpdateTeam} isLoading={updateTeam.isPending} />
                </DialogContent>
              </Dialog>
            }
          />
        )}
      </QueryState>

      <PlayerStatisticsPage teamId={teamId} />
    </div>
  )
}
