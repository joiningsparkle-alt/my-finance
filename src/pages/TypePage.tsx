import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus } from 'lucide-react'
import { db } from '@/db/db'
import type { TransactionType } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { useTxForm } from '@/components/TransactionForm'
import { TransactionList } from '@/components/TransactionList'
import { Button, Card, CategoryIcon, PageHeader } from '@/components/ui'
import { categoryTotals } from '@/lib/calc'
import { monthLabel } from '@/lib/dates'

export function TypePage({ type }: { type: TransactionType }) {
  const { t, fmt, catName, settings } = useApp()
  const { openForm } = useTxForm()
  const [period, setPeriod] = useState<'this' | 'last' | 'all'>('this')

  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const now = new Date()
  const prefixFor = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`
  const thisPrefix = prefixFor(now.getFullYear(), now.getMonth() + 1)
  const lastMonth = now.getMonth() === 0 ? { y: now.getFullYear() - 1, m: 12 } : { y: now.getFullYear(), m: now.getMonth() }
  const lastPrefix = prefixFor(lastMonth.y, lastMonth.m)

  const filtered = useMemo(() => {
    let list = transactions.filter((tx) => tx.type === type)
    if (period === 'this') list = list.filter((tx) => tx.transaction_date.startsWith(thisPrefix))
    if (period === 'last') list = list.filter((tx) => tx.transaction_date.startsWith(lastPrefix))
    return list.sort((a, b) => (b.transaction_date + b.transaction_time).localeCompare(a.transaction_date + a.transaction_time))
  }, [transactions, type, period, thisPrefix, lastPrefix])

  const total = filtered.reduce((s, tx) => s + tx.amount, 0)
  const thisTotal = transactions
    .filter((tx) => tx.type === type && tx.transaction_date.startsWith(thisPrefix))
    .reduce((s, tx) => s + tx.amount, 0)
  const lastTotal = transactions
    .filter((tx) => tx.type === type && tx.transaction_date.startsWith(lastPrefix))
    .reduce((s, tx) => s + tx.amount, 0)

  const byCat = useMemo(() => {
    const totals = categoryTotals(filtered, type)
    return [...totals.entries()]
      .map(([id, amount]) => {
        const cat = categories.find((c) => c.id === id)
        return { id, name: cat ? catName(cat) : '—', color: cat?.color ?? '#7A8CA6', icon: cat?.icon ?? 'more-horizontal', amount }
      })
      .sort((a, b) => b.amount - a.amount)
  }, [filtered, categories, catName, type])

  const monthlyTrend = useMemo(() => {
    const months: Array<{ key: string; label: string; amount: number }> = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = prefixFor(d.getFullYear(), d.getMonth() + 1)
      months.push({
        key,
        label: monthLabel(d.getMonth() + 1, settings.language).slice(0, 3),
        amount:
          transactions
            .filter((tx) => tx.type === type && tx.transaction_date.startsWith(key))
            .reduce((s, tx) => s + tx.amount, 0) / 100,
      })
    }
    return months
  }, [transactions, type, settings.language])

  const isIncome = type === 'income'
  const accent = isIncome ? '#16A085' : '#E45B64'
  const title = isIncome ? t('income.title') : t('expenses.title')
  const addLabel = isIncome ? t('income.addIncome') : t('expenses.addExpense')

  const periodOptions = [
    { value: 'this' as const, label: t('income.thisMonth') },
    { value: 'last' as const, label: t('income.lastMonth') },
    { value: 'all' as const, label: t('income.allTime') },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        actions={
          <Button variant={isIncome ? 'income' : 'expense'} onClick={() => openForm({ type })}>
            <Plus size={16} /> {addLabel}
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{t('common.total')}</p>
          <p className={`mt-1 text-xl font-extrabold tabular ${isIncome ? 'text-income' : 'text-expense'}`} dir="ltr">
            {fmt(total)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{t('income.thisMonth')}</p>
          <p className="mt-1 text-xl font-extrabold tabular" dir="ltr">
            {fmt(thisTotal)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{t('income.lastMonth')}</p>
          <p className="mt-1 text-xl font-extrabold tabular" dir="ltr">
            {fmt(lastTotal)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{t('reports.change')}</p>
          <p className={`mt-1 text-xl font-extrabold tabular ${thisTotal >= lastTotal ? 'text-income' : 'text-expense'}`} dir="ltr">
            {lastTotal > 0 ? `${Math.round(((thisTotal - lastTotal) / lastTotal) * 100)}%` : '—'}
          </p>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="mb-4 font-bold">{t('expenses.trends')}</h3>
        <div className="h-56 text-ink dark:text-ink-dark">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTrend} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.55 }} />
              <YAxis tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.55 }} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)', fontSize: 12 }}
                formatter={(value: unknown) => [`${Number(value).toFixed(2)} MAD`, '']}
              />
              <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                {monthlyTrend.map((m) => (
                  <Cell key={m.key} fill={accent} opacity={m.key === thisPrefix ? 1 : 0.45} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="mb-4 font-bold">{isIncome ? t('income.byCategory') : t('expenses.byCategory')}</h3>
        {byCat.length === 0 ? (
          <p className="py-4 text-center text-sm text-ink-soft dark:text-ink-dark-soft">{t('common.noData')}</p>
        ) : (
          <div className="space-y-3">
            {byCat.map((cat) => {
              const percent = total > 0 ? Math.round((cat.amount / total) * 100) : 0
              return (
                <div key={cat.id} className="flex items-center gap-3">
                  <CategoryIcon icon={cat.icon} color={cat.color} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-semibold">{cat.name}</span>
                      <span className="tabular text-ink-soft dark:text-ink-dark-soft" dir="ltr">
                        {fmt(cat.amount)} · {percent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/70 dark:bg-line-dark">
                      <div className="h-full rounded-full transition-all" style={{ width: `${percent}%`, backgroundColor: cat.color }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <div className="inline-flex rounded-xl bg-line/60 p-1 dark:bg-line-dark/50">
          {periodOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                period === opt.value ? 'bg-card text-navy-800 shadow-sm dark:bg-navy-700 dark:text-white' : 'text-ink-soft dark:text-ink-dark-soft'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <Card className="p-5">
        <TransactionList transactions={filtered} />
      </Card>
    </div>
  )
}
