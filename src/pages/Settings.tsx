import { useRef, useState } from 'react'
import { confirmDialog } from '../components/Confirm'
import { Button, Card } from '../components/ui'
import { demoData } from '../lib/demo'
import { EMPTY, exportData, isAppData, useStore, type AppData } from '../store'
import { getDownloads, isArtifactHost, useSync } from '../sync'

export default function Settings() {
  const { teamName, setTeamName, replaceAll } = useStore()
  const sync = useSync()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [paste, setPaste] = useState('')

  const filename = () => `${teamName.replace(/\W+/g, '-').toLowerCase()}-${new Date().toLocaleDateString('en-CA')}.json`
  const json = () => JSON.stringify(exportData(), null, 2)

  async function download() {
    const d = getDownloads()
    try {
      if (d) {
        await d.save({ filename: filename(), data: json() })
      } else if (isArtifactHost()) {
        setMsg('Downloads aren’t available here — use Copy backup instead.')
        return
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' }))
        a.download = filename()
        a.click()
        URL.revokeObjectURL(a.href)
      }
      setMsg('Backup saved.')
    } catch {
      setMsg('Download was cancelled.')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(json())
      setMsg('Backup copied — paste it into a note or email to yourself.')
    } catch {
      setMsg('Couldn’t copy to the clipboard in this browser.')
    }
  }

  async function importText(text: string) {
    try {
      const data: unknown = JSON.parse(text)
      if (!isAppData(data)) throw new Error('this isn’t a Sunday League Manager backup')
      const d = data as AppData
      if (await confirmDialog(`Replace all current data with this backup (${d.players.length} players, ${d.matches.length} matches)?`, { ok: 'Replace', danger: true })) {
        replaceAll(d)
        setPaste('')
        setMsg(`Imported ${d.players.length} players and ${d.matches.length} matches.`)
      }
    } catch (e) {
      setMsg(`Import failed: ${(e as Error).message}`)
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <Card title="Team">
        <div className="flex flex-col gap-1">
          <label htmlFor="team-name">Team name</label>
          <input id="team-name" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
        </div>
      </Card>
      <Card title="Data">
        <p className="mb-3 text-sm text-slate-400">
          {sync.status === 'local'
            ? 'Everything is saved in this browser. Export a backup regularly, or to move to another device.'
            : 'Your team is saved to your Claude account and syncs across your devices. You can still keep a backup file.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={download}>Download backup</Button>
          <Button onClick={copy}>Copy backup</Button>
          <Button onClick={() => fileRef.current?.click()}>Import from file</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importText(await f.text()) }} />
        </div>
        <div className="mt-3 flex flex-col gap-1">
          <label htmlFor="paste">…or paste a backup</label>
          <textarea id="paste" rows={3} value={paste} placeholder='{"teamName": …}' onChange={(e) => setPaste(e.target.value)} />
          <div><Button disabled={!paste.trim()} onClick={() => importText(paste)}>Import pasted backup</Button></div>
        </div>
        {msg && <p className="mt-2 text-sm text-emerald-300">{msg}</p>}
      </Card>
      <Card title="Danger zone">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => confirmDialog('Replace your data with demo data?', { ok: 'Load demo', danger: true }).then((ok) => ok && replaceAll(demoData()))}>Load demo data</Button>
          <Button variant="danger" onClick={() => confirmDialog('Delete ALL players and matches? This can’t be undone.', { ok: 'Delete everything', danger: true }).then((ok) => ok && replaceAll(EMPTY))}>Reset everything</Button>
        </div>
      </Card>
    </div>
  )
}
