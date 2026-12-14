import { useLiveQuery } from 'dexie-react-hooks'
import { Copy, Pencil, Repeat, Trash2 } from 'lucide-react'
import { db } from '@/db/db'
import type { Account, Category, Transaction } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { useTxForm } from '@/components/TransactionForm'
import { CategoryIcon, EmptyState } from '@/components/ui'
import { formatDateTime } from '@/lib/dates'

function TransactionRow({
  tx,
  categories,
  accounts,
  onEdit,
  onDuplicate,
  onDelete,
  lang,
}: {
  tx: Transaction
  categories: Category[]
  accounts: Account[]
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
  lang: string
}) {
  const { t, fmt, catName } = useApp()
  const category = categories.find((c) => c.id === tx.category_id)
  const account = accounts.find((a) => a.id === tx.account_id)
  const isIncome = tx.type === 'income'

  return (
    <div className="flex items-center gap-3 py-3">
      {category && <CategoryIcon icon={category.icon} color={category.color} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-semibold">{tx.description}</p>
          {tx.recurring_rule_id && <Repeat size={12} className="shrink-0 text-ink-soft" aria-label={t('tx.partOfDay')} />}
        </div>
        <p className="truncate text-xs text-ink-soft dark:text-ink-dark-soft">
          {formatDateTime(tx.transaction_date, tx.transaction_time, lang)} · {category ? catName(category) : '—'} ·{' '}
          {account?.name ?? '—'}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className={`text-sm font-bold tabular ${isIncome ? 'text-income' : 'text-expense'}`}>
          {isIncome ? '+' : '−'} {fmt(tx.amount)}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
            onClick={onEdit}
            aria-label={t('common.edit')}
          >
            <Pencil size={14} />
          </button>
          <button
            className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60"
            onClick={onDuplicate}
            aria-label={t('common.duplicate')}
          >
            <Copy size={14} />
          </button>
          <button
            className="rounded-lg p-1.5 text-expense hover:bg-expense/10"
            onClick={onDelete}
            aria-label={t('common.delete')}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}

export function TransactionList({ transactions, emptyLabel }: { transactions: Transaction[]; emptyLabel?: string }) {
  const { t, settings, confirm, toast } = useApp()
  const { openForm } = useTxForm()
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []

  const doDelete = async (tx: Transaction) => {
    const ok = await confirm({
      title: t('common.delete'),
      message: t('common.deleteConfirm'),
      danger: true,
      confirmLabel: t('common.delete'),
    })
    if (!ok) return
    await db.transactions.delete(tx.id!)
    toast(t('common.deleted'))
  }

  if (transactions.length === 0) {
    return <EmptyState title={emptyLabel ?? t('tx.noResults')} />
  }

  return (
    <div className="divide-y divide-line/60 dark:divide-line-dark/60">
      {transactions.map((tx) => (
        <TransactionRow
          key={tx.id}
          tx={tx}
          categories={categories}
          accounts={accounts}
          lang={settings.language}
          onEdit={() => openForm({ editing: tx })}
          onDuplicate={() =>
            openForm({
              type: tx.type,
              date: tx.transaction_date,
              presetAmount: tx.amount,
            })
          }
          onDelete={() => void doDelete(tx)}
        />
      ))}
    </div>
  )
}
