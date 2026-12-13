/**
 * Cloud sync for when the app runs as a claude.ai artifact: the `db`
 * capability stores one document per player and per match, plus a
 * `team/meta` document (team name + current team sheet), and syncs them
 * live across the user's devices. Outside claude.ai this is a no-op and
 * the store keeps using localStorage.
 */
import { create } from 'zustand'
import { EMPTY, useStore } from './store'
import type { Format, Match, Player } from './types'

export type SyncStatus = 'local' | 'connecting' | 'saved' | 'saving' | 'offline' | 'readonly' | 'error'

export const useSync = create<{ status: SyncStatus; message: string }>(() => ({
  status: 'local',
  message: 'Saved on this device',
}))

type Body = Record<string, unknown>
interface Snap { id: string; data(): Body | undefined; exists: boolean }
interface QSnap { docs: Snap[]; metadata: { fromCache: boolean } }
interface DocRef {
  set(b: Body): Promise<void>
  delete(): Promise<void>
  onSnapshot(n: (s: Snap & { metadata: { fromCache: boolean } }) => void, e: (err: { code: string }) => void): () => void
}
interface DB {
  doc(path: string): DocRef
  collection(path: string): { onSnapshot(n: (s: QSnap) => void, e: (err: { code: string }) => void): () => void }
}

const MAX_CONCURRENT = 4

/** The team/meta document as JSON, in one fixed shape so local and remote copies compare equal. */
const metaJson = (m: Body) => JSON.stringify({ teamName: m.teamName, draft: m.draft, format: m.format ?? 11, onboarded: m.onboarded ?? true })
const META = 'team/meta'

