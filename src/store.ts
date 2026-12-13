import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Arrow, BoardPoint, Label, Marker, Phase, Roles, SubEvent, Assignments, Format, Match, Player, PlayerMatchStat, Slot } from './types'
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
  opponents?: Marker[]
  ball?: BoardPoint | null
  labels?: Label[]
  /** Extra boards: phases of play and set pieces. */
  phases?: Phase[]
  roles?: Roles
  /** Planned substitutions. */
  subPlan?: SubEvent[]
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
  /** Finished (or skipped) the first-run setup. Missing on older data: decided by whether any data exists. */
  onboarded?: boolean
}

interface Actions {
  setOnboarded: (v: boolean) => void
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
  onboarded: false,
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
      setOnboarded: (onboarded) => set({ onboarded }),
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
          opponents: draft.opponents ?? [],
          ball: draft.ball ?? null,
          labels: draft.labels ?? [],
          phases: draft.phases ?? [],
          roles: draft.roles ?? {},
          subs: draft.subPlan ?? [],
          length: defaultLength(get().format ?? 11),
          lineup: { ...draft.assignments },
          bench,
          goalsFor: 0,
          goalsAgainst: 0,
          stats: withPlannedSubs(statsFromLineup(slots, draft.assignments, bench), draft.subPlan ?? []),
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
      replaceAll: (data) => set({ ...EMPTY, ...data, onboarded: data.onboarded ?? (data.players.length > 0 || data.matches.length > 0) }),
    }),
    { name: 'sunday-league-manager', version: 1 },
  ),
)

export function exportData(): AppData {
  const { teamName, format, players, matches, draft, onboarded } = useStore.getState()
  return { teamName, format, players, matches, draft, onboarded }
}

export function isAppData(x: unknown): x is AppData {
  const d = x as AppData
  return !!d && Array.isArray(d.players) && Array.isArray(d.matches)
}

/** Usual Sunday league match length by players per side. */
export const defaultLength = (format: Format) => (format === 11 ? 90 : format === 9 ? 60 : 50)

/** The board extras a match carries, to load it back onto the board. */
export function draftFromMatch(m: Match, slots: Slot[]): Partial<Draft> {
  return {
    formationId: m.formationId, shape: slots, assignments: { ...m.lineup },
    arrows: m.arrows ?? [], opponents: m.opponents ?? [], ball: m.ball ?? null, labels: m.labels ?? [],
    phases: m.phases ?? [], roles: m.roles ?? {}, subPlan: m.status === 'planned' ? (m.subs ?? []) : [],
  }
}

/** Players due to come on in the sub plan count as playing, in the position of the player they replace. */
function withPlannedSubs(stats: PlayerMatchStat[], subs: SubEvent[]): PlayerMatchStat[] {
  return stats.map((s) => {
    const e = subs.find((x) => x.on === s.playerId)
    if (!e || s.started || s.pos) return s
    return { ...s, pos: stats.find((x) => x.playerId === e.off)?.pos ?? null }
  })
}
