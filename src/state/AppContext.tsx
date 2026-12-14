import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getSetting, setSetting } from '@/db/db'
import { ensureDefaults, seedDemoData } from '@/db/defaults'
import { runDueRecurringRules } from '@/db/recurring'
import { DEFAULT_SETTINGS, type AppSettings } from '@/db/types'
import { checkAutoLock, isLocked, setLockState, touchActivity, unlock as authUnlock } from '@/lib/auth'
import { formatMoney } from '@/lib/money'
import { translate } from '@/i18n/translations'

export interface Toast {
  id: number
  message: string
  type: 'success' | 'error' | 'info'
}

interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
}

interface AppContextValue {
  ready: boolean
  settings: AppSettings
  locked: boolean
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  setLocked: (locked: boolean) => void
  doUnlock: () => Promise<void>
  t: (key: string, params?: Record<string, string | number>) => string
  fmt: (cents: number, opts?: { signed?: boolean }) => string
  catName: (c: { name_ar: string; name_fr: string }) => string
  toast: (message: string, type?: Toast['type']) => void
  confirm: (opts: ConfirmOptions) => Promise<boolean>
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp outside provider')
  return ctx
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [locked, setLockedState] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null)
  const confirmResolver = useRef<((value: boolean) => void) | null>(null)
  const lastTouch = useRef(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await ensureDefaults()
        await seedDemoData()
        const created = await runDueRecurringRules()
        if (created > 0 && 'Notification' in window && Notification.permission === 'granted') {
          void created
        }
        const stored = await getSetting<Partial<AppSettings>>('app', {})
        const merged = { ...DEFAULT_SETTINGS, ...stored }
        if (!cancelled) {
          setSettings(merged)
          const lockedNow = merged.lock_enabled ? await isLocked() : false
          setLockedState(lockedNow)
          await touchActivity()
          setReady(true)
        }
      } catch (err) {
        if (!cancelled) setBootError(err instanceof Error ? `${err.name}: ${err.message}` : String(err))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.lang = settings.language
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr'
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      root.classList.toggle('dark', dark)
    }
    applyTheme()
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [settings.language, settings.theme])

  useEffect(() => {
    if (!ready || !settings.lock_enabled || settings.auto_lock_minutes <= 0) return
    const onActivity = () => {
      const now = Date.now()
      if (now - lastTouch.current > 10000) {
        lastTouch.current = now
        void touchActivity()
      }
    }
    const interval = window.setInterval(() => {
      void checkAutoLock(settings.auto_lock_minutes, settings.lock_enabled).then((shouldLock) => {
        if (shouldLock) setLockedState(true)
      })
    }, 30000)
    window.addEventListener('pointerdown', onActivity)
    window.addEventListener('keydown', onActivity)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
    }
  }, [ready, settings.lock_enabled, settings.auto_lock_minutes])

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      void setSetting('app', next)
      return next
    })
  }, [])

  const setLocked = useCallback((value: boolean) => {
    setLockedState(value)
    void setLockState(value)
    if (!value) void touchActivity()
  }, [])

  const doUnlock = useCallback(async () => {
    await authUnlock()
    setLockedState(false)
  }, [])

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(settings.language, key, params),
    [settings.language],
  )

  const fmt = useCallback(
    (cents: number, opts?: { signed?: boolean }) => {
      const sign = opts?.signed && cents > 0 ? '+' : ''
      return sign + formatMoney(cents, settings.language, settings.currency)
    },
    [settings.language, settings.currency],
  )

  const catName = useCallback(
    (c: { name_ar: string; name_fr: string }) => (settings.language === 'ar' ? c.name_ar : c.name_fr),
    [settings.language],
  )

  const toast = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type }])
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3200)
  }, [])

  const confirm = useCallback((opts: ConfirmOptions) => {
    setConfirmState(opts)
    return new Promise<boolean>((resolve) => {
      confirmResolver.current = resolve
    })
  }, [])

  const value = useMemo(
    () => ({ ready, settings, locked, updateSettings, setLocked, doUnlock, t, fmt, catName, toast, confirm }),
    [ready, settings, locked, updateSettings, setLocked, doUnlock, t, fmt, catName, toast, confirm],
  )

  return (
    <AppContext.Provider value={value}>
      {bootError ? (
        <div className="flex min-h-dvh items-center justify-center bg-surface p-6 dark:bg-navy-950">
          <div className="anim-fade-up max-w-md rounded-2xl bg-card p-6 text-center shadow-card dark:bg-card-dark">
            <div className="mb-3 text-4xl">⚠️</div>
            <h1 className="mb-2 text-lg font-bold">{t('boot.errorTitle')}</h1>
            <p className="text-sm leading-relaxed text-ink-soft dark:text-ink-dark-soft">{t('boot.storageError', { error: bootError })}</p>
          </div>
        </div>
      ) : (
        ready && children
      )}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {toasts.map((toastItem) => (
          <div
            key={toastItem.id}
            className={`anim-fade-up pointer-events-auto rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-pop ${
              toastItem.type === 'error' ? 'bg-expense' : toastItem.type === 'info' ? 'bg-navy-700' : 'bg-income'
            }`}
          >
            {toastItem.message}
          </div>
        ))}
      </div>
      {confirmState && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="anim-pop w-full max-w-sm rounded-2xl bg-card p-5 shadow-pop dark:bg-card-dark">
            <h3 className="mb-2 text-lg font-bold">{confirmState.title}</h3>
            <p className="mb-5 text-sm text-ink-soft dark:text-ink-dark-soft">{confirmState.message}</p>
            <div className="flex justify-end gap-2">
              <button
                className="rounded-xl px-4 py-2 text-sm font-semibold text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
                onClick={() => {
                  confirmResolver.current?.(false)
                  setConfirmState(null)
                }}
              >
                {translate(settings.language, 'confirm.cancel')}
              </button>
              <button
                className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${
                  confirmState.danger ? 'bg-expense hover:bg-expense-dark' : 'bg-navy-700 hover:bg-navy-600'
                }`}
                onClick={() => {
                  confirmResolver.current?.(true)
                  setConfirmState(null)
                }}
              >
                {confirmState.confirmLabel ?? translate(settings.language, 'confirm.ok')}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppContext.Provider>
  )
}
