export const POSITIONS = [
  'GK',
  'RB', 'CB', 'LB', 'RWB', 'LWB',
  'CDM', 'CM', 'CAM', 'RM', 'LM',
  'RW', 'LW', 'ST',
] as const

export type Position = (typeof POSITIONS)[number]

export type Foot = 'L' | 'R' | 'B'

export interface Player {
  id: string
  name: string
  number?: number
  /** Ordered by preference: first entry is the natural position. */
  positions: Position[]
  /** Manager's own ability rating, 1–10. */
  rating: number
  foot: Foot
  active: boolean
  notes?: string
}

export interface Slot {
  id: string
  pos: Position
  /** 0 = left touchline, 100 = right touchline (from our attacking view). */
  x: number
  /** 0 = our goal line, 100 = opponent goal line. */
  y: number
}

export interface Formation {
  id: string
  name: string
  slots: Slot[]
}

/** A point on the board, in the same % space as a Slot. */
export interface BoardPoint { x: number; y: number }

export type ArrowKind = 'run' | 'pass'
export type ArrowColor = 'yellow' | 'white' | 'red'

/** A drawn arrow: solid for a player's run, dashed for a pass. */
export interface Arrow {
  id: string
  kind: ArrowKind
  color: ArrowColor
  /** Simplified path from tail to tip (2 points = straight). */
  points: BoardPoint[]
}

/** slotId -> playerId (or null when the slot is empty). */
export type Assignments = Record<string, string | null>

export interface PlayerMatchStat {
  playerId: string
  /** Position played (from the slot) — null for unused subs. */
  pos: Position | null
  started: boolean
  goals: number
  assists: number
  /** Manager's match rating, 1–10. Optional. */
  rating?: number
  yellow?: boolean
  red?: boolean
}

export type MatchStatus = 'planned' | 'played'

export interface Match {
  id: string
  date: string // ISO yyyy-mm-dd
  opponent: string
  venue: 'H' | 'A'
  status: MatchStatus
  /** Formation label, e.g. "4-4-2" — used to group results. */
  formationId: string
  /** Where each magnet stood on the board. Missing on older matches (preset layout). */
  shape?: Slot[]
  /** Arrows drawn on the board for this match. */
  arrows?: Arrow[]
  lineup: Assignments
  bench: string[]
  goalsFor: number
  goalsAgainst: number
  stats: PlayerMatchStat[]
  notes: string
  whatWorked: string
  toImprove: string
}

export type Result = 'W' | 'D' | 'L'

/** Players per side, goalkeeper included. */
export type Format = 7 | 9 | 11
export const FORMATS: Format[] = [11, 9, 7]
