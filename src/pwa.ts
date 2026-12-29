/**
 * Installable-app support for the hosted version. Inside a claude.ai
 * artifact none of this runs: the artifact host handles that.
 */
import { create } from 'zustand'
import { isArtifactHost } from './sync'

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

export type InstallState = 'artifact' | 'installed' | 'ready' | 'ios' | 'manual'

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let deferred: InstallEvent | null = null

export const useInstall = create<{ state: InstallState }>(() => ({ state: 'manual' }))

export function startPwa() {
  if (isArtifactHost()) { useInstall.setState({ state: 'artifact' }); return }
  useInstall.setState({ state: standalone() ? 'installed' : ios() ? 'ios' : 'manual' })
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    useInstall.setState({ state: 'ready' })
  })
  window.addEventListener('appinstalled', () => { deferred = null; useInstall.setState({ state: 'installed' }) })
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
  }
}

export async function promptInstall() {
  if (!deferred) return
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  useInstall.setState({ state: outcome === 'accepted' ? 'installed' : 'manual' })
}
