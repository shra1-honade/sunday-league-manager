import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Arrow, Assignments, Format, Match, Player, PlayerMatchStat, Slot } from './types'
import { shapeLabel, slotsOf } from './lib/formations'

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export interface Draft {
  /** Preset the board started from (label is recomputed from `shape`). */
  formationId: string
  /** Free-form magnet positions; falls back to the preset's slots. */
  shape?: Slot[]
  /** Runs and passes drawn on the board. */
  arrows?: Arrow[]
  assignments: Assignments
  /** Players marked unavailable for the next game. */
  unavailable: string[]
}

export interface AppData {
  teamName: string
  /** Players per side. Older data has none: 11-a-side. */
  format?: Format
  players: Player[]
  matches: Match[]
  draft: Draft
}

interface Actions {
  setTeamName: (name: string) => void
  setFormat: (format: Format) => void
  upsertPlayer: (p: Player) => void
  removePlayer: (id: string) => void
  setDraft: (patch: Partial<Draft>) => void
  saveDraftAsMatch: (info: Pick<Match, 'date' | 'opponent' | 'venue'>) => string
  upsertMatch: (m: Match) => void
  removeMatch: (id: string) => void
  replaceAll: (data: AppData) => void
}

export const EMPTY: AppData = {
  teamName: 'My Sunday XI',
  format: 11,
  players: [],
  matches: [],
  draft: { formationId: '4-4-2', assignments: {}, unavailable: [] },
}

/** Build the initial per-player stat rows from a lineup. */
export function statsFromLineup(slots: Slot[], lineup: Assignments, bench: string[]): PlayerMatchStat[] {
  const starters: PlayerMatchStat[] = slots
    .filter((s) => lineup[s.id])
    .map((s) => ({ playerId: lineup[s.id]!, pos: s.pos, started: true, goals: 0, assists: 0 }))
  const subs: PlayerMatchStat[] = bench.map((id) => ({
    playerId: id, pos: null, started: false, goals: 0, assists: 0,
  }))
  return [...starters, ...subs]
}

export const useStore = create<AppData & Actions>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      setTeamName: (teamName) => set({ teamName }),
      setFormat: (format) => set({ format }),
      upsertPlayer: (p) =>
        set((s) => ({
          players: s.players.some((x) => x.id === p.id)
            ? s.players.map((x) => (x.id === p.id ? p : x))
            : [...s.players, p],
        })),
      removePlayer: (id) =>
        set((s) => ({
          players: s.players.filter((p) => p.id !== id),
          draft: {
            ...s.draft,
            assignments: Object.fromEntries(
              Object.entries(s.draft.assignments).map(([k, v]) => [k, v === id ? null : v]),
            ),
          },
        })),
      setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
      saveDraftAsMatch: (info) => {
        const { draft, players } = get()
        const inXI = new Set(Object.values(draft.assignments).filter(Boolean))
        const bench = players
          .filter((p) => p.active && !draft.unavailable.includes(p.id) && !inXI.has(p.id))
          .map((p) => p.id)
        const slots = slotsOf(draft)
        const match: Match = {
          id: uid(),
          ...info,
          status: 'planned',
          formationId: shapeLabel(slots),
          shape: slots,
          arrows: draft.arrows ?? [],
          lineup: { ...draft.assignments },
          bench,
          goalsFor: 0,
          goalsAgainst: 0,
          stats: statsFromLineup(slots, draft.assignments, bench),
          notes: '',
          whatWorked: '',
          toImprove: '',
        }
        set((s) => ({ matches: [...s.matches, match] }))
        return match.id
      },
      upsertMatch: (m) =>
        set((s) => ({
          matches: s.matches.some((x) => x.id === m.id)
            ? s.matches.map((x) => (x.id === m.id ? m : x))
            : [...s.matches, m],
        })),
      removeMatch: (id) => set((s) => ({ matches: s.matches.filter((m) => m.id !== id) })),
      replaceAll: (data) => set({ ...EMPTY, ...data }),
    }),
    { name: 'sunday-league-manager', version: 1 },
  ),
)

export function exportData(): AppData {
  const { teamName, format, players, matches, draft } = useStore.getState()
  return { teamName, format, players, matches, draft }
}

export function isAppData(x: unknown): x is AppData {
  const d = x as AppData
  return !!d && Array.isArray(d.players) && Array.isArray(d.matches)
}
