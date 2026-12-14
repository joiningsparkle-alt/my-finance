import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { HandCoins, Plus, Trash2 } from 'lucide-react'
import { db } from '@/db/db'
import type { Debt, DebtType } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Textarea } from '@/components/ui'
import { StatCard } from '@/components/Layout'
import { formatDate, nowTimeStr, todayStr } from '@/lib/dates'
import { parseAmountToCents } from '@/lib/money'

export function DebtsPage() {
  const { t, fmt, confirm, toast } = useApp()
  const debts = useLiveQuery(() => db.debts.toArray(), []) ?? []
  const payments = useLiveQuery(() => db.debt_payments.toArray(), []) ?? []
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const [tab, setTab] = useState<DebtType>('i_owe')
  const [addModal, setAddModal] = useState(false)
  const [payModal, setPayModal] = useState<Debt | null>(null)
  const [historyDebt, setHistoryDebt] = useState<Debt | null>(null)

  const [person, setPerson] = useState('')
  const [dirType, setDirType] = useState<DebtType>('i_owe')
  const [original, setOriginal] = useState('')
  const [startDate, setStartDate] = useState(todayStr())
  const [dueDate, setDueDate] = useState('')
  const [accountId, setAccountId] = useState('')
  const [description, setDescription] = useState('')

  const [payAmount, setPayAmount] = useState('')
  const [payDate, setPayDate] = useState(todayStr())
  const [payAccount, setPayAccount] = useState('')

  const owed = useMemo(() => debts.filter((d) => d.debt_type === 'i_owe'), [debts])
  const receivable = useMemo(() => debts.filter((d) => d.debt_type === 'owed_to_me'), [debts])
  const totalOwed = owed.filter((d) => d.status === 'active').reduce((s, d) => s + d.remaining_amount, 0)
  const totalReceivable = receivable.filter((d) => d.status === 'active').reduce((s, d) => s + d.remaining_amount, 0)
  const shown = tab === 'i_owe' ? owed : receivable

  const linkedCategory = (type: DebtType): number => {
    const nameFr = type === 'i_owe' ? 'Crédits' : 'Remboursements'
    return categories.find((c) => c.name_fr === nameFr)?.id ?? categories[0]?.id ?? 0
  }

  const openAdd = () => {
    setPerson('')
    setDirType(tab)
    setOriginal('')
    setStartDate(todayStr())
    setDueDate('')
    setAccountId(accounts[0] ? String(accounts[0].id) : '')
    setDescription('')
    setAddModal(true)
  }

  const saveDebt = async () => {
    const cents = parseAmountToCents(original)
    if (!person.trim() || cents === null || cents <= 0 || !accountId) {
      toast(t('common.required'), 'error')
      return
    }
    await db.debts.add({
      person_name: person.trim(),
      debt_type: dirType,
      original_amount: cents,
      remaining_amount: cents,
      start_date: startDate,
      due_date: dueDate || undefined,
      status: 'active',
      description: description.trim() || undefined,
      account_id: Number(accountId),
      created_at: new Date().toISOString(),
    })
    toast(t('common.saved'))
    setAddModal(false)
  }

  const doPay = async () => {
    if (!payModal) return
    const cents = parseAmountToCents(payAmount)
    if (cents === null || cents <= 0) {
      toast(t('common.invalidAmount'), 'error')
      return
    }
    if (cents > payModal.remaining_amount) {
      toast(t('common.invalidAmount'), 'error')
      return
    }
    const accId = Number(payAccount || payModal.account_id)
    const now = new Date().toISOString()
    const debt = payModal
    await db.transaction('rw', [db.transactions, db.debt_payments, db.debts], async () => {
      const txId = await db.transactions.add({
        type: debt.debt_type === 'i_owe' ? 'expense' : 'income',
        amount: cents,
        description: `${t('debts.repay')} — ${debt.person_name}`,
        category_id: linkedCategory(debt.debt_type),
        account_id: accId,
        transaction_date: payDate,
        transaction_time: nowTimeStr(),
        notes: t('tx.linkedToDebt'),
        created_at: now,
        updated_at: now,
      })
      const paymentId = await db.debt_payments.add({
        debt_id: debt.id!,
        amount: cents,
        payment_date: payDate,
        account_id: accId,
        transaction_id: txId,
        created_at: now,
      })
      await db.transactions.update(txId, { debt_payment_id: paymentId })
      const remaining = debt.remaining_amount - cents
      await db.debts.update(debt.id!, {
        remaining_amount: remaining,
        status: remaining === 0 ? 'settled' : 'active',
      })
    })
    toast(t('common.saved'))
    setPayModal(null)
    setPayAmount('')
  }

  const removeDebt = async (debt: Debt) => {
    const ok = await confirm({ title: t('common.delete'), message: t('common.deleteConfirm'), danger: true, confirmLabel: t('common.delete') })
    if (!ok) return
    const paymentsForDebt = await db.debt_payments.where('debt_id').equals(debt.id!).toArray()
    const txIds = paymentsForDebt.map((p) => p.transaction_id).filter((id): id is number => typeof id === 'number')
    await db.transaction('rw', [db.debts, db.debt_payments, db.transactions], async () => {
      await db.transactions.bulkDelete(txIds)
      await db.debt_payments.where('debt_id').equals(debt.id!).delete()
      await db.debts.delete(debt.id!)
    })
    toast(t('common.deleted'))
  }

  const debtPayments = useMemo(
    () => (historyDebt ? payments.filter((p) => p.debt_id === historyDebt.id).sort((a, b) => b.payment_date.localeCompare(a.payment_date)) : []),
    [historyDebt, payments],
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('debts.title')}
        actions={
          <Button onClick={openAdd}>
            <Plus size={16} /> {t('debts.addDebt')}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label={t('debts.totalOwed')} value={fmt(totalOwed)} tone="expense" icon={<HandCoins size={16} />} />
        <StatCard label={t('debts.totalReceivable')} value={fmt(totalReceivable)} tone="income" icon={<HandCoins size={16} />} />
        <StatCard label={t('debts.summary')} value={fmt(totalReceivable - totalOwed, { signed: true })} tone={totalReceivable - totalOwed >= 0 ? 'income' : 'expense'} />
      </div>

      <div className="flex rounded-xl bg-line/60 p-1 dark:bg-line-dark/50">
        {[
          { value: 'i_owe' as DebtType, label: t('debts.iOwe') },
          { value: 'owed_to_me' as DebtType, label: t('debts.owedToMe') },
        ].map((opt) => (
          <button
            key={opt.value}
            onClick={() => setTab(opt.value)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
              tab === opt.value ? 'bg-card text-navy-800 shadow-sm dark:bg-navy-700 dark:text-white' : 'text-ink-soft dark:text-ink-dark-soft'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-ink-soft/80 dark:text-ink-dark-soft/80">{t('debts.paymentsLinked')}</p>

      {shown.length === 0 ? (
        <EmptyState icon={<HandCoins size={40} />} title={t('common.noData')} subtitle={t('debts.addDebt')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {shown.map((debt) => (
            <Card key={debt.id} className="p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">{debt.person_name}</p>
                  <p className="text-xs text-ink-soft dark:text-ink-dark-soft">
                    {debt.due_date ? `${t('debts.dueDate')}: ${formatDate(debt.due_date, 'fr')}` : t('debts.noDueDate')}
                  </p>
                </div>
                {debt.status === 'settled' ? <Badge color="income">{t('debts.settled')}</Badge> : <Badge color="warning">{t('debts.active')}</Badge>}
              </div>
              <div className="mb-1 flex items-baseline justify-between" dir="ltr">
                <span className="text-xl font-extrabold tabular">{fmt(debt.remaining_amount)}</span>
                <span className="text-xs text-ink-soft dark:text-ink-dark-soft">/ {fmt(debt.original_amount)}</span>
              </div>
              <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-line/70 dark:bg-line-dark">
                <div
                  className={`h-full rounded-full ${debt.debt_type === 'i_owe' ? 'bg-expense' : 'bg-income'}`}
                  style={{ width: `${Math.round((1 - debt.remaining_amount / debt.original_amount) * 100)}%` }}
                />
              </div>
              {debt.description && <p className="mb-3 text-xs text-ink-soft dark:text-ink-dark-soft">{debt.description}</p>}
              <div className="flex gap-2">
                {debt.status === 'active' && (
                  <Button
                    variant={debt.debt_type === 'i_owe' ? 'expense' : 'income'}
                    className="flex-1 !py-2 text-xs"
                    onClick={() => {
                      setPayModal(debt)
                      setPayAccount(String(debt.account_id))
                      setPayDate(todayStr())
                      setPayAmount('')
                    }}
                  >
                    {t('debts.repay')}
                  </Button>
                )}
                <Button variant="outline" className="flex-1 !py-2 text-xs" onClick={() => setHistoryDebt(debt)}>
                  {t('debts.paymentHistory')}
                </Button>
                <Button variant="danger" className="!px-2 !py-2" onClick={() => void removeDebt(debt)} aria-label={t('common.delete')}>
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={addModal} onClose={() => setAddModal(false)} title={t('debts.addDebt')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void saveDebt()
          }}
          className="space-y-4"
        >
          <Field label={t('debts.direction')}>
            <Select value={dirType} onChange={(e) => setDirType(e.target.value as DebtType)}>
              <option value="i_owe">{t('debts.iOweDir')}</option>
              <option value="owed_to_me">{t('debts.owedToMeDir')}</option>
            </Select>
          </Field>
          <Field label={t('common.person')}>
            <Input value={person} onChange={(e) => setPerson(e.target.value)} required />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('debts.originalAmount')}>
              <Input inputMode="decimal" dir="ltr" value={original} onChange={(e) => setOriginal(e.target.value)} placeholder="0.00" required />
            </Field>
            <Field label={t('common.account')}>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('debts.startDate')}>
              <Input type="date" dir="ltr" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </Field>
            <Field label={t('debts.dueDate')}>
              <Input type="date" dir="ltr" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          </div>
          <Field label={`${t('common.description')} (${t('common.optional')})`}>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1">{t('common.save')}</Button>
            <Button type="button" variant="ghost" onClick={() => setAddModal(false)}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={payModal !== null} onClose={() => setPayModal(null)} title={`${t('debts.addPayment')} — ${payModal?.person_name ?? ''}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void doPay()
          }}
          className="space-y-4"
        >
          <p className="rounded-xl bg-surface px-3 py-2 text-sm dark:bg-navy-900">
            {t('debts.remainingAmount')}: <strong className="tabular">{fmt(payModal?.remaining_amount ?? 0)}</strong>
          </p>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('debts.paymentAmount')}>
              <Input inputMode="decimal" dir="ltr" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="0.00" required autoFocus />
            </Field>
            <Field label={t('debts.paymentDate')}>
              <Input type="date" dir="ltr" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
            </Field>
          </div>
          <Field label={payModal?.debt_type === 'i_owe' ? t('debts.payFrom') : t('debts.receiveIn')}>
            <Select value={payAccount} onChange={(e) => setPayAccount(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1" variant={payModal?.debt_type === 'i_owe' ? 'expense' : 'income'}>
              {t('common.confirm')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setPayModal(null)}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={historyDebt !== null} onClose={() => setHistoryDebt(null)} title={`${t('debts.paymentHistory')} — ${historyDebt?.person_name ?? ''}`}>
        {debtPayments.length === 0 ? (
          <EmptyState title={t('common.noData')} />
        ) : (
          <div className="divide-y divide-line/60 dark:divide-line-dark/60">
            {debtPayments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="text-sm font-semibold">{formatDate(p.payment_date, 'fr')}</p>
                  <p className="text-xs text-ink-soft dark:text-ink-dark-soft">{accounts.find((a) => a.id === p.account_id)?.name ?? '—'}</p>
                </div>
                <span className="text-sm font-bold tabular" dir="ltr">{fmt(p.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
