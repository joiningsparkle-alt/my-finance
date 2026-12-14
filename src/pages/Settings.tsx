import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  AlertTriangle,
  Bell,
  Check,
  Database,
  Download,
  Fingerprint,
  Globe,
  Languages,
  Lock,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { db, getSetting } from '@/db/db'
import type { Category, TransactionType } from '@/db/types'
import {
  exportBackup,
  importBackup,
  removeDemoData,
  resetAllData,
  restoreLastBackup,
} from '@/db/backup'
import {
  clearPin,
  registerWebAuthn,
  setPin,
  verifyPin,
  webauthnSupported,
} from '@/lib/auth'
import { requestNotificationPermission } from '@/lib/notifications'
import { formatDate } from '@/lib/dates'
import { useApp } from '@/state/AppContext'
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  Toggle,
} from '@/components/ui'

const CURRENCIES = ['MAD', 'EUR', 'USD', 'SAR', 'AED', 'EGP', 'TND', 'DZD', 'GBP', 'CHF']

const AUTO_LOCK_OPTIONS = [
  { value: 0, key: 'settings.never' },
  { value: 1, key: null },
  { value: 5, key: null },
  { value: 10, key: null },
  { value: 30, key: null },
  { value: 60, key: null },
]

const ICON_CHOICES = [
  'banknote',
  'store',
  'laptop',
  'undo',
  'plus-circle',
  'shopping-bag',
  'bus',
  'receipt',
  'heart',
  'home',
  'users',
  'landmark',
  'clapperboard',
  'more-horizontal',
]

const COLOR_CHOICES = ['#16A085', '#E45B64', '#203D60', '#F59E0B', '#8B5CF6', '#0EA5E9', '#EC4899', '#10B981']

function SectionCard({
  icon,
  title,
  children,
  danger = false,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
  danger?: boolean
}) {
  return (
    <Card className={`overflow-hidden ${danger ? 'border-expense/40' : ''}`}>
      <div
        className={`flex items-center gap-2.5 border-b px-5 py-3.5 ${
          danger ? 'border-expense/20 bg-expense/5' : 'border-line/70 bg-line/20 dark:border-line-dark dark:bg-line-dark/20'
        }`}
      >
        <span className="text-navy-700 dark:text-ink-dark">{icon}</span>
        <h2 className="text-sm font-bold">{title}</h2>
      </div>
      <div className="space-y-4 px-5 py-4">{children}</div>
    </Card>
  )
}

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </div>
  )
}

