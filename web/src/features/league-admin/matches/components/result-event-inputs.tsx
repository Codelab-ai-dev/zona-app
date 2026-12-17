import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

import type { Player } from '../api'
import type { CardType, GoalType } from '../types'

const FIELD = 'h-9 border-white/15 bg-white/5 text-sm text-white'
const NATIVE_SELECT = `${FIELD} w-full rounded-md border px-2 [color-scheme:dark]`

interface BaseProps {
  teamName: string
  players: Player[]
  minute: number
  playerId: string
  onMinute: (minute: number) => void
  onPlayer: (playerId: string) => void
  onRemove: () => void
}

const playerLabel = (p: Player) => `${p.name}${p.jersey_number ? ` #${p.jersey_number}` : ''}`

/** Minute + player on the first line, the event's extra fields below, remove at the right. */
function EventFields({ teamName, players, minute, playerId, onMinute, onPlayer, onRemove, children }: BaseProps & { children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
      <div className="flex items-center gap-2">
        <div className="relative w-[4.5rem] shrink-0">
          <Input
            type="number"
            aria-label={`Minuto (${teamName})`}
            min="1"
            max="120"
            value={minute}
            onChange={(e) => onMinute(Number(e.target.value))}
            className={`${FIELD} pl-2 pr-5 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-white/40" aria-hidden="true">'</span>
        </div>
        <Select value={playerId} onValueChange={onPlayer}>
          <SelectTrigger className={`${FIELD} min-w-0 flex-1 [&>span]:truncate`} aria-label={`Jugador (${teamName})`}>
            <SelectValue placeholder="Seleccionar jugador" />
          </SelectTrigger>
          <SelectContent>
            {players.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {playerLabel(p)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={onRemove}
          title="Eliminar"
          className="size-9 shrink-0 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          <span className="sr-only">Eliminar</span>
        </Button>
      </div>
      <div className="flex gap-2 [&>*]:min-w-0 [&>*]:flex-1">{children}</div>
    </div>
  )
}

const NO_ASSIST = 'none'

export function GoalInput({
  goalType,
  onGoalType,
  assistId,
  onAssist,
  ...base
}: BaseProps & { goalType: GoalType; onGoalType: (t: GoalType) => void; assistId: string; onAssist: (playerId: string) => void }) {
  return (
    <EventFields {...base}>
      <Select value={assistId || NO_ASSIST} onValueChange={(v) => onAssist(v === NO_ASSIST ? '' : v)}>
        <SelectTrigger className={`${FIELD} w-full [&>span]:truncate`} aria-label={`Asistencia (${base.teamName})`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_ASSIST}>Sin asistencia</SelectItem>
          {base.players
            .filter((p) => p.id !== base.playerId)
            .map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {playerLabel(p)}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <select
        aria-label={`Tipo de gol (${base.teamName})`}
        value={goalType}
        onChange={(e) => onGoalType(e.target.value as GoalType)}
        className={NATIVE_SELECT}
      >
        <option value="normal">Normal</option>
        <option value="penalty">Penal</option>
        <option value="own_goal">Autogol</option>
        <option value="free_kick">Tiro libre</option>
      </select>
    </EventFields>
  )
}

export function CardInput({ cardType, onCardType, ...base }: BaseProps & { cardType: CardType; onCardType: (t: CardType) => void }) {
  return (
    <EventFields {...base}>
      <div className="flex items-center gap-2">
        <span
          className={`h-5 w-3.5 shrink-0 rounded-[3px] ${cardType === 'red' ? 'bg-red-500' : 'bg-yellow-400'}`}
          aria-hidden="true"
        />
        <select
          aria-label={`Tipo de tarjeta (${base.teamName})`}
          value={cardType}
          onChange={(e) => onCardType(e.target.value as CardType)}
          className={NATIVE_SELECT}
        >
          <option value="yellow">Amarilla</option>
          <option value="red">Roja</option>
        </select>
      </div>
    </EventFields>
  )
}
