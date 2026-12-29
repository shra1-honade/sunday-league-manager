import { useRef, useState } from 'react'
import { confirmDialog } from '../components/Confirm'
import { Button, Field, Panel, Segmented } from '../components/ui'
import { formatLabel, formationsFor } from '../lib/formations'
import { FORMATS, type Format } from '../types'
import { demoData } from '../lib/demo'
import { EMPTY, exportData, isAppData, useStore, type AppData } from '../store'
import { getDownloads, isArtifactHost, useSync } from '../sync'
import { promptInstall, useInstall } from '../pwa'

export default function Settings() {
  const { teamName, setTeamName, replaceAll, setFormat, setDraft } = useStore()
  const format: Format = useStore((s) => s.format) ?? 11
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
    <div className="max-w-xl space-y-5">
      <h1 className="text-3xl leading-none">Settings</h1>
      <Panel title="Team">
        <Field label="Team name" htmlFor="team-name"><input id="team-name" value={teamName} onChange={(e) => setTeamName(e.target.value)} /></Field>
        <div className="mt-4">
          <label>Players per side</label>
          <div className="mt-1.5">
            <Segmented<string> label="Players per side" value={String(format)} options={FORMATS.map((f) => [String(f), formatLabel(f)])}
              onChange={(v) => { const f = Number(v) as Format; if (f !== format) { const first = formationsFor(f)[0]; setFormat(f); setDraft({ formationId: first.id, shape: first.slots, assignments: {} }) } }} />
          </div>
          <p className="mt-2 text-sm text-muted">Sets the formations on the board and how many players auto-pick chooses. Past matches keep their own line-ups.</p>
        </div>
      </Panel>
      <InstallPanel />
      <Panel title="Your data">
        <p className="mb-4 text-muted">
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
        <Field label="Or paste a backup" htmlFor="paste" className="mt-4">
          <textarea id="paste" rows={3} value={paste} placeholder="Paste the text from Copy backup here" onChange={(e) => setPaste(e.target.value)} />
        </Field>
        <Button className="mt-2" disabled={!paste.trim()} onClick={() => importText(paste)}>Import pasted backup</Button>
        {msg && <p role="status" className="mt-3 font-medium text-kit-deep">{msg}</p>}
      </Panel>
      <Panel title="Start over">
        <p className="mb-4 text-muted">Load a sample team to explore, or wipe everything to enter your real squad.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => confirmDialog('Replace everything with the sample team?', { ok: 'Load sample team', danger: true }).then((ok) => ok && replaceAll(demoData()))}>Load sample team</Button>
          <Button variant="danger" onClick={() => confirmDialog('Delete ALL players and matches? This can’t be undone.', { ok: 'Delete everything', danger: true }).then((ok) => ok && replaceAll(EMPTY))}>Reset everything</Button>
        </div>
      </Panel>
    </div>
  )
}

function InstallPanel() {
  const state = useInstall((s) => s.state)
  if (state === 'artifact') return null
  return (
    <Panel title="Install the app">
      {state === 'installed' && <p className="text-muted">Installed. Open it from your home screen like any other app. It works without signal too.</p>}
      {state === 'ready' && (
        <>
          <p className="mb-4 text-muted">Put it on your home screen so it opens like an app, full screen and without signal.</p>
          <Button variant="primary" onClick={promptInstall}>Install app</Button>
        </>
      )}
      {state === 'ios' && (
        <p className="text-muted">In Safari, tap the Share button, then <strong className="text-ink">Add to Home Screen</strong>. It then opens like an app, full screen and without signal.</p>
      )}
      {state === 'manual' && (
        <p className="text-muted">Open your browser’s menu and choose <strong className="text-ink">Install app</strong> or <strong className="text-ink">Add to Home screen</strong>. It then opens like an app, full screen and without signal.</p>
      )}
    </Panel>
  )
}
