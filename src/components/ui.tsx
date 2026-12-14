import React, { useEffect } from 'react'
import {
  Banknote,
  Bus,
  Clapperboard,
  Heart,
  Home,
  Landmark,
  Laptop,
  MoreHorizontal,
  PlusCircle,
  Receipt,
  ShoppingBag,
  Store,
  Undo2,
  Users,
  Wallet,
  X,
} from 'lucide-react'

export function Card({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border border-line/70 bg-card shadow-card dark:border-line-dark dark:bg-card-dark ${className}`}>
      {children}
    </div>
  )
}

type ButtonVariant = 'primary' | 'income' | 'expense' | 'ghost' | 'outline' | 'danger'

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-navy-800 text-white hover:bg-navy-700 dark:bg-navy-600 dark:hover:bg-navy-600/80',
    income: 'bg-income text-white hover:bg-income-dark',
    expense: 'bg-expense text-white hover:bg-expense-dark',
    ghost: 'text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60',
    outline:
      'border border-line text-ink hover:bg-line/40 dark:border-line-dark dark:text-ink-dark dark:hover:bg-line-dark/40',
    danger: 'bg-expense/10 text-expense hover:bg-expense/20',
  }
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors placeholder:text-ink-soft/60 focus:border-navy-600 focus:ring-2 focus:ring-navy-600/15 dark:border-line-dark dark:bg-navy-900 dark:text-ink-dark dark:focus:border-navy-600 ${className}`}
      {...props}
    />
  )
}

export function Select({ className = '', children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full appearance-none rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-navy-600 focus:ring-2 focus:ring-navy-600/15 dark:border-line-dark dark:bg-navy-900 dark:text-ink-dark ${className}`}
      {...props}
    >
      {children}
    </select>
  )
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors placeholder:text-ink-soft/60 focus:border-navy-600 focus:ring-2 focus:ring-navy-600/15 dark:border-line-dark dark:bg-navy-900 dark:text-ink-dark ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft/80 dark:text-ink-dark-soft/80">{hint}</span>}
    </label>
  )
}

export function Badge({
  color = 'neutral',
  children,
  className = '',
}: {
  color?: 'income' | 'expense' | 'neutral' | 'warning'
  children: React.ReactNode
  className?: string
}) {
  const styles = {
    income: 'bg-income-soft text-income-dark dark:bg-income/15 dark:text-income',
    expense: 'bg-expense-soft text-expense-dark dark:bg-expense/15 dark:text-expense',
    warning: 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    neutral: 'bg-line/70 text-ink-soft dark:bg-line-dark/70 dark:text-ink-dark-soft',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ${styles[color]} ${className}`}>
      {children}
    </span>
  )
}

export function ProgressBar({ percent, color }: { percent: number; color?: string }) {
  const clamped = Math.min(100, Math.max(0, percent))
  const barColor = color ?? (percent >= 100 ? 'bg-expense' : percent >= 80 ? 'bg-amber-500' : 'bg-income')
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-line/80 dark:bg-line-dark"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

export function EmptyState({ icon, title, subtitle }: { icon?: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      {icon && <div className="text-ink-soft/50 dark:text-ink-dark-soft/50">{icon}</div>}
      <p className="font-semibold text-ink-soft dark:text-ink-dark-soft">{title}</p>
      {subtitle && <p className="max-w-xs text-sm text-ink-soft/80 dark:text-ink-dark-soft/80">{subtitle}</p>}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`anim-sheet flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-card shadow-pop dark:bg-card-dark sm:anim-pop sm:rounded-3xl ${
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md'
        }`}
      >
        <div className="flex items-center justify-between border-b border-line/70 px-5 py-4 dark:border-line-dark">
          <h2 className="text-base font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="close"
            className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: React.ReactNode }>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-xl bg-line/60 p-1 dark:bg-line-dark/50" role="tablist">
      {options.map((opt) => (
        <button
          key={opt.value}
          role="tab"
          aria-selected={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
            value === opt.value
              ? 'bg-card text-navy-800 shadow-sm dark:bg-navy-700 dark:text-white'
              : 'text-ink-soft dark:text-ink-dark-soft'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-income' : 'bg-line dark:bg-line-dark'}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'start-[1.375rem]' : 'start-0.5'}`}
      />
    </button>
  )
}

const ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  banknote: Banknote,
  store: Store,
  laptop: Laptop,
  undo: Undo2,
  'plus-circle': PlusCircle,
  utensils: ShoppingBag,
  bus: Bus,
  receipt: Receipt,
  'shopping-bag': ShoppingBag,
  heart: Heart,
  home: Home,
  users: Users,
  landmark: Landmark,
  clapperboard: Clapperboard,
  'more-horizontal': MoreHorizontal,
}

export function CategoryIcon({ icon, color, size = 18 }: { icon: string; color: string; size?: number }) {
  const Icon = ICONS[icon] ?? Wallet
  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
      style={{ backgroundColor: `${color}1f`, color }}
    >
      <Icon size={size} />
    </span>
  )
}

export function PageHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-extrabold sm:text-2xl">{title}</h1>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function AccountAvatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  const initial = name.trim().charAt(0).toUpperCase()
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl font-bold"
      style={{ width: size, height: size, backgroundColor: `${color}22`, color, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  )
}
