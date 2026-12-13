import { X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** A panel that slides up from the bottom on phones and sits centred on bigger screens. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_30px_rgba(0,0,0,.2)] sm:max-w-xl sm:rounded-2xl sm:p-5">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-2xl leading-none">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-full text-muted hover:bg-chalk hover:text-ink"><X size={22} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** A button that opens a small menu underneath it. */
export function Popover({ label, button, children, align = 'left', className = '' }: {
  label: string
  button: ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)} className={className}>{button}</button>
      {open && (
        <div role="menu" className={`absolute top-full z-40 mt-1 w-64 rounded-xl border border-line bg-paper p-1.5 shadow-[0_10px_30px_rgba(19,32,26,.18)] ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export const menuItem = 'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[15px] font-medium text-ink hover:bg-chalk disabled:opacity-40'
