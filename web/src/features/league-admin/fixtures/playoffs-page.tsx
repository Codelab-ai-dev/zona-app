import { Plus, Trophy } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/lib/utils'

import { QueryState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useLeagueTournaments } from '@/features/leagues/api'

import { useTeamsByLeague, useTournamentMatches } from './api'
import { PlayoffGenerateDialog } from './components/playoff-generate-dialog'
import { PlayoffBracket } from './playoff-bracket'

interface PlayoffsPageProps {
  leagueId: string
}

const LABELS = {
  knockout: {
    title: 'Fase de Eliminación Directa',
    description: 'Configura y genera el bracket de eliminación directa',
    button: 'Generar Eliminación',
    how: '¿Cómo funciona la Eliminación Directa?',
  },
  group_knockout: {
    title: 'Fase de Eliminación',
    description: 'Configura y genera el bracket de eliminación para los equipos clasificados de la fase de grupos',
    button: 'Generar Eliminación',
    how: '¿Cómo funciona la Fase de Eliminación?',
  },
  league: {
    title: 'Fase de Liguilla',
    description: 'Configura y genera el bracket de playoffs al finalizar la fase regular',
    button: 'Generar Liguilla',
    how: '¿Cómo funciona la Liguilla?',
  },
} as const

const AUTO_FORMAT = ['4. Formato automático:', 'Los emparejamientos se crean automáticamente: 1° vs 8°, 2° vs 7°, etc. (para 8 equipos) o 1° vs 4°, 2° vs 3° (para 4 equipos). Las siguientes rondas se crean solas con los ganadores; los empates se definen por penales.']

const STEPS: Record<keyof typeof LABELS, string[][]> = {
  knockout: [
    ['1. Selecciona los equipos:', 'Elige manualmente los 4 u 8 equipos que participarán en el torneo de eliminación directa.'],
    ['2. Configura el formato:', 'Define si habrá partidos de ida y vuelta, partido por el tercer lugar, fechas y horarios.'],
    ['3. Genera el bracket:', 'El sistema creará automáticamente los emparejamientos según el orden seleccionado.'],
    AUTO_FORMAT,
  ],
  group_knockout: [
    ['1. Finaliza la fase de grupos:', 'Asegúrate de que todos los partidos de la fase de grupos estén finalizados y los resultados ingresados correctamente.'],
    ['2. Carga equipos clasificados:', 'Con el botón de equipos clasificados se cargan los equipos que avanzaron de cada grupo según la configuración del torneo.'],
    ['3. Ajusta manualmente:', 'Puedes modificar el orden de los equipos clasificados si es necesario.'],
    ['4. Genera la eliminación:', 'Los emparejamientos se crean automáticamente basándose en las posiciones de los grupos.'],
  ],
  league: [
    ['1. Finaliza la fase regular:', 'Asegúrate de que todos los partidos de la fase regular estén finalizados y los resultados ingresados correctamente.'],
    ['2. Genera la liguilla:', 'Sin elegir equipos, el sistema toma la tabla de posiciones y selecciona los primeros 4 u 8 equipos según el formato elegido.'],
    ['3. Ajusta manualmente:', 'Puedes elegir y ordenar los equipos clasificados si hay criterios especiales de desempate.'],
    AUTO_FORMAT,
  ],
}

const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl'

/** Playoffs management page for league admins: generate the bracket and see it. */
export function PlayoffsPage({ leagueId }: PlayoffsPageProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedTournamentId, setSelectedTournamentId] = useState('')

  const tournaments = useLeagueTournaments(leagueId)
  const teams = useTeamsByLeague(leagueId)
  const playoffMatches = useTournamentMatches(selectedTournamentId, { phase: 'playoffs' })
  const tournamentList = tournaments.data?.data ?? []
  const selected = tournamentList.find((t) => t.id === selectedTournamentId)
  const format = selected?.tournament_format
  const kind = format === 'knockout' || format === 'group_knockout' ? format : 'league'
  const labels = LABELS[kind]
  const teamNames = Object.fromEntries((teams.data?.data ?? []).map((t) => [t.id, t.name]))

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">{labels.title}</h1>
          <p className="text-sm text-white/60">{labels.description}</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="h-9 w-fit border-0 bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300">
          <Plus className="size-4" aria-hidden="true" />
          {labels.button}
        </Button>
      </div>

      <PlayoffGenerateDialog
        leagueId={leagueId}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        tournaments={tournamentList}
        tournamentId={selectedTournamentId}
        onTournamentChange={setSelectedTournamentId}
        title={`Configurar ${labels.title.replace('Fase de ', '')}`}
        description="Configura los parámetros para generar automáticamente la llave de eliminación."
      />

      <section aria-labelledby="bracket-title" className={cn(panel, 'space-y-5 p-4 sm:p-5')}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="bracket-title" className="flex items-center gap-2 text-base font-semibold text-white">
              <Trophy className="size-4 text-gol-300" aria-hidden="true" />
              Llave Generada
            </h2>
            <p className="text-sm text-white/60">{selected ? selected.name : 'Elige el torneo para ver su llave'}</p>
          </div>
          <Select value={selectedTournamentId} onValueChange={setSelectedTournamentId}>
            <SelectTrigger id="bracket-tournament" aria-label="Ver llave del torneo" className="h-10 w-full border-white/15 bg-white/5 text-white md:w-72">
              <SelectValue placeholder="Selecciona un torneo" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-slate-900">
              {tournamentList.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-white">
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedTournamentId ? (
          <QueryState
            query={playoffMatches}
            isEmpty={(res) => res.data.length === 0}
            empty={
              <p className="rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-white/60">
                No hay llave generada aún. Usa el botón {labels.button} para crear una.
              </p>
            }
          >
            {(res) => <PlayoffBracket matches={res.data} teamNames={teamNames} />}
          </QueryState>
        ) : (
          <p className="rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-white/60">Selecciona un torneo arriba para ver su llave</p>
        )}
      </section>

      <section aria-labelledby="how-title" className={cn(panel, 'p-4 sm:p-5')}>
        <h2 id="how-title" className="mb-4 text-base font-semibold text-white">
          {labels.how}
        </h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {STEPS[kind].map(([lead, text], i) => (
            <li key={lead} className="flex gap-3 rounded-xl border border-white/10 bg-slate-950/40 p-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gol-400/15 text-xs font-bold text-gol-300" aria-hidden="true">
                {i + 1}
              </span>
              <p className="text-sm text-white/70">
                <strong className="block text-white">{lead!.replace(/^\d+\.\s*/, '').replace(/:$/, '')}</strong>
                {text}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </section>
  )
}
