import { Check, Copy, Download, Image as ImageIcon, Share2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { lineupText, teamSheetImage, whatsappLink, type SheetInput } from '../lib/share'
import { getDownloads, isArtifactHost } from '../sync'
import { Button } from './ui'

function WhatsAppMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  )
}

type Done = '' | 'text' | 'picture' | 'saved'

export function ShareSheet({ sheet, onClose }: { sheet: SheetInput; onClose: () => void }) {
  const text = useMemo(() => lineupText(sheet), [sheet])
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState('')
  const [done, setDone] = useState<Done>('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let live = true
    let made = ''
    teamSheetImage(sheet).then((b) => {
      if (!live) return
      made = URL.createObjectURL(b)
      setBlob(b)
      setUrl(made)
    }).catch(() => setMsg('Could not draw the picture. The text version still works.'))
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [sheet])

  const filename = `${sheet.teamName.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'team'}-team-sheet.png`
  const file = blob ? new File([blob], filename, { type: 'image/png' }) : null
  // The phone's share sheet is blocked inside the claude.ai frame, so only offer it outside.
  const canShareFile = !!file && !isArtifactHost() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })

  const flash = (d: Done, m = '') => { setDone(d); setMsg(m); window.setTimeout(() => setDone((x) => (x === d ? '' : x)), 2200) }

  async function copyText() {
    try { await navigator.clipboard.writeText(text); flash('text', 'Team copied. Paste it into the group chat.') }
    catch { setMsg('Copying is blocked here. Use Send on WhatsApp instead.') }
  }

  async function copyPicture() {
    if (!blob) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      flash('picture', 'Picture copied. Paste it into the group chat.')
    } catch { setMsg('This browser can’t copy pictures. Save it instead, then attach it in WhatsApp.') }
  }

  async function savePicture() {
    if (!blob) return
    const dl = getDownloads()
    if (dl) {
      try { await dl.save({ filename, data: blob }); flash('saved', 'Picture saved. Attach it in WhatsApp.'); return } catch { /* fall through */ }
    }
    if (!isArtifactHost()) {
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      flash('saved', 'Picture saved. Attach it in WhatsApp.')
      return
    }
    setMsg('Saving is blocked here. Press and hold the picture to save or copy it.')
  }

  async function shareFile() {
    if (!file) return
    try { await navigator.share({ files: [file], text }) } catch { /* cancelled */ }
  }

  return (
    <section aria-label="Share the team" className="rounded-2xl border border-line bg-paper p-4 shadow-[0_8px_30px_rgba(19,32,26,.08)]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-cond text-2xl font-bold leading-none">Share with the team</h2>
        <button onClick={onClose} aria-label="Close sharing" className="grid size-10 place-items-center rounded-lg text-muted hover:bg-chalk hover:text-ink">
          <X size={20} />
        </button>
      </div>

      <a
        href={whatsappLink(text)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#1fa855] px-4 text-[16px] font-semibold text-white transition-colors hover:bg-[#178a45]"
      >
        <WhatsAppMark /> Send on WhatsApp
      </a>
      <p className="mt-1.5 text-center text-sm text-muted">Opens WhatsApp with the team written out. Pick your group and send.</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-[200px_1fr]">
        <div className="mx-auto w-full max-w-[220px] overflow-hidden rounded-lg border border-line bg-chalk">
          {url ? (
            <img src={url} alt={`Team sheet: ${sheet.formation}`} className="block w-full" />
          ) : (
            <div className="aspect-[3/4] animate-pulse bg-line/60" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">Or send the team sheet as a picture.</p>
          {canShareFile ? (
            <Button variant="primary" onClick={shareFile}><Share2 size={17} /> Share picture</Button>
          ) : null}
          <Button onClick={savePicture} disabled={!blob}>
            {done === 'saved' ? <Check size={17} /> : <Download size={17} />} Save picture
          </Button>
          {typeof ClipboardItem !== 'undefined' && (
            <Button onClick={copyPicture} disabled={!blob}>
              {done === 'picture' ? <Check size={17} /> : <ImageIcon size={17} />} Copy picture
            </Button>
          )}
          <Button variant="quiet" onClick={copyText}>
            {done === 'text' ? <Check size={17} /> : <Copy size={17} />} Copy text
          </Button>
          <p className="min-h-5 text-sm text-ink" aria-live="polite">{msg}</p>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">See the message</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-chalk p-3 font-sans text-[14px] text-ink">{text}</pre>
      </details>
    </section>
  )
}
