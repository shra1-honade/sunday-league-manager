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

/** An opposition player on the board. */
export interface Marker { id: string; x: number; y: number; n: number }

/** A short text label placed on the pitch. */
export interface Label { id: string; x: number; y: number; text: string }

/** Everything drawn on a board besides our own players. */
export interface Scene {
  arrows?: Arrow[]
  opponents?: Marker[]
  ball?: BoardPoint | null
  labels?: Label[]
}

export type PhaseKind = 'attack' | 'defend' | 'corner-for' | 'corner-against' | 'free-kick' | 'kick-off' | 'custom'

/** Another board for the same team: a phase of play or a set piece. */
export interface Phase extends Scene {
  id: string
  name: string
  kind: PhaseKind
  /** Where each of our slots stands in this phase (slots not listed use the line-up). */
  positions: Record<string, BoardPoint>
}

/** Captain and set-piece takers (player ids). */
export interface Roles {
  captain?: string
  penalties?: string
  freeKicks?: string
  cornersLeft?: string
  cornersRight?: string
}

/** A substitution: planned before the game, or what happened. */
export interface SubEvent {
  id: string
  minute: number
  /** Player going off (null when filling an empty spot). */
  off: string | null
  on: string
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
  opponents?: Marker[]
  ball?: BoardPoint | null
  labels?: Label[]
  phases?: Phase[]
  roles?: Roles
  /** Substitutions: the plan before the game, what happened after. */
  subs?: SubEvent[]
  /** Match length in minutes (defaults by format). */
  length?: number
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