export default function Settings() {
  const { settings, updateSettings, t, catName, confirm, toast } = useApp()
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const budgets = useLiveQuery(() => db.budgets.toArray(), []) ?? []
  const recurringRules = useLiveQuery(() => db.recurring_rules.toArray(), []) ?? []

  const [pinModal, setPinModal] = useState<false | 'set' | 'change'>(false)
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [resetModal, setResetModal] = useState(false)
  const [resetWord, setResetWord] = useState('')
  const [catModal, setCatModal] = useState<{ editing?: Category } | null>(null)
  const [catNameAr, setCatNameAr] = useState('')
  const [catNameFr, setCatNameFr] = useState('')
  const [catType, setCatType] = useState<TransactionType>('expense')
  const [catIcon, setCatIcon] = useState('more-horizontal')
  const [catColor, setCatColor] = useState(COLOR_CHOICES[0])
  const importRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)

  const pinSet = Boolean(settings.pin_hash)
  const biometricRegistered = Boolean(settings.webauthn_credential_id)
  const biometricAvailable = webauthnSupported()
  const notifs = settings.notifications

  const openCatModal = (category?: Category) => {
    setCatNameAr(category?.name_ar ?? '')
    setCatNameFr(category?.name_fr ?? '')
    setCatType(category?.type ?? 'expense')
    setCatIcon(category?.icon ?? 'more-horizontal')
    setCatColor(category?.color ?? COLOR_CHOICES[0])
    setCatModal({ editing: category })
  }

  const saveCategory = async () => {
    if (!catNameAr.trim() || !catNameFr.trim()) {
      toast(t('tx.descriptionRequired'), 'error')
      return
    }
    const row = {
      name_ar: catNameAr.trim(),
      name_fr: catNameFr.trim(),
      type: catType,
      icon: catIcon,
      color: catColor,
      is_default: 0 as const,
    }
    if (catModal?.editing?.id) {
      await db.categories.update(catModal.editing.id, row)
    } else {
      await db.categories.add(row)
    }
    setCatModal(null)
    toast(t('common.saved'))
  }

  const deleteCategory = async (category: Category) => {
    if (!category.id) return
    const id = category.id
    const inUse =
      transactions.some((tx) => tx.category_id === id) ||
      budgets.some((b) => b.category_id === id) ||
      recurringRules.some((r) => r.category_id === id)
    if (inUse) {
      toast(t('settings.categoryInUse'), 'error')
      return
    }
    const ok = await confirm({
      title: t('confirm.title'),
      message: t('settings.deleteCategoryConfirm'),
      danger: true,
      confirmLabel: t('common.delete'),
    })
    if (!ok) return
    await db.categories.delete(id)
    toast(t('common.deleted'))
  }

  const submitPin = async () => {
    if (pinModal === 'change') {
      const valid = await verifyPin(currentPin)
      if (!valid) {
        toast(t('settings.wrongPin'), 'error')
        return
      }
    }
    if (newPin.length < 4) {
      toast(t('settings.newPin'), 'error')
      return
    }
    if (newPin !== confirmPin) {
      toast(t('settings.wrongPin'), 'error')
      return
    }
    await setPin(newPin)
    const stored = await getSetting<Record<string, unknown>>('app', {})
    await updateSettings({
      pin_hash: stored.pin_hash as string,
      pin_salt: stored.pin_salt as string,
      lock_enabled: true,
    })
    setPinModal(false)
    setCurrentPin('')
    setNewPin('')
    setConfirmPin('')
    toast(t('common.saved'))
  }

  const removePin = async () => {
    const ok = await confirm({
      title: t('settings.removePin'),
      message: t('settings.removePinConfirm'),
      danger: true,
      confirmLabel: t('settings.removePin'),
    })
    if (!ok) return
    await clearPin()
    await updateSettings({ pin_hash: undefined, pin_salt: undefined, webauthn_credential_id: undefined, lock_enabled: false })
    toast(t('common.saved'))
  }

  const toggleLock = async (enabled: boolean) => {
    if (enabled && !pinSet) {
      setPinModal('set')
      return
    }
    await updateSettings({ lock_enabled: enabled })
  }

  const registerBiometric = async () => {
    if (!biometricAvailable) {
      toast(t('settings.biometricUnavailable'), 'error')
      return
    }
    const ok = await registerWebAuthn()
    if (ok) {
      const stored = await getSetting<Record<string, unknown>>('app', {})
      await updateSettings({
        webauthn_credential_id: stored.webauthn_credential_id as string | undefined,
        lock_enabled: true,
      })
      toast(t('settings.biometricRegistered'))
    } else {
      toast(t('settings.biometricUnavailable'), 'error')
    }
  }

  const enableBrowserNotifs = async () => {
    const granted = await requestNotificationPermission()
    if (granted) {
      toast(t('settings.notifsEnabled'))
    } else {
      toast(t('settings.biometricUnavailable'), 'error')
    }
  }

  const handleImportFile = async (file: File) => {
    setImporting(true)
    try {
      const text = await file.text()
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        toast(t('settings.importFailed'), 'error')
        return
      }
      const ok = await confirm({
        title: t('settings.importData'),
        message: t('settings.importConfirm'),
        danger: true,
        confirmLabel: t('settings.importData'),
      })
      if (!ok) return
      const result = await importBackup(parsed)
      if (result.ok) {
        toast(t('settings.importSuccess'))
      } else {
        toast(`${t('settings.importFailed')} — ${result.errors[0] ?? ''}`, 'error')
      }
    } finally {
      setImporting(false)
      if (importRef.current) importRef.current.value = ''
    }
  }

  const doRestore = async () => {
    const ok = await confirm({
      title: t('settings.restoreBackup'),
      message: t('settings.importConfirm'),
      danger: true,
      confirmLabel: t('settings.restoreBackup'),
    })
    if (!ok) return
    const restored = await restoreLastBackup()
    if (restored) {
      toast(t('settings.importSuccess'))
    } else {
      toast(t('settings.backupNever'), 'error')
    }
  }

  const doRemoveDemo = async () => {
    const ok = await confirm({
      title: t('settings.removeDemo'),
      message: t('settings.removeDemoConfirm'),
      danger: true,
      confirmLabel: t('settings.removeDemo'),
    })
    if (!ok) return
    await removeDemoData()
    toast(t('settings.demoRemoved'))
  }

  const doReset = async () => {
    const expected = t('settings.resetWord')
    if (resetWord.trim() !== expected && resetWord.trim() !== 'حذف' && resetWord.trim().toLowerCase() !== 'supprimer') {
      toast(t('settings.resetConfirm'), 'error')
      return
    }
    await resetAllData()
    setResetModal(false)
    setResetWord('')
    toast(t('settings.resetDone'))
    window.setTimeout(() => window.location.reload(), 800)
  }

  return (
    <div>
      <PageHeader title={t('settings.title')} />

      <div className="space-y-4">
        <SectionCard icon={<Globe size={17} />} title={t('settings.general')}>
          <SettingRow label={t('nav.language')}>
            <Segmented
              value={settings.language}
              onChange={(lang) => void updateSettings({ language: lang })}
              options={[
                { value: 'ar' as const, label: 'العربية' },
                { value: 'fr' as const, label: 'Français' },
              ]}
            />
          </SettingRow>
          <SettingRow label={t('settings.currency')}>
            <Select
              className="w-32"
              value={settings.currency}
              onChange={(e) => void updateSettings({ currency: e.target.value })}
              aria-label={t('settings.currency')}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </SettingRow>
          <SettingRow label={t('settings.theme')}>
            <Segmented
              value={settings.theme}
              onChange={(theme) => void updateSettings({ theme })}
              options={[
                { value: 'light' as const, label: <Sun size={14} className="mx-auto" /> },
                { value: 'dark' as const, label: <Moon size={14} className="mx-auto" /> },
                { value: 'system' as const, label: <Palette size={14} className="mx-auto" /> },
              ]}
            />
          </SettingRow>
        </SectionCard>

        <SectionCard icon={<Lock size={17} />} title={t('settings.security')}>
          <SettingRow label={t('settings.enableLock')}>
            <Toggle checked={settings.lock_enabled} onChange={(v) => void toggleLock(v)} label={t('settings.enableLock')} />
          </SettingRow>
          <div className="flex flex-wrap gap-2">
            {!pinSet ? (
              <Button variant="outline" onClick={() => setPinModal('set')}>
                <ShieldCheck size={16} /> {t('settings.setPin')}
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setPinModal('change')}>
                  <ShieldCheck size={16} /> {t('settings.changePin')}
                </Button>
                <Button variant="danger" onClick={() => void removePin()}>
                  <Trash2 size={16} /> {t('settings.removePin')}
                </Button>
              </>
            )}
          </div>
          <SettingRow label={t('settings.autoLock')}>
            <Select
              className="w-36"
              value={settings.auto_lock_minutes}
              onChange={(e) => void updateSettings({ auto_lock_minutes: Number(e.target.value) })}
              aria-label={t('settings.autoLock')}
              disabled={!settings.lock_enabled}
            >
              {AUTO_LOCK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.key ? t(opt.key) : `${opt.value} ${t('settings.minutes')}`}
                </option>
              ))}
            </Select>
          </SettingRow>
          <div className="flex items-center justify-between gap-4 rounded-xl bg-line/30 px-3.5 py-3 dark:bg-line-dark/30">
            <div className="flex items-center gap-2.5">
              <Fingerprint size={18} className="text-navy-700 dark:text-ink-dark" />
              <div>
                <p className="text-sm font-semibold">{t('settings.biometric')}</p>
                {biometricRegistered && <Badge color="income">{t('settings.biometricRegistered')}</Badge>}
              </div>
            </div>
            <Button variant="outline" onClick={() => void registerBiometric()} disabled={!biometricAvailable && !biometricRegistered}>
              {t('settings.biometricRegister')}
            </Button>
          </div>
          {!biometricAvailable && <p className="text-xs text-ink-soft dark:text-ink-dark-soft">{t('settings.biometricUnavailable')}</p>}
        </SectionCard>

        <SectionCard icon={<Bell size={17} />} title={t('settings.notifications')}>
          <SettingRow label={t('settings.notifBudget')}>
            <Toggle
              checked={notifs.budget_threshold}
              onChange={(v) => void updateSettings({ notifications: { ...notifs, budget_threshold: v } })}
              label={t('settings.notifBudget')}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifBudgetExceeded')}>
            <Toggle
              checked={notifs.budget_exceeded}
              onChange={(v) => void updateSettings({ notifications: { ...notifs, budget_exceeded: v } })}
              label={t('settings.notifBudgetExceeded')}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifRecurring')}>
            <Toggle
              checked={notifs.upcoming_recurring}
              onChange={(v) => void updateSettings({ notifications: { ...notifs, upcoming_recurring: v } })}
              label={t('settings.notifRecurring')}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifDebt')}>
            <Toggle
              checked={notifs.upcoming_debt}
              onChange={(v) => void updateSettings({ notifications: { ...notifs, upcoming_debt: v } })}
              label={t('settings.notifDebt')}
            />
          </SettingRow>
          <SettingRow label={t('settings.notifUnusual')}>
            <Toggle
              checked={notifs.unusual_spending}
              onChange={(v) => void updateSettings({ notifications: { ...notifs, unusual_spending: v } })}
              label={t('settings.notifUnusual')}
            />
          </SettingRow>
          <div className="flex items-center justify-between gap-4 rounded-xl bg-line/30 px-3.5 py-3 dark:bg-line-dark/30">
            <span className="text-sm font-semibold">{t('settings.browserNotifications')}</span>
            <Button variant="outline" onClick={() => void enableBrowserNotifs()}>
              <Bell size={16} /> {t('settings.enableBrowserNotifs')}
            </Button>
          </div>
        </SectionCard>

        <SectionCard icon={<Database size={17} />} title={t('settings.data')}>
          {settings.last_backup_at ? (
            <p className="text-sm text-ink-soft dark:text-ink-dark-soft">
              {t('settings.lastBackup')} : {formatDate(settings.last_backup_at.slice(0, 10), settings.language)}
            </p>
          ) : (
            <p className="rounded-xl bg-amber-100 px-3.5 py-2.5 text-sm font-medium text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
              {t('settings.backupReminder')}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void exportBackup()}>
              <Download size={16} /> {t('settings.exportData')}
            </Button>
            <Button variant="outline" onClick={() => importRef.current?.click()} disabled={importing}>
              <Upload size={16} /> {t('settings.importData')}
            </Button>
            <Button variant="outline" onClick={() => void doRestore()}>
              <RotateCcw size={16} /> {t('settings.restoreBackup')}
            </Button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleImportFile(file)
              }}
            />
          </div>
          <p className="text-xs text-ink-soft dark:text-ink-dark-soft">{t('settings.offline')}</p>
        </SectionCard>

        <SectionCard icon={<Palette size={17} />} title={t('settings.categories')}>
          <div className="flex justify-end">
            <Button onClick={() => openCatModal()}>
              <Plus size={16} /> {t('settings.addCategory')}
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {categories.map((category) => (
              <div
                key={category.id}
                className="flex items-center gap-2.5 rounded-xl border border-line/70 px-3 py-2.5 dark:border-line-dark"
              >
                <CategoryIcon icon={category.icon} color={category.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{catName(category)}</p>
                  <Badge color={category.type === 'income' ? 'income' : 'expense'}>
                    {category.type === 'income' ? t('income.title') : t('expenses.title')}
                  </Badge>
                </div>
                <button
                  className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
                  onClick={() => openCatModal(category)}
                  aria-label={t('settings.editCategory')}
                >
                  <Save size={15} />
                </button>
                <button
                  className="rounded-lg p-1.5 text-expense hover:bg-expense/10"
                  onClick={() => void deleteCategory(category)}
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard icon={<AlertTriangle size={17} />} title={t('settings.dangerZone')} danger>
          {settings.demo_seeded && (
            <Button variant="outline" onClick={() => void doRemoveDemo()}>
              <Trash2 size={16} /> {t('settings.removeDemo')}
            </Button>
          )}
          <Button variant="danger" onClick={() => setResetModal(true)}>
            <Trash2 size={16} /> {t('settings.resetApp')}
          </Button>
        </SectionCard>

        <Card>
          <div className="flex items-start gap-3 px-5 py-4">
            <Languages size={18} className="mt-0.5 shrink-0 text-navy-700 dark:text-ink-dark" />
            <div>
              <p className="text-sm font-bold">{t('settings.about')}</p>
              <p className="mt-1 text-sm text-ink-soft dark:text-ink-dark-soft">{t('settings.privacyNote')}</p>
              <p className="mt-1 text-xs text-ink-soft/70 dark:text-ink-dark-soft/70">My Finance · v1.0.0</p>
            </div>
          </div>
        </Card>
      </div>

      <Modal open={pinModal !== false} onClose={() => setPinModal(false)} title={pinModal === 'change' ? t('settings.changePin') : t('settings.setPin')}>
        <div className="space-y-4">
          {pinModal === 'change' && (
            <Field label={t('settings.enterPin')}>
              <Input
                type="password"
                inputMode="numeric"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                autoComplete="off"
              />
            </Field>
          )}
          <Field label={t('settings.newPin')}>
            <Input type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label={t('settings.enterPin')}>
            <Input
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPinModal(false)}>
              {t('confirm.cancel')}
            </Button>
            <Button onClick={() => void submitPin()}>{t('common.save')}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={resetModal} onClose={() => setResetModal(false)} title={t('settings.resetApp')}>
        <div className="space-y-4">
          <p className="rounded-xl bg-expense/10 px-3.5 py-3 text-sm font-medium text-expense-dark dark:text-expense">
            {t('settings.resetConfirm')}
          </p>
          <Input value={resetWord} onChange={(e) => setResetWord(e.target.value)} aria-label={t('settings.resetApp')} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setResetModal(false)}>
              {t('confirm.cancel')}
            </Button>
            <Button variant="expense" disabled={!resetWord.trim()} onClick={() => void doReset()}>
              <Check size={16} /> {t('confirm.ok')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={catModal !== null}
        onClose={() => setCatModal(null)}
        title={catModal?.editing ? t('settings.editCategory') : t('settings.addCategory')}
      >
        <div className="space-y-4">
          <Field label={t('settings.nameAr')}>
            <Input dir="rtl" value={catNameAr} onChange={(e) => setCatNameAr(e.target.value)} />
          </Field>
          <Field label={t('settings.nameFr')}>
            <Input dir="ltr" value={catNameFr} onChange={(e) => setCatNameFr(e.target.value)} />
          </Field>
          <Field label={t('settings.categoryType')}>
            <Segmented
              value={catType}
              onChange={setCatType}
              options={[
                { value: 'expense' as const, label: t('expenses.title') },
                { value: 'income' as const, label: t('income.title') },
              ]}
            />
          </Field>
          <Field label={t('settings.icon')}>
            <div className="flex flex-wrap gap-2">
              {ICON_CHOICES.map((icon) => (
                <button
                  key={icon}
                  onClick={() => setCatIcon(icon)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all ${
                    catIcon === icon
                      ? 'bg-navy-800 text-white dark:bg-navy-600'
                      : 'bg-line/60 text-ink-soft dark:bg-line-dark/60 dark:text-ink-dark-soft'
                  }`}
                >
                  {icon}
                </button>
              ))}
            </div>
          </Field>
          <Field label={t('settings.color')}>
            <div className="flex flex-wrap gap-2">
              {COLOR_CHOICES.map((color) => (
                <button
                  key={color}
                  onClick={() => setCatColor(color)}
                  aria-label={color}
                  className={`h-8 w-8 rounded-full transition-all ${catColor === color ? 'ring-2 ring-navy-700 ring-offset-2 dark:ring-offset-card-dark' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCatModal(null)}>
              {t('confirm.cancel')}
            </Button>
            <Button onClick={() => void saveCategory()}>{t('common.save')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