export async function startCloudSync(): Promise<void> {
  const claude = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude
  if (!claude || typeof claude.use !== 'function') return

  const setStatus = (status: SyncStatus, message: string) => useSync.setState({ status, message })
  setStatus('connecting', 'Loading your team…')

  let loaded = false
  const timer = setTimeout(() => {
    if (!loaded) setStatus('offline', "Can't reach your saved data yet — changes won't be saved")
  }, 10_000)

  const db = (await claude.use('db').catch(() => null)) as DB | null
  if (!db) {
    clearTimeout(timer)
    setStatus('local', 'Cloud save unavailable — saved on this device only')
    return
  }

  // What the server is known to hold, as JSON, keyed by doc path.
  const remote = new Map<string, string>()
  // Writes waiting (body, or null = delete) and in flight, keyed by doc path.
  const queue = new Map<string, Body | null>()
  const inflight = new Set<string>()
  let applying = false
  let readonly = false

  const dirty = (path: string) => queue.has(path) || inflight.has(path)

  function refreshStatus() {
    if (readonly || !loaded) return
    if (queue.size || inflight.size) setStatus('saving', 'Saving…')
    else setStatus('saved', 'Saved to your account')
  }

  async function write(path: string, body: Body | null, retry = true): Promise<void> {
    try {
      if (body === null) await db!.doc(path).delete()
      else await db!.doc(path).set(body)
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'unavailable' && retry) {
        await new Promise((r) => setTimeout(r, 500 + Math.random() * 1000))
        return write(path, body, false)
      }
      if (code === 'invalid_argument') {
        readonly = true
        setStatus('readonly', 'View only — you can’t save changes to this team')
      } else if (code === 'quota_exceeded') {
        setStatus('error', 'Storage is full — delete old matches to keep saving')
      } else {
        setStatus('error', 'A change failed to save — check your connection')
      }
      remote.delete(path) // so the next local change retries it
    }
  }

  function pump() {
    for (const [path, body] of queue) {
      if (inflight.size >= MAX_CONCURRENT) break
      if (inflight.has(path)) continue
      queue.delete(path)
      inflight.add(path)
      write(path, body).finally(() => {
        inflight.delete(path)
        pump()
        refreshStatus()
      })
    }
    refreshStatus()
  }

  function schedule(path: string, body: Body | null) {
    if (readonly) return
    queue.set(path, body)
    pump()
  }

  function diffList(coll: 'players' | 'matches', list: { id: string }[]) {
    const ids = new Set<string>()
    for (const item of list) {
      const path = `${coll}/${item.id}`
      ids.add(path)
      const json = JSON.stringify(item)
      if (remote.get(path) !== json) {
        remote.set(path, json)
        schedule(path, JSON.parse(json))
      }
    }
    for (const path of [...remote.keys()]) {
      if (path.startsWith(coll + '/') && !ids.has(path)) {
        remote.delete(path)
        schedule(path, null)
      }
    }
  }

  let metaTimer: ReturnType<typeof setTimeout> | undefined
  function diffMeta() {
    clearTimeout(metaTimer)
    metaTimer = setTimeout(() => {
      metaTimer = undefined
      const { teamName, draft, format, onboarded } = useStore.getState()
      const json = metaJson({ teamName, draft, format, onboarded })
      if (remote.get(META) !== json) {
        remote.set(META, json)
        schedule(META, JSON.parse(json))
      }
    }, 400)
  }

  useStore.subscribe((s, prev) => {
    if (applying || !loaded || readonly) return
    if (s.players !== prev.players) diffList('players', s.players)
    if (s.matches !== prev.matches) diffList('matches', s.matches)
    if (s.teamName !== prev.teamName || s.draft !== prev.draft || s.format !== prev.format || s.onboarded !== prev.onboarded) diffMeta()
  })

  // ---- reading ----
  const first: { players?: Player[]; matches?: Match[]; meta?: Body | null } = {}

  function mergeList<T extends { id: string }>(coll: string, local: T[], docs: Snap[]): T[] {
    const out: T[] = []
    const seen = new Set<string>()
    for (const d of docs) {
      const path = `${coll}/${d.id}`
      seen.add(path)
      if (dirty(path)) {
        const mine = local.find((x) => x.id === d.id)
        if (mine) out.push(mine)
        continue
      }
      const item = { ...d.data(), id: d.id } as T
      remote.set(path, JSON.stringify(item))
      out.push(item)
    }
    for (const x of local) {
      const path = `${coll}/${x.id}`
      if (!seen.has(path) && dirty(path)) out.push(x)
    }
    for (const path of [...remote.keys()]) {
      if (path.startsWith(coll + '/') && !seen.has(path) && !dirty(path)) remote.delete(path)
    }
    return out
  }

  function apply(patch: Partial<ReturnType<typeof useStore.getState>>) {
    applying = true
    try {
      useStore.setState(patch)
    } finally {
      applying = false
    }
  }

  function maybeFinishLoading() {
    if (loaded || !first.players || !first.matches || first.meta === undefined) return
    loaded = true
    clearTimeout(timer)
    const meta = (first.meta ?? {}) as { teamName?: string; draft?: typeof EMPTY.draft; format?: Format; onboarded?: boolean }
    // The account copy is the source of truth: replace whatever this device had.
    apply({
      players: first.players,
      matches: first.matches,
      teamName: meta.teamName ?? EMPTY.teamName,
      format: meta.format ?? 11,
      draft: meta.draft ?? EMPTY.draft,
      onboarded: meta.onboarded ?? (first.players.length > 0 || first.matches.length > 0),
    })
    refreshStatus()
  }

  const onError = (e: { code: string }) => {
    clearTimeout(timer)
    if (!loaded) setStatus('error', 'Couldn’t load your saved team — reopen the page to try again')
    else if (e.code === 'revoked') setStatus('error', 'Lost connection to your saved data')
  }

  db.collection('players').onSnapshot((snap) => {
    if (snap.metadata.fromCache && !loaded) return
    const list = mergeList<Player>('players', useStore.getState().players, snap.docs)
    if (!loaded) {
      first.players = list
      maybeFinishLoading()
    } else apply({ players: list })
  }, onError)

  db.collection('matches').onSnapshot((snap) => {
    if (snap.metadata.fromCache && !loaded) return
    const list = mergeList<Match>('matches', useStore.getState().matches, snap.docs)
    if (!loaded) {
      first.matches = list
      maybeFinishLoading()
    } else apply({ matches: list })
  }, onError)

  db.doc(META).onSnapshot((snap) => {
    if (snap.metadata.fromCache && !loaded) return
    const body = snap.exists ? (snap.data() ?? null) : null
    if (!loaded) {
      if (body) remote.set(META, metaJson(body))
      first.meta = body
      maybeFinishLoading()
    } else if (body && !dirty(META) && !metaTimer) {
      remote.set(META, metaJson(body))
      apply({ teamName: body.teamName as string, draft: body.draft as typeof EMPTY.draft, format: (body.format as Format) ?? 11, ...(typeof body.onboarded === 'boolean' ? { onboarded: body.onboarded } : {}) })
    }
  }, onError)

  // Downloads capability, if granted — used by Settings → Export.
  claude.use('downloads').then((d) => { downloadsApi = d as DownloadsApi | null }).catch(() => {})
}

interface DownloadsApi { save(o: { filename: string; data: string | Blob }): Promise<unknown> }
let downloadsApi: DownloadsApi | null = null
export const getDownloads = () => downloadsApi
export const isArtifactHost = () =>
  typeof (window as unknown as { claude?: { use?: unknown } }).claude?.use === 'function'
