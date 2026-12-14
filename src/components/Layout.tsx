import React, { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CalendarDays,
  HandCoins,
  LayoutDashboard,
  Moon,
  Plus,
  Repeat,
  Search,
  Settings,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
  Menu,
} from 'lucide-react'
import { db } from '@/db/db'
import type { TransactionType } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { useTxForm } from '@/components/TransactionForm'
import { computeAlerts } from '@/lib/notifications'
import { translate } from '@/i18n/translations'

const NAV = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/daily', labelKey: 'nav.daily', icon: CalendarDays },
  { to: '/income', labelKey: 'nav.income', icon: TrendingUp },
  { to: '/expenses', labelKey: 'nav.expenses', icon: TrendingDown },
  { to: '/accounts', labelKey: 'nav.accounts', icon: Wallet },
  { to: '/budgets', labelKey: 'nav.budgets', icon: Target },
  { to: '/debts', labelKey: 'nav.debts', icon: HandCoins },
  { to: '/recurring', labelKey: 'nav.recurring', icon: Repeat },
  { to: '/reports', labelKey: 'nav.reports', icon: BarChart3 },
  { to: '/search', labelKey: 'nav.search', icon: Search },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
]

const MORE_ITEMS = ['income', 'expenses', 'accounts', 'budgets', 'debts', 'recurring', 'search', 'settings']

