import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { FileDown, FileSpreadsheet, GitCompareArrows } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { db } from '@/db/db'
import { useApp } from '@/state/AppContext'
import { Button, Card, Field, Input, PageHeader, Segmented } from '@/components/ui'
import { StatCard } from '@/components/Layout'
import { balanceEvolution, categoryTotals, dailyInOut } from '@/lib/calc'
import { addDays, addMonths, formatDate, todayStr, weekStart } from '@/lib/dates'
import { exportReportXlsx, printReport } from '@/lib/export'

type PeriodKind = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'

function rangeFor(kind: PeriodKind, refDate: string): { from: string; to: string } {
  switch (kind) {
    case 'daily':
      return { from: refDate, to: refDate }
    case 'weekly': {
      const from = weekStart(refDate)
      return { from, to: addDays(from, 6) }
    }
    case 'monthly': {
      const [y, m] = refDate.split('-').map(Number)
      const from = `${y}-${String(m).padStart(2, '0')}-01`
      return { from, to: addDays(addMonths(from, 1), -1) }
    }
    case 'yearly': {
      const y = refDate.split('-')[0]
      return { from: `${y}-01-01`, to: `${y}-12-31` }
    }
    default:
      return { from: refDate, to: refDate }
  }
}

export function ReportsPage() {
  const { t, fmt, catName, settings } = useApp()
  const today = todayStr()

  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const [kind, setKind] = useState<PeriodKind>('monthly')
  const [refDate, setRefDate] = useState(today)
  const [customFrom, setCustomFrom] = useState(addDays(today, -30))
  const [customTo, setCustomTo] = useState(today)
  const [compare, setCompare] = useState(false)
  const [compareRef, setCompareRef] = useState(addMonths(today, -1).slice(0, 10))

  const currentRange = useMemo(() => {
    if (kind === 'custom') return { from: customFrom, to: customTo }
    return rangeFor(kind, refDate)
  }, [kind, refDate, customFrom, customTo])

  const compareRange = useMemo(() => rangeFor(kind === 'custom' ? 'monthly' : kind, compareRef), [kind, compareRef])

  const inRange = (from: string, to: string) => transactions.filter((tx) => tx.transaction_date >= from && tx.transaction_date <= to)

  const period = useMemo(() => inRange(currentRange.from, currentRange.to), [transactions, currentRange])
  const periodB = useMemo(() => inRange(compareRange.from, compareRange.to), [transactions, compareRange])

  const totals = (list: typeof transactions) => {
    const income = list.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0)
    const expense = list.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0)
    return { income, expense, net: income - expense }
  }
  const totalsA = useMemo(() => totals(period), [period])
  const totalsB = useMemo(() => totals(periodB), [periodB])

  const evolution = useMemo(
    () =>
      balanceEvolution(currentRange.from, currentRange.to, transactions, accounts).map((p) => ({
        date: p.date.slice(5),
        balance: p.balance / 100,
      })),
    [transactions, accounts, currentRange],
  )

  const flows = useMemo(
    () =>
      dailyInOut(currentRange.from, currentRange.to, transactions).map((d) => ({
        date: d.date.slice(5),
        income: d.income / 100,
        expense: d.expense / 100,
      })),
    [transactions, currentRange],
  )

  const catBreakdown = (list: typeof transactions, type: 'income' | 'expense') => {
    const map = categoryTotals(list, type)
    return [...map.entries()]
      .map(([id, amount]) => {
        const cat = categories.find((c) => c.id === id)
        return { name: cat ? catName(cat) : '—', value: amount, color: cat?.color ?? '#7A8CA6' }
      })
      .sort((a, b) => b.value - a.value)
  }

  const expenseCats = useMemo(() => catBreakdown(period, 'expense'), [period, categories, catName])
  const incomeCats = useMemo(() => catBreakdown(period, 'income'), [period, categories, catName])

  const doExportXlsx = () => {
    exportReportXlsx(
      {
        periodLabel: `${currentRange.from} → ${currentRange.to}`,
        rows: period.map((tx) => ({
          date: tx.transaction_date,
          description: tx.description,
          type: tx.type,
          category: catName(categories.find((c) => c.id === tx.category_id) ?? { name_ar: '—', name_fr: '—' }),
          account: accounts.find((a) => a.id === tx.account_id)?.name ?? '—',
          amount: tx.amount,
          notes: tx.notes,
        })),
        totals: { income: totalsA.income, expense: totalsA.expense, net: totalsA.net },
      },
      settings.language,
    )
  }

  const periodKindOptions = [
    { value: 'daily' as PeriodKind, label: t('reports.daily') },
    { value: 'weekly' as PeriodKind, label: t('reports.weekly') },
    { value: 'monthly' as PeriodKind, label: t('reports.monthly') },
    { value: 'yearly' as PeriodKind, label: t('reports.yearly') },
    { value: 'custom' as PeriodKind, label: t('common.custom') },
  ]

  const percentChange = (a: number, b: number) => (b > 0 ? `${Math.round(((a - b) / b) * 100)}%` : '—')

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('reports.title')}
        actions={
          <div className="no-print flex gap-2">
            <Button variant="outline" onClick={doExportXlsx}>
              <FileSpreadsheet size={16} /> {t('reports.exportExcel')}
            </Button>
            <Button variant="outline" onClick={printReport}>
              <FileDown size={16} /> {t('reports.exportPdf')}
            </Button>
          </div>
        }
      />

      <Card className="no-print p-4">
        <div className="space-y-3">
          <Segmented options={periodKindOptions} value={kind} onChange={setKind} />
          {kind === 'custom' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('common.from')}>
                <Input type="date" dir="ltr" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
              </Field>
              <Field label={t('common.to')}>
                <Input type="date" dir="ltr" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
              </Field>
            </div>
          ) : (
            <Field label={t('common.date')}>
              <Input type="date" dir="ltr" value={refDate} onChange={(e) => setRefDate(e.target.value || today)} />
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="h-4 w-4 accent-[#16A085]" />
            <GitCompareArrows size={15} /> {t('reports.compare')}
          </label>
          {compare && (
            <Field label={t('reports.periodB')}>
              <Input type="date" dir="ltr" value={compareRef} onChange={(e) => setCompareRef(e.target.value)} />
            </Field>
          )}
        </div>
      </Card>

      <div className="print-area space-y-5">
        <p className="text-sm font-bold text-ink-soft dark:text-ink-dark-soft">
          {t('reports.period')}: {formatDate(currentRange.from, settings.language)} → {formatDate(currentRange.to, settings.language)}
        </p>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard label={t('common.income')} value={fmt(totalsA.income)} tone="income" />
          <StatCard label={t('common.expense')} value={fmt(totalsA.expense)} tone="expense" />
          <StatCard label={t('reports.netSavings')} value={fmt(totalsA.net, { signed: true })} tone={totalsA.net >= 0 ? 'income' : 'expense'} />
        </div>

        {compare && (
          <Card className="p-5">
            <h3 className="mb-4 font-bold">{t('reports.comparison')}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-ink-soft dark:text-ink-dark-soft">
                    <th className="p-2 text-start">{t('common.type')}</th>
                    <th className="p-2 text-end">{t('reports.periodA')}</th>
                    <th className="p-2 text-end">{t('reports.periodB')}</th>
                    <th className="p-2 text-end">{t('reports.change')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 dark:divide-line-dark/60">
                  {[
                    { label: t('common.income'), a: totalsA.income, b: totalsB.income, cls: 'text-income' },
                    { label: t('common.expense'), a: totalsA.expense, b: totalsB.expense, cls: 'text-expense' },
                    { label: t('reports.netSavings'), a: totalsA.net, b: totalsB.net, cls: '' },
                  ].map((row) => (
                    <tr key={row.label}>
                      <td className="p-2 font-semibold">{row.label}</td>
                      <td className={`p-2 text-end font-bold tabular ${row.cls}`} dir="ltr">{fmt(row.a)}</td>
                      <td className={`p-2 text-end font-bold tabular ${row.cls}`} dir="ltr">{fmt(row.b)}</td>
                      <td className="p-2 text-end font-bold tabular" dir="ltr">{percentChange(row.a, row.b)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="mb-4 font-bold">{t('dashboard.incomeVsExpenses')}</h3>
            {flows.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-soft">{t('reports.noData')}</p>
            ) : (
              <div className="h-60 text-ink dark:text-ink-dark">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={flows} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.55 }} interval={Math.max(0, Math.floor(flows.length / 8))} />
                    <YAxis tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.55 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)', fontSize: 12 }} formatter={(v: unknown) => `${Number(v).toFixed(2)} MAD`} />
                    <Area type="monotone" dataKey="income" stroke="#16A085" fill="#16A085" fillOpacity={0.15} strokeWidth={2} />
                    <Area type="monotone" dataKey="expense" stroke="#E45B64" fill="#E45B64" fillOpacity={0.15} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 font-bold">{t('reports.evolution')}</h3>
            <div className="h-60 text-ink dark:text-ink-dark">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolution} margin={{ top: 4, right: 4, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="repBal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#203D60" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#203D60" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.55 }} interval={Math.max(0, Math.floor(evolution.length / 8))} />
                  <YAxis tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.55 }} domain={['auto', 'auto']} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)', fontSize: 12 }} formatter={(v: unknown) => `${Number(v).toFixed(2)} MAD`} />
                  <Area type="monotone" dataKey="balance" stroke="#203D60" strokeWidth={2} fill="url(#repBal)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 font-bold">{t('reports.expenseCategories')}</h3>
            {expenseCats.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-soft">{t('reports.noData')}</p>
            ) : (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="h-52 w-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={expenseCats.map((c) => ({ ...c, value: c.value / 100 }))} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                        {expenseCats.map((c) => (
                          <Cell key={c.name} fill={c.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 12, border: 'none', fontSize: 12 }} formatter={(v: unknown) => `${Number(v).toFixed(2)} MAD`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="flex-1 space-y-1.5 self-center">
                  {expenseCats.slice(0, 8).map((c) => (
                    <li key={c.name} className="flex items-center gap-2 text-xs">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                      <span className="flex-1 truncate font-semibold">{c.name}</span>
                      <span className="tabular text-ink-soft dark:text-ink-dark-soft" dir="ltr">{fmt(c.value)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 font-bold">{t('reports.incomeCategories')}</h3>
            {incomeCats.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-soft">{t('reports.noData')}</p>
            ) : (
              <ul className="space-y-2.5">
                {incomeCats.map((c) => (
                  <li key={c.name} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 truncate font-semibold">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                    <span className="tabular font-bold text-income" dir="ltr">{fmt(c.value)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="p-5">
          <h3 className="mb-4 font-bold">{t('reports.accountBalances')}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-ink-soft dark:text-ink-dark-soft">
                  <th className="p-2 text-start">{t('common.name')}</th>
                  <th className="p-2 text-end">{t('accounts.totalIncome')}</th>
                  <th className="p-2 text-end">{t('accounts.totalExpense')}</th>
                  <th className="p-2 text-end">{t('common.balance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 dark:divide-line-dark/60">
                {accounts.map((account) => {
                  const accTx = transactions.filter((tx) => tx.account_id === account.id)
                  const income = accTx.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0)
                  const expense = accTx.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0)
                  const transfersIn = 0
                  const transfersOut = 0
                  void transfersIn
                  void transfersOut
                  return (
                    <tr key={account.id}>
                      <td className="p-2 font-semibold">{account.name}</td>
                      <td className="p-2 text-end tabular text-income" dir="ltr">{fmt(income)}</td>
                      <td className="p-2 text-end tabular text-expense" dir="ltr">{fmt(expense)}</td>
                      <td className="p-2 text-end font-bold tabular" dir="ltr">
                        {fmt(account.initial_balance + income - expense)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}
