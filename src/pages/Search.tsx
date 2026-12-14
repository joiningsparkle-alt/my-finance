import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Search as SearchIcon } from 'lucide-react'
import { db } from '@/db/db'
import { useApp } from '@/state/AppContext'
import { TransactionList } from '@/components/TransactionList'
import { Button, Card, EmptyState, Field, Input, PageHeader, Select } from '@/components/ui'
import { searchTransactions, type SearchQuery } from '@/lib/calc'
import { exportTransactionsXlsx } from '@/lib/export'

type SortKey = 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc'

export function SearchPage() {
  const { t, settings, fmt } = useApp()
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []

  const [text, setText] = useState('')
  const [type, setType] = useState<'' | 'income' | 'expense'>('')
  const [categoryId, setCategoryId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [sort, setSort] = useState<SortKey>('dateDesc')

  const query: SearchQuery = {
    text,
    type,
    category_id: categoryId ? Number(categoryId) : null,
    account_id: accountId ? Number(accountId) : null,
    from: from || undefined,
    to: to || undefined,
    minAmount: minAmount ? Math.round(Number(minAmount) * 100) : null,
    maxAmount: maxAmount ? Math.round(Number(maxAmount) * 100) : null,
  }

  const results = useMemo(() => {
    const list = searchTransactions(transactions, query)
    switch (sort) {
      case 'dateAsc':
        return [...list].sort((a, b) => (a.transaction_date + a.transaction_time).localeCompare(b.transaction_date + b.transaction_time))
      case 'amountDesc':
        return [...list].sort((a, b) => b.amount - a.amount)
      case 'amountAsc':
        return [...list].sort((a, b) => a.amount - b.amount)
      default:
        return [...list].sort((a, b) => (b.transaction_date + b.transaction_time).localeCompare(a.transaction_date + a.transaction_time))
    }
  }, [transactions, text, type, categoryId, accountId, from, to, minAmount, maxAmount, sort])

  const income = results.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0)
  const expense = results.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0)

  const hasFilters = text || type || categoryId || accountId || from || to || minAmount || maxAmount

  return (
    <div className="space-y-5">
      <PageHeader title={t('search.title')} />

      <Card className="p-4">
        <div className="relative">
          <SearchIcon size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-soft/60" />
          <Input className="ps-10" placeholder={t('search.placeholder')} value={text} onChange={(e) => setText(e.target.value)} />
        </div>

        <details className="mt-3" open={Boolean(hasFilters)}>
          <summary className="cursor-pointer text-sm font-bold text-ink-soft dark:text-ink-dark-soft">{t('search.filters')}</summary>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Field label={t('common.type')}>
              <Select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                <option value="">{t('tx.allTypes')}</option>
                <option value="income">{t('common.income')}</option>
                <option value="expense">{t('common.expense')}</option>
              </Select>
            </Field>
            <Field label={t('common.category')}>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">{t('tx.allCategories')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {settings.language === 'ar' ? c.name_ar : c.name_fr}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.account')}>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">{t('tx.allAccounts')}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('search.sortBy')}>
              <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                <option value="dateDesc">{t('tx.sortNewest')}</option>
                <option value="dateAsc">{t('tx.sortOldest')}</option>
                <option value="amountDesc">{t('tx.sortAmountDesc')}</option>
                <option value="amountAsc">{t('tx.sortAmountAsc')}</option>
              </Select>
            </Field>
            <Field label={t('common.from')}>
              <Input type="date" dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label={t('common.to')}>
              <Input type="date" dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
            <Field label={t('search.minAmount')}>
              <Input inputMode="decimal" dir="ltr" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} placeholder="0" />
            </Field>
            <Field label={t('search.maxAmount')}>
              <Input inputMode="decimal" dir="ltr" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} />
            </Field>
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              className="mt-3 !px-2 text-xs"
              onClick={() => {
                setText('')
                setType('')
                setCategoryId('')
                setAccountId('')
                setFrom('')
                setTo('')
                setMinAmount('')
                setMaxAmount('')
              }}
            >
              {t('common.reset')}
            </Button>
          )}
        </details>
      </Card>

      {results.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-3 text-center">
            <p className="text-[11px] font-semibold text-ink-soft dark:text-ink-dark-soft">{t('search.results')}</p>
            <p className="text-lg font-extrabold tabular">{results.length}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-[11px] font-semibold text-ink-soft dark:text-ink-dark-soft">{t('common.income')}</p>
            <p className="text-sm font-extrabold tabular text-income sm:text-lg" dir="ltr">{fmt(income)}</p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-[11px] font-semibold text-ink-soft dark:text-ink-dark-soft">{t('common.expense')}</p>
            <p className="text-sm font-extrabold tabular text-expense sm:text-lg" dir="ltr">{fmt(expense)}</p>
          </Card>
        </div>
      )}

      <Card className="p-5">
        <div className="mb-2 flex justify-end">
          {results.length > 0 && (
            <Button variant="outline" className="!py-2 text-xs" onClick={() => exportTransactionsXlsx(results, categories, accounts, settings.language)}>
              {t('tx.exportExcel')}
            </Button>
          )}
        </div>
        {results.length === 0 ? (
          <EmptyState icon={<SearchIcon size={40} />} title={t('tx.noResults')} />
        ) : (
          <TransactionList transactions={results} />
        )}
      </Card>
    </div>
  )
}

