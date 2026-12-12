import { useEffect } from 'react'
import { create } from 'zustand'
import { Button } from './ui'

interface Ask {
  message: string
  ok: string
  danger: boolean
  resolve: (v: boolean) => void
}

const useAsk = create<{ ask: Ask | null }>(() => ({ ask: null }))

/** In-page replacement for window.confirm (blocked inside claude.ai artifacts). */
export function confirmDialog(message: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) =>
    useAsk.setState({ ask: { message, ok: opts.ok ?? 'OK', danger: opts.danger ?? false, resolve } }),
  )
}

export function ConfirmHost() {
  const ask = useAsk((s) => s.ask)
  const close = (v: boolean) => {
    ask?.resolve(v)
    useAsk.setState({ ask: null })
  }
  useEffect(() => {
    if (!ask) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!ask) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => close(false)}>
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="mb-5 text-sm text-slate-200">{ask.message}</p>
        <div className="flex justify-end gap-2">
          <Button onClick={() => close(false)}>Cancel</Button>
          <Button autoFocus variant={ask.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{ask.ok}</Button>
        </div>
      </div>
    </div>
  )
}