function NotificationBell() {
  const { t, settings } = useApp()
  const [open, setOpen] = useState(false)
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const budgets = useLiveQuery(() => db.budgets.toArray(), []) ?? []
  const debts = useLiveQuery(() => db.debts.toArray(), []) ?? []
  const rules = useLiveQuery(() => db.recurring_rules.toArray(), []) ?? []
  const alerts = useMemo(
    () => computeAlerts(transactions, budgets, debts, rules, settings.notifications),
    [transactions, budgets, debts, rules, settings.notifications],
  )

  return (
    <div className="relative">
      <button
        className="relative rounded-xl p-2 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('notif.title')}
      >
        <Bell size={20} />
        {alerts.length > 0 && (
          <span className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-expense px-1 text-[10px] font-bold text-white">
            {alerts.length}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="anim-pop absolute end-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-card p-3 shadow-pop dark:border-line-dark dark:bg-card-dark">
            <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-ink-soft dark:text-ink-dark-soft">
              {t('notif.title')}
            </p>
            {alerts.length === 0 ? (
              <p className="px-1 py-3 text-sm text-ink-soft dark:text-ink-dark-soft">{t('notif.empty')}</p>
            ) : (
              <ul className="max-h-72 space-y-1 overflow-y-auto">
                {alerts.map((a) => (
                  <li key={a.id} className="flex items-start gap-2 rounded-xl px-2 py-2 hover:bg-line/40 dark:hover:bg-line-dark/40">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        a.severity === 'danger' ? 'bg-expense' : a.severity === 'warning' ? 'bg-amber-500' : 'bg-navy-600'
                      }`}
                    />
                    <span className="text-sm">{translate(settings.language, a.message_key, a.params)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function TopBar({ onOpenMore }: { onOpenMore: () => void }) {
  const { settings, updateSettings, t } = useApp()
  const isDark = document.documentElement.classList.contains('dark')
  const location = useLocation()
  const current = NAV.find((n) => n.to === location.pathname)
  const title = current ? t(current.labelKey) : t('app.name')

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-surface/85 backdrop-blur-md dark:border-line-dark dark:bg-navy-950/85">
      <div className="flex items-center justify-between gap-2 px-4 py-3 lg:px-8">
        <div className="flex items-center gap-2">
          <button
            className="rounded-xl p-2 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60 lg:hidden"
            onClick={onOpenMore}
            aria-label="menu"
          >
            <Menu size={20} />
          </button>
          <h2 className="text-base font-extrabold sm:text-lg">{title}</h2>
        </div>
        <div className="flex items-center gap-1">
          <div
            className="flex overflow-hidden rounded-xl border border-line text-xs font-bold dark:border-line-dark"
            role="group"
            aria-label={t('common.language')}
          >
            {(['ar', 'fr'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => void updateSettings({ language: lang })}
                className={`px-2.5 py-1.5 transition-colors ${
                  settings.language === lang
                    ? 'bg-navy-800 text-white dark:bg-navy-600'
                    : 'text-ink-soft dark:text-ink-dark-soft'
                }`}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            className="rounded-xl p-2 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
            onClick={() => void updateSettings({ theme: isDark ? 'light' : 'dark' })}
            aria-label={t('settings.theme')}
          >
            {isDark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <NotificationBell />
        </div>
      </div>
    </header>
  )
}

function FAB({ className = '' }: { className?: string }) {
  const { openForm } = useTxForm()
  const { t } = useApp()
  return (
    <button
      onClick={() => openForm({})}
      aria-label={t('dashboard.quickAdd')}
      className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-income to-income-dark text-white shadow-pop transition-transform active:scale-95 ${className}`}
    >
      <Plus size={26} strokeWidth={2.5} />
    </button>
  )
}

function BottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { t } = useApp()
  const items = [NAV[0], NAV[1]]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-line-dark dark:bg-card-dark/95 lg:hidden">
      <div className="flex items-stretch justify-around">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${
                isActive ? 'text-navy-800 dark:text-white' : 'text-ink-soft dark:text-ink-dark-soft'
              }`
            }
          >
            <item.icon size={20} />
            {t(item.labelKey)}
          </NavLink>
        ))}
        <div className="relative w-16">
          <FAB className="absolute -top-6 start-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
        </div>
        <NavLink
          to="/reports"
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${
              isActive ? 'text-navy-800 dark:text-white' : 'text-ink-soft dark:text-ink-dark-soft'
            }`
          }
        >
          <BarChart3 size={20} />
          {t('nav.reports')}
        </NavLink>
        <button
          onClick={onOpenMore}
          className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold text-ink-soft dark:text-ink-dark-soft"
        >
          <Menu size={20} />
          {t('common.actions')}
        </button>
      </div>
    </nav>
  )
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useApp()
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[80] flex items-end bg-black/50 lg:hidden" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="anim-sheet w-full rounded-t-3xl bg-card p-4 pb-8 shadow-pop dark:bg-card-dark"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-bold">{t('app.name')}</span>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-soft dark:text-ink-dark-soft" aria-label="close">
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {NAV.filter((n) => MORE_ITEMS.includes(n.to.slice(1))).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1.5 rounded-2xl p-3 text-[11px] font-semibold ${
                  isActive
                    ? 'bg-navy-800 text-white dark:bg-navy-600'
                    : 'bg-line/50 text-ink-soft dark:bg-line-dark/50 dark:text-ink-dark-soft'
                }`
              }
            >
              <item.icon size={20} />
              {t(item.labelKey)}
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Layout() {
  const { t, settings } = useApp()
  const [moreOpen, setMoreOpen] = useState(false)

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-60 flex-col border-e border-line/70 bg-card px-3 py-5 dark:border-line-dark dark:bg-card-dark lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-xl" />
          <div>
            <p className="text-sm font-extrabold leading-tight">{t('app.name')}</p>
            <p className="text-[11px] text-ink-soft dark:text-ink-dark-soft">{settings.currency}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-navy-800 text-white shadow-card dark:bg-navy-600'
                    : 'text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60'
                }`
              }
            >
              <item.icon size={18} />
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>
        <p className="px-3 pt-3 text-[11px] leading-relaxed text-ink-soft/70 dark:text-ink-dark-soft/70">
          {t('settings.offline')}
        </p>
      </aside>

      <div className="lg:ps-60">
        <TopBar onOpenMore={() => setMoreOpen(true)} />
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <BottomNav onOpenMore={() => setMoreOpen(true)} />
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
      <FAB className="fixed bottom-24 end-4 z-40 lg:hidden" />
    </div>
  )
}

export function StatCard({
  label,
  value,
  tone = 'neutral',
  icon,
}: {
  label: string
  value: string
  tone?: 'neutral' | 'income' | 'expense' | 'brand'
  icon?: React.ReactNode
}) {
  const toneClass = {
    neutral: 'text-ink dark:text-ink-dark',
    income: 'text-income',
    expense: 'text-expense',
    brand: 'text-navy-800 dark:text-white',
  }
  return (
    <div className="rounded-2xl border border-line/70 bg-card p-4 shadow-card dark:border-line-dark dark:bg-card-dark">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{label}</p>
        {icon && <span className="text-ink-soft/60 dark:text-ink-dark-soft/60">{icon}</span>}
      </div>
      <p className={`text-lg font-extrabold tabular sm:text-xl ${toneClass[tone]}`} dir="ltr">
        {value}
      </p>
    </div>
  )
}

export type { TransactionType }
export { ArrowLeftRight as TransferIcon }
