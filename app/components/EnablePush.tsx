'use client'

import { useCallback, useEffect, useState } from 'react'

const DISMISS_KEY = 'npx-push-dismissed'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i)
  return output
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  return ios && safari
}

function isStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as { standalone?: boolean }).standalone)
  )
}

async function ensureServiceWorker() {
  if (!('serviceWorker' in navigator)) return null
  return navigator.serviceWorker.register('/sw.js')
}

async function saveSubscription(reg: ServiceWorkerRegistration, publicKey: string) {
  const subscription =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }))
  const json = subscription.toJSON()
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
    }),
  })
  if (!res.ok) throw new Error('Could not save subscription')
}

async function loadPublicKey() {
  const keyRes = await fetch('/api/push/vapid', { credentials: 'same-origin' })
  if (!keyRes.ok) throw new Error('Push is not configured on the server')
  const { publicKey } = await keyRes.json()
  if (!publicKey) throw new Error('Push is not configured on the server')
  return publicKey as string
}

export function EnablePush() {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [iosHint, setIosHint] = useState(false)

  const syncIfGranted = useCallback(async () => {
    if (typeof window === 'undefined') return
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    try {
      const publicKey = await loadPublicKey()
      const reg = await ensureServiceWorker()
      if (reg) await saveSubscription(reg, publicKey)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    void ensureServiceWorker()
    if (!('Notification' in window) || !('PushManager' in window)) return
    if (Notification.permission === 'granted') {
      void syncIfGranted()
      return
    }
    if (Notification.permission === 'denied') return
    if (localStorage.getItem(DISMISS_KEY) === '1') return
    if (isIosSafari() && !isStandalone()) setIosHint(true)
    setVisible(true)
  }, [syncIfGranted])

  async function enable() {
    setBusy(true)
    setError('')
    try {
      if (isIosSafari() && !isStandalone()) {
        setIosHint(true)
        setBusy(false)
        return
      }
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setError('Notifications were blocked. Enable them in the browser settings.')
        setBusy(false)
        return
      }
      const publicKey = await loadPublicKey()
      const reg = await ensureServiceWorker()
      if (!reg) throw new Error('This browser cannot receive push alerts')
      await saveSubscription(reg, publicKey)
      await fetch('/api/push/test', { method: 'POST', credentials: 'same-origin' })
      localStorage.removeItem(DISMISS_KEY)
      setVisible(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enable alerts')
    } finally {
      setBusy(false)
    }
  }

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, '1')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
      <div className="h-1 bg-gradient-to-r from-[#C1121F] to-[#8B0D15]" />
      <div className="p-4">
        <p className="text-sm font-semibold text-slate-900">Task alerts on this phone</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Get a lock-screen notification when a task is assigned, commented on, or updated — even if this tab is closed.
        </p>
        {iosHint && (
          <p className="mt-2 text-xs text-amber-700">
            On iPhone, tap Share → Add to Home Screen, open Nepatronix from the home screen, then enable alerts.
          </p>
        )}
        {error && <p className="mt-2 text-xs text-[#C1121F]">{error}</p>}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={enable}
            disabled={busy}
            className="rounded-xl bg-[#C1121F] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Enabling…' : 'Enable alerts'}
          </button>
          <button type="button" onClick={dismiss} className="rounded-xl px-3 py-2 text-xs font-medium text-slate-500">
            Not now
          </button>
        </div>
      </div>
    </div>
  )
}

export function PushToggle({ compact = false }: { compact?: boolean }) {
  const [label, setLabel] = useState('Device alerts')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setLabel('Alerts unavailable')
      return
    }
    setLabel(Notification.permission === 'granted' ? 'Device alerts on' : 'Turn on device alerts')
  }, [])

  async function toggle() {
    setBusy(true)
    try {
      if (isIosSafari() && !isStandalone()) {
        setLabel('Install app first (iPhone)')
        return
      }
      const publicKey = await loadPublicKey()
      const permission =
        Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
      if (permission !== 'granted') {
        setLabel('Alerts blocked')
        return
      }
      const reg = await ensureServiceWorker()
      if (!reg) throw new Error('unsupported')
      await saveSubscription(reg, publicKey)
      await fetch('/api/push/test', { method: 'POST', credentials: 'same-origin' })
      localStorage.removeItem(DISMISS_KEY)
      setLabel('Device alerts on')
    } catch {
      setLabel('Could not enable alerts')
    } finally {
      setBusy(false)
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 hover:border-[#C1121F]/40 hover:text-slate-900 disabled:opacity-60"
      >
        {busy ? 'Enabling…' : label === 'Device alerts on' ? 'Alerts on' : 'Enable alerts'}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100 w-full transition-all disabled:opacity-60"
    >
      <span className="w-4 h-4 text-center text-[13px]">🔔</span>
      {busy ? 'Enabling…' : label}
    </button>
  )
}
