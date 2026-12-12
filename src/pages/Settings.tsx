import { useRef, useState } from 'react'
import { Button, Card } from '../components/ui'
import { demoData } from '../lib/demo'
import { EMPTY, exportData, isAppData, useStore } from '../store'

export default function Settings() {
  const { teamName, setTeamName, replaceAll } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  function download() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${teamName.replace(/\W+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function upload(file: File) {
    try {
      const data = JSON.parse(await file.text())
      if (!isAppData(data)) throw new Error('Not a Sunday League Manager backup')
      if (confirm('Replace all current data with this backup?')) {
        replaceAll(data)
        setMsg(`Imported ${data.players.length} players and ${data.matches.length} matches.`)
      }
    } catch (e) {
      setMsg(`Import failed: ${(e as Error).message}`)
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <Card title="Team">
        <div className="flex flex-col gap-1">
          <label>Team name</label>
          <input value={teamName} onChange={(e) => setTeamName(e.target.value)} />
        </div>
      </Card>
      <Card title="Data">
        <p className="mb-3 text-sm text-slate-400">
          Everything is saved in this browser. Export a backup regularly, or to move data to another device.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={download}>Export backup (JSON)</Button>
          <Button onClick={() => fileRef.current?.click()}>Import backup</Button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
        {msg && <p className="mt-2 text-sm text-emerald-300">{msg}</p>}
      </Card>
      <Card title="Danger zone">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => confirm('Replace your data with demo data?') && replaceAll(demoData())}>Load demo data</Button>
          <Button variant="danger" onClick={() => confirm('Delete ALL players and matches?') && replaceAll(EMPTY)}>Reset everything</Button>
        </div>
      </Card>
    </div>
  )
}
