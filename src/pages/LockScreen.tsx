import { useState } from 'react'
import { Fingerprint, Lock } from 'lucide-react'
import { authenticateWebAuthn, verifyPin } from '@/lib/auth'
import { useApp } from '@/state/AppContext'
import { Button } from '@/components/ui'

export default function LockScreen() {
  const { settings, doUnlock, t } = useApp()
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!pin) return
    setBusy(true)
    const ok = await verifyPin(pin)
    setBusy(false)
    if (ok) {
      await doUnlock()
    } else {
      setError(true)
      setPin('')
    }
  }

  const biometric = async () => {
    setBusy(true)
    const ok = await authenticateWebAuthn()
    setBusy(false)
    if (ok) {
      await doUnlock()
    } else {
      setError(true)
    }
  }

  return (
    <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-navy-950 px-6">
      <div className="anim-fade-up w-full max-w-xs text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-navy-800 shadow-pop">
          <Lock size={34} className="text-income" />
        </div>
        <h1 className="text-xl font-extrabold text-white">{t('lock.title')}</h1>
        <p className="mt-1.5 text-sm text-white/60">{t('lock.subtitle')}</p>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          dir="ltr"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value)
            setError(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit()
          }}
          aria-label={t('settings.enterPin')}
          className={`mt-8 w-full rounded-2xl border bg-navy-900/70 px-4 py-3.5 text-center text-2xl font-bold tracking-[0.5em] text-white outline-none transition-colors ${
            error ? 'border-expense' : 'border-line-dark/40 focus:border-income'
          }`}
        />
        {error && <p className="mt-2 text-sm font-semibold text-expense">{t('lock.wrongPin')}</p>}

        <Button
          className="mt-5 w-full py-3"
          variant="income"
          disabled={!pin || busy}
          onClick={() => void submit()}
        >
          {t('lock.unlock')}
        </Button>

        {settings.webauthn_credential_id && (
          <Button className="mt-3 w-full py-3" variant="outline" disabled={busy} onClick={() => void biometric()}>
            <Fingerprint size={18} /> {t('lock.useBiometric')}
          </Button>
        )}
      </div>
    </div>
  )
}
