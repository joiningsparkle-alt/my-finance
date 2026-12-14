import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { db } from '@/db/db'
import type { Transfer } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { useTxForm } from '@/components/TransactionForm'
import { TransactionList } from '@/components/TransactionList'
import { Button, Card, EmptyState, PageHeader } from '@/components/ui'
import { daySummaryFor } from '@/lib/calc'
import { addDays, formatDate, todayStr } from '@/lib/dates'

function TransferRow({ transfer, accounts }: { transfer: Transfer; accounts: Array<{ id?: number; name: string }> }) {
  const { t, fmt } = useApp()
  const src = accounts.find((a) => a.id === transfer.source_account_id)?.name ?? '—'
  const dst = accounts.find((a) => a.id === transfer.destination_account_id)?.name ?? '—'
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-700/10 text-navy-700 dark:bg-navy-100/10 dark:text-navy-100">
        <ArrowLeftRight size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {src} → {dst}
        </p>
        <p className="text-xs text-ink-soft dark:text-ink-dark-soft">
          {transfer.transfer_time} {transfer.description ? `· ${transfer.description}` : ''}
        </p>
      </div>
      <span className="text-sm font-bold tabular text-navy-700 dark:text-navy-100" dir="ltr">
        {fmt(transfer.amount)}
      </span>
      <Badge>{t('common.transfer')}</Badge>
    </div>
  )
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 rounded-lg bg-line/70 px-2 py-0.5 text-[10px] font-bold text-ink-soft dark:bg-line-dark/70 dark:text-ink-dark-soft">{children}</span>
}

export function DailyPage() {
  const { t, fmt, settings } = useApp()
  const { openForm } = useTxForm()
  const [date, setDate] = useState(todayStr())

  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const transfers = useLiveQuery(() => db.transfers.toArray(), []) ?? []

  const summary = useMemo(() => daySummaryFor(date, transactions, accounts), [date, transactions, accounts])
  const dayTxs = useMemo(
    () =>
      transactions
        .filter((tx) => tx.transaction_date === date)
        .sort((a, b) => a.transaction_time.localeCompare(b.transaction_time)),
    [transactions, date],
  )
  const dayTransfers = useMemo(
    () => transfers.filter((tr) => tr.transfer_date === date).sort((a, b) => a.transfer_time.localeCompare(b.transfer_time)),
    [transfers, date],
  )
  const isToday = date === todayStr()

  const summaryItems = [
    { label: t('dashboard.openingBalance'), value: summary.opening, cls: 'text-ink dark:text-ink-dark' },
    { label: t('common.income'), value: summary.income, cls: 'text-income' },
    { label: t('common.expense'), value: summary.expense, cls: 'text-expense' },
    { label: t('dashboard.netMovement'), value: summary.net, cls: summary.net >= 0 ? 'text-income' : 'text-expense' },
    { label: t('dashboard.closingBalance'), value: summary.closing, cls: 'text-navy-800 dark:text-white' },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('daily.journal')}
        actions={
          <Button onClick={() => openForm({ date })}>
            <span aria-hidden>＋</span> {t('daily.addTransaction')}
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            className="rounded-xl p-2.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
            onClick={() => setDate((d) => addDays(d, -1))}
            aria-label={t('daily.prevDay')}
          >
            <ChevronLeft size={20} className="rtl:rotate-180" />
          </button>
          <div className="flex flex-col items-center gap-2">
            <p className="text-sm font-extrabold sm:text-base">{formatDate(date, settings.language)}</p>
            <div className="flex items-center gap-2">
              <input
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => setDate(e.target.value || todayStr())}
                className="rounded-lg border border-line bg-transparent px-2 py-1 text-xs outline-none dark:border-line-dark dark:bg-navy-900 dark:text-ink-dark"
                aria-label={t('daily.selectDate')}
              />
              {!isToday && (
                <button className="rounded-lg bg-line/60 px-2.5 py-1 text-xs font-bold text-ink-soft dark:bg-line-dark/60 dark:text-ink-dark-soft" onClick={() => setDate(todayStr())}>
                  {t('common.today')}
                </button>
              )}
            </div>
          </div>
          <button
            className="rounded-xl p-2.5 text-ink-soft hover:bg-line/60 disabled:opacity-30 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
            onClick={() => setDate((d) => addDays(d, 1))}
            disabled={date >= todayStr()}
            aria-label={t('daily.nextDay')}
          >
            <ChevronRight size={20} className="rtl:rotate-180" />
          </button>
        </div>
      </Card>

      <Card className="p-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {summaryItems.map((item, i) => (
            <div
              key={item.label}
              className={`rounded-xl p-3 ${i === 4 ? 'bg-gradient-to-br from-navy-900 to-navy-700 text-white' : 'bg-surface dark:bg-navy-900'}`}
            >
              <p className={`text-[11px] font-semibold ${i === 4 ? 'text-white/70' : 'text-ink-soft dark:text-ink-dark-soft'}`}>{item.label}</p>
              <p className={`mt-1 text-sm font-bold tabular sm:text-base ${item.cls}`} dir="ltr">
                {fmt(item.value, i === 2 || i === 3 ? { signed: true } : undefined)}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-ink-soft/80 dark:text-ink-dark-soft/80">{t('daily.closingNote')}</p>
      </Card>

      <Card className="p-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">{t('daily.dayTransactions')}</h3>
          <span className="flex items-center gap-1 text-xs text-ink-soft dark:text-ink-dark-soft">
            <CalendarDays size={13} /> {dayTxs.length}
          </span>
        </div>
        <TransactionList transactions={dayTxs} emptyLabel={t('common.noData')} />
        <Button className="mt-3 w-full" variant="outline" onClick={() => openForm({ date })}>
          <span aria-hidden>＋</span> {t('daily.addTransaction')}
        </Button>
      </Card>

      {dayTransfers.length > 0 && (
        <Card className="p-5">
          <h3 className="mb-2 font-bold">{t('daily.transfersOfDay')}</h3>
          <div className="divide-y divide-line/60 dark:divide-line-dark/60">
            {dayTransfers.map((tr) => (
              <TransferRow key={tr.id} transfer={tr} accounts={accounts} />
            ))}
          </div>
        </Card>
      )}

      {dayTxs.length === 0 && dayTransfers.length === 0 && (
        <EmptyState icon={<CalendarDays size={40} />} title={t('common.noData')} subtitle={t('daily.addTransaction')} />
      )}
    </div>
  )
}
