import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import {
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { db } from '@/db/db'
import { useApp } from '@/state/AppContext'
import { StatCard } from '@/components/Layout'
import { useTxForm } from '@/components/TransactionForm'
import { TransactionList } from '@/components/TransactionList'
import { AccountAvatar, Card, EmptyState } from '@/components/ui'
import { balanceEvolution, computeAccounts, dailyInOut, daySummaryFor, monthSummaryFor, categoryTotals, totalBalance } from '@/lib/calc'
import { addDays, monthLabel, todayStr } from '@/lib/dates'

export function DashboardPage() {
  const { t, fmt, catName, settings } = useApp()
  const { openForm } = useTxForm()

  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const transfers = useLiveQuery(() => db.transfers.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const today = todayStr()
  const now = new Date()

  const computed = useMemo(() => computeAccounts(accounts, transactions, transfers), [accounts, transactions, transfers])
  const total = totalBalance(computed)
  const day = useMemo(() => daySummaryFor(today, transactions, accounts), [today, transactions, accounts])
  const month = useMemo(() => monthSummaryFor(now.getFullYear(), now.getMonth() + 1, transactions), [transactions])

  const last30 = useMemo(() => {
    const from = addDays(today, -29)
    return dailyInOut(from, today, transactions).map((d) => ({
      date: d.date.slice(5),
      income: d.income / 100,
      expense: d.expense / 100,
    }))
  }, [transactions, today])

  const evolution = useMemo(() => {
    const from = addDays(today, -89)
    return balanceEvolution(from, today, transactions, accounts).map((p) => ({
      date: p.date.slice(5),
      balance: p.balance / 100,
    }))
  }, [transactions, accounts, today])

  const monthExpenseByCat = useMemo(() => {
    const totals = categoryTotals(
      transactions.filter((tx) => tx.transaction_date.startsWith(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)),
      'expense',
    )
    return [...totals.entries()]
      .map(([id, amount]) => {
        const cat = categories.find((c) => c.id === id)
        return { name: cat ? catName(cat) : '—', value: amount / 100, color: cat?.color ?? '#7A8CA6' }
      })
      .sort((a, b) => b.value - a.value)
  }, [transactions, categories, catName])

  const recent = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => (b.transaction_date + b.transaction_time).localeCompare(a.transaction_date + a.transaction_time))
        .slice(0, 6),
    [transactions],
  )

  const tick = { fontSize: 11, fill: 'currentColor', opacity: 0.55 }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="col-span-2 rounded-2xl bg-gradient-to-br from-navy-900 to-navy-700 p-5 text-white shadow-card lg:col-span-1">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-white/70">{t('dashboard.totalBalance')}</p>
            <Wallet size={18} className="text-white/60" />
          </div>
          <p className="text-2xl font-extrabold tabular sm:text-3xl" dir="ltr">
            {fmt(total)}
          </p>
          <p className="mt-2 text-xs text-white/60">{t('dashboard.greeting')}</p>
        </div>
        <StatCard label={t('dashboard.todayIncome')} value={fmt(day.income)} tone="income" icon={<ArrowUpRight size={16} />} />
        <StatCard label={t('dashboard.todayExpense')} value={fmt(day.expense)} tone="expense" icon={<ArrowDownLeft size={16} />} />
        <StatCard
          label={t('dashboard.todayNet')}
          value={fmt(day.net, { signed: true })}
          tone={day.net >= 0 ? 'income' : 'expense'}
          icon={<TrendingUp size={16} />}
        />
        <StatCard label={t('dashboard.monthSavings')} value={fmt(month.savings, { signed: true })} tone={month.savings >= 0 ? 'income' : 'expense'} icon={<PiggyBank size={16} />} />
      </div>

      <Card className="p-5">
        <h3 className="mb-4 font-bold">{t('dashboard.dailySummary')}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: t('dashboard.openingBalance'), value: day.opening },
            { label: t('dashboard.todayIncome'), value: day.income },
            { label: t('dashboard.todayExpense'), value: day.expense },
            { label: t('dashboard.closingBalance'), value: day.closing },
          ].map((item, i) => (
            <div key={item.label} className={`rounded-xl p-3 ${i === 3 ? 'bg-navy-800 text-white dark:bg-navy-600' : 'bg-surface dark:bg-navy-900'}`}>
              <p className={`text-[11px] font-semibold ${i === 3 ? 'text-white/70' : 'text-ink-soft dark:text-ink-dark-soft'}`}>{item.label}</p>
              <p className="mt-1 text-sm font-bold tabular sm:text-base" dir="ltr">
                {i === 3 ? fmt(item.value) : fmt(item.value)}
              </p>
            </div>
          ))}
        </div>
        <button className="mt-4 text-xs font-bold text-income hover:underline" onClick={() => openForm({ date: today })}>
          {t('daily.addTransaction')} →
        </button>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-bold">{t('dashboard.incomeVsExpenses')}</h3>
          <div className="h-64 text-ink dark:text-ink-dark">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last30} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                <XAxis dataKey="date" tick={tick} interval={6} />
                <YAxis tick={tick} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)', background: 'var(--color-card, #fff)', fontSize: 12 }}
                  formatter={(value: unknown, name: unknown) => [`${Number(value).toFixed(2)} MAD`, name === 'income' ? t('common.income') : t('common.expense')]}
                />
                <Legend formatter={(v) => (v === 'income' ? t('common.income') : t('common.expense'))} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" fill="#16A085" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" fill="#E45B64" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-bold">{t('dashboard.balanceEvolution')}</h3>
          <div className="h-64 text-ink dark:text-ink-dark">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={evolution} margin={{ top: 4, right: 4, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#203D60" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#203D60" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
                <XAxis dataKey="date" tick={tick} interval={14} />
                <YAxis tick={tick} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)', background: 'var(--color-card, #fff)', fontSize: 12 }}
                  formatter={(value: unknown) => [`${Number(value).toFixed(2)} MAD`, t('common.balance')]}
                />
                <Area type="monotone" dataKey="balance" stroke="#203D60" strokeWidth={2} fill="url(#balGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-1 font-bold">{t('dashboard.spendingDistribution')}</h3>
          <p className="mb-3 text-xs text-ink-soft dark:text-ink-dark-soft">
            {monthLabel(now.getMonth() + 1, settings.language)} {now.getFullYear()}
          </p>
          {monthExpenseByCat.length === 0 ? (
            <EmptyState title={t('common.noData')} />
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-56 w-56 text-ink dark:text-ink-dark">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={monthExpenseByCat} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                      {monthExpenseByCat.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)', background: 'var(--color-card, #fff)', fontSize: 12 }}
                      formatter={(value: unknown) => [`${Number(value).toFixed(2)} MAD`, '']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 space-y-1.5 self-center">
                {monthExpenseByCat.slice(0, 6).map((entry) => (
                  <li key={entry.name} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                    <span className="flex-1 truncate font-semibold">{entry.name}</span>
                    <span className="tabular text-ink-soft dark:text-ink-dark-soft" dir="ltr">{entry.value.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">{t('dashboard.accountsOverview')}</h3>
            <Link to="/accounts" className="text-xs font-bold text-income hover:underline">
              {t('dashboard.viewAll')}
            </Link>
          </div>
          <div className="space-y-3">
            {computed.map(({ account, currentBalance }) => (
              <div key={account.id} className="flex items-center gap-3">
                <AccountAvatar name={account.name} color={account.color} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{account.name}</p>
                  <p className="text-[11px] text-ink-soft dark:text-ink-dark-soft">{t(`accounts.type.${account.type}`)}</p>
                </div>
                <p className={`text-sm font-bold tabular ${currentBalance < 0 ? 'text-expense' : ''}`} dir="ltr">
                  {fmt(currentBalance)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="font-bold">{t('dashboard.recentTransactions')}</h3>
          <Link to="/daily" className="text-xs font-bold text-income hover:underline">
            {t('dashboard.viewAll')}
          </Link>
        </div>
        <TransactionList transactions={recent} />
      </Card>

      <LineChartSpacer />
    </div>
  )
}

function LineChartSpacer() {
  return <div className="hidden"><LineChart data={[]}><Line dataKey="x" /></LineChart></div>
}
