import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react'
import { db } from '@/db/db'
import type { Budget } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, ProgressBar, Select } from '@/components/ui'
import { budgetUsage } from '@/lib/calc'
import { monthLabel } from '@/lib/dates'
import { parseAmountToCents } from '@/lib/money'

export function BudgetsPage() {
  const { t, fmt, catName, confirm, toast } = useApp()
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())

  const budgets = useLiveQuery(() => db.budgets.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const usages = useMemo(() => budgetUsage(budgets, transactions, year, month), [budgets, transactions, year, month])
  const totalBudget = usages.find((u) => u.budget.category_id === 0)
  const categoryUsages = usages.filter((u) => u.budget.category_id !== 0)

  const [modal, setModal] = useState<{ open: boolean; editing: Budget | null }>({ open: false, editing: null })
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')

  const openModal = (budget?: Budget, isTotal = false) => {
    if (budget) {
      setCategoryId(String(budget.category_id))
      setAmount(String(budget.budget_amount / 100))
      setModal({ open: true, editing: budget })
    } else {
      setCategoryId(isTotal ? '0' : '')
      setAmount('')
      setModal({ open: true, editing: null })
    }
  }

  const save = async () => {
    const cents = parseAmountToCents(amount)
    if (cents === null || cents <= 0) {
      toast(t('common.invalidAmount'), 'error')
      return
    }
    if (modal.editing) {
      await db.budgets.update(modal.editing.id!, { budget_amount: cents })
    } else {
      const catId = Number(categoryId)
      const existing = budgets.find((b) => b.category_id === catId && b.month === month && b.year === year)
      if (existing) {
        await db.budgets.update(existing.id!, { budget_amount: cents })
      } else {
        await db.budgets.add({ category_id: catId, month, year, budget_amount: cents })
      }
    }
    toast(t('common.saved'))
    setModal({ open: false, editing: null })
  }

  const remove = async (budget: Budget) => {
    const ok = await confirm({ title: t('common.delete'), message: t('common.deleteConfirm'), danger: true, confirmLabel: t('common.delete') })
    if (!ok) return
    await db.budgets.delete(budget.id!)
    toast(t('common.deleted'))
  }

  const expenseCats = categories.filter((c) => c.type === 'expense')
  const months = Array.from({ length: 12 }, (_, i) => i + 1)

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('budgets.title')}
        actions={
          <>
            <Button variant="outline" onClick={() => openModal(undefined, true)}>
              {t('budgets.setTotalLimit')}
            </Button>
            <Button onClick={() => openModal()}>
              <Plus size={16} /> {t('budgets.addBudget')}
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Field label={t('common.month')}>
            <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-40">
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m, 'fr')}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('common.year')}>
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      {totalBudget && (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">{t('budgets.totalBudget')}</h3>
            <div className="flex items-center gap-1">
              <button className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60" onClick={() => openModal(totalBudget.budget)}>
                <Pencil size={14} />
              </button>
              <button className="rounded-lg p-1.5 text-expense hover:bg-expense/10" onClick={() => void remove(totalBudget.budget)}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          <div className="mb-2 flex items-baseline justify-between gap-2" dir="ltr">
            <span className={`text-2xl font-extrabold tabular ${totalBudget.percent >= 100 ? 'text-expense' : ''}`}>{fmt(totalBudget.spent)}</span>
            <span className="text-sm font-semibold text-ink-soft dark:text-ink-dark-soft">/ {fmt(totalBudget.budget.budget_amount)}</span>
          </div>
          <ProgressBar percent={totalBudget.percent} />
          <div className="mt-2 flex items-center justify-between text-xs font-semibold">
            <span className="text-ink-soft dark:text-ink-dark-soft">
              {t('budgets.usage')}: {totalBudget.percent}%
            </span>
            <span className={totalBudget.remaining < 0 ? 'text-expense' : 'text-income'}>
              {t('common.remaining')}: {fmt(totalBudget.remaining)}
            </span>
          </div>
        </Card>
      )}

      {categoryUsages.length === 0 ? (
        <EmptyState title={t('budgets.noBudgets')} subtitle={t('budgets.addBudget')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {categoryUsages.map((usage) => {
            const cat = categories.find((c) => c.id === usage.budget.category_id)
            return (
              <Card key={usage.budget.id} className="p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: cat?.color ?? '#7A8CA6' }} />
                    <p className="font-bold">{cat ? catName(cat) : '—'}</p>
                    {usage.percent >= 100 ? (
                      <Badge color="expense">
                        <AlertTriangle size={11} /> {t('budgets.overBudget')}
                      </Badge>
                    ) : usage.percent >= 80 ? (
                      <Badge color="warning">{t('budgets.nearLimit')}</Badge>
                    ) : null}
                  </div>
                  <div className="flex gap-1">
                    <button className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60" onClick={() => openModal(usage.budget)}>
                      <Pencil size={13} />
                    </button>
                    <button className="rounded-lg p-1.5 text-expense hover:bg-expense/10" onClick={() => void remove(usage.budget)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="mb-2 flex items-baseline justify-between gap-2 text-sm" dir="ltr">
                  <span className={`font-extrabold tabular ${usage.percent >= 100 ? 'text-expense' : ''}`}>{fmt(usage.spent)}</span>
                  <span className="text-ink-soft dark:text-ink-dark-soft">/ {fmt(usage.budget.budget_amount)}</span>
                </div>
                <ProgressBar percent={usage.percent} />
                <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                  <span className="text-ink-soft dark:text-ink-dark-soft">{usage.percent}%</span>
                  <span className={usage.remaining < 0 ? 'text-expense' : 'text-income'}>
                    {t('common.remaining')}: {fmt(usage.remaining)}
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modal.open} onClose={() => setModal({ open: false, editing: null })} title={modal.editing ? t('budgets.editBudget') : t('budgets.addBudget')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
          className="space-y-4"
        >
          {!modal.editing && (
            <Field label={t('common.category')}>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                <option value="0">{t('budgets.totalBudget')}</option>
                {expenseCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {catName(c)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={t('budgets.budgetAmount')} hint={`${t('budgets.month')}: ${monthLabel(month, 'fr')} ${year}`}>
            <Input inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required autoFocus />
          </Field>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1">{t('common.save')}</Button>
            <Button type="button" variant="ghost" onClick={() => setModal({ open: false, editing: null })}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
