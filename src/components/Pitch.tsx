import type { Assignments, Formation, Player } from '../types'
import { playerFit } from '../lib/positions'
import { fitColor } from './ui'

function shortName(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts.length > 1 ? parts[parts.length - 1] : name
}

export function Pitch({
  formation,
  assignments,
  players,
  selectedSlot,
  onSlotClick,
}: {
  formation: Formation
  assignments: Assignments
  players: Player[]
  selectedSlot?: string | null
  onSlotClick?: (slotId: string) => void
}) {
  const byId = new Map(players.map((p) => [p.id, p]))
  return (
    <div className="pitch relative mx-auto aspect-[68/100] w-full max-w-md overflow-hidden rounded-xl border-2 border-emerald-200/40">
      {/* markings */}
      <div className="absolute inset-3 rounded border border-white/40" />
      <div className="absolute left-3 right-3 top-1/2 border-t border-white/40" />
      <div className="absolute left-1/2 top-1/2 h-[18%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40" />
      <div className="absolute bottom-3 left-1/2 h-[14%] w-[50%] -translate-x-1/2 border border-b-0 border-white/40" />
      <div className="absolute left-1/2 top-3 h-[14%] w-[50%] -translate-x-1/2 border border-t-0 border-white/40" />

      {formation.slots.map((slot) => {
        const player = byId.get(assignments[slot.id] ?? '')
        const fit = player ? playerFit(player, slot.pos) : null
        const selected = selectedSlot === slot.id
        return (
          <button
            key={slot.id}
            type="button"
            onClick={() => onSlotClick?.(slot.id)}
            disabled={!onSlotClick}
            style={{ left: `${slot.x}%`, top: `${100 - slot.y}%` }}
            className="absolute flex w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 disabled:cursor-default"
            title={player ? `${player.name} at ${slot.pos} — fit ${Math.round(fit! * 100)}%` : `Empty ${slot.pos}`}
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-bold shadow-lg transition
                ${selected ? 'scale-110 border-yellow-300 ring-4 ring-yellow-300/40' : 'border-white/80'}
                ${player ? fitColor(fit!) : 'bg-slate-900/70 text-slate-300'}`}
            >
              {player?.number ?? slot.pos}
            </span>
            <span className="max-w-full truncate rounded bg-black/60 px-1.5 text-[11px] font-medium leading-4 text-white">
              {player ? shortName(player.name) : slot.pos}
            </span>
          </button>
        )
      })}
    </div>
  )
}
