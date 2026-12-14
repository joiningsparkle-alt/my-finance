import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { Transaction, TransactionType } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { Button, Field, Input, Modal, Segmented, Select, Textarea } from '@/components/ui'
import { nowTimeStr, todayStr } from '@/lib/dates'
import { parseAmountToCents } from '@/lib/money'

interface FormState {
  type: TransactionType
  amount: string
  description: string
  category_id: string
  account_id: string
  transaction_date: string
  transaction_time: string
  notes: string
}

interface TxFormRequest {
  type?: TransactionType
  date?: string
  editing?: Transaction | null
  presetAmount?: number
}

interface TxFormContextValue {
  openForm: (request?: TxFormRequest) => void
}

const TxFormContext = createContext<TxFormContextValue | null>(null)

export function useTxForm(): TxFormContextValue {
  const ctx = useContext(TxFormContext)
  if (!ctx) throw new Error('useTxForm outside provider')
  return ctx
}

export function TxFormProvider({ children }: { children: React.ReactNode }) {
  const { t, fmt, catName, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm('expense'))

  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []

  const balances: Record<number, number> = {}
  for (const a of accounts) balances[a.id!] = a.initial_balance
  for (const tx of transactions) {
    if (tx.type === 'income') balances[tx.account_id] = (balances[tx.account_id] ?? 0) + tx.amount
    else balances[tx.account_id] = (balances[tx.account_id] ?? 0) - tx.amount
  }

  function emptyForm(type: TransactionType): FormState {
    return {
      type,
      amount: '',
      description: '',
      category_id: '',
      account_id: '',
      transaction_date: todayStr(),
      transaction_time: nowTimeStr(),
      notes: '',
    }
  }

  const openForm = (request?: TxFormRequest) => {
    const type = request?.editing?.type ?? request?.type ?? 'expense'
    if (request?.editing) {
      const tx = request.editing
      setEditing(tx)
      setForm({
        type: tx.type,
        amount: String(tx.amount / 100),
        description: tx.description,
        category_id: String(tx.category_id),
        account_id: String(tx.account_id),
        transaction_date: tx.transaction_date,
        transaction_time: tx.transaction_time,
        notes: tx.notes ?? '',
      })
    } else {
      setEditing(null)
      const base = emptyForm(type)
      base.transaction_date = request?.date ?? todayStr()
      if (request?.presetAmount) base.amount = String(request.presetAmount / 100)
      setForm(base)
    }
    setOpen(true)
  }

  const typeCategories = useMemo(() => categories.filter((c) => c.type === form.type), [categories, form.type])

  useEffect(() => {
    setForm((f) => {
      if (typeCategories.some((c) => String(c.id) === f.category_id)) return f
      return { ...f, category_id: typeCategories[0] ? String(typeCategories[0].id) : '' }
    })
  }, [typeCategories])

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }))

  const validate = (): Transaction | null => {
    const cents = parseAmountToCents(form.amount)
    if (cents === null || cents <= 0) {
      toast(t('common.invalidAmount'), 'error')
      return null
    }
    if (!form.description.trim()) {
      toast(t('common.required'), 'error')
      return null
    }
    if (!form.category_id || !form.account_id) {
      toast(t('common.required'), 'error')
      return null
    }
    const accountId = Number(form.account_id)
    const account = accounts.find((a) => a.id === accountId)
    if (
      form.type === 'expense' &&
      account &&
      !account.allow_overdraft &&
      (balances[accountId] ?? 0) - cents < 0 &&
      !editing
    ) {
      toast(t('accounts.insufficientFunds'), 'error')
      return null
    }
    const now = new Date().toISOString()
    return {
      ...(editing ?? {}),
      type: form.type,
      amount: cents,
      description: form.description.trim(),
      category_id: Number(form.category_id),
      account_id: accountId,
      transaction_date: form.transaction_date,
      transaction_time: form.transaction_time || nowTimeStr(),
      notes: form.notes.trim() || undefined,
      created_at: editing?.created_at ?? now,
      updated_at: now,
    } as Transaction
  }

  const save = async (keepOpen: boolean) => {
    const tx = validate()
    if (!tx) return
    try {
      if (editing) {
        await db.transactions.put(tx)
        toast(t('common.updated'))
      } else {
        await db.transactions.add(tx)
        toast(t('common.saved'))
      }
      if (keepOpen && !editing) {
        setForm({ ...emptyForm(form.type), transaction_date: form.transaction_date })
      } else {
        setOpen(false)
      }
    } catch {
      toast(t('common.invalidAmount'), 'error')
    }
  }

  return (
    <TxFormContext.Provider value={{ openForm }}>
      {children}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? t('tx.editTransaction') : t('tx.newTransaction')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save(false)
          }}
          className="space-y-4"
        >
          <Segmented
            options={[
              { value: 'expense' as TransactionType, label: t('tx.typeExpense') },
              { value: 'income' as TransactionType, label: t('tx.typeIncome') },
            ]}
            value={form.type}
            onChange={(type) => set({ type })}
          />
          <div className="relative">
            <Input
              inputMode="decimal"
              dir="ltr"
              className={`w-full py-4 text-center text-2xl font-extrabold tabular ${
                form.type === 'income' ? 'text-income' : 'text-expense'
              }`}
              placeholder={t('tx.amountPlaceholder')}
              value={form.amount}
              onChange={(e) => set({ amount: e.target.value })}
              autoFocus
              aria-label={t('common.amount')}
            />
            <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-soft/60">
              {t('settings.currency') === 'العملة' ? 'د.م.' : 'MAD'}
            </span>
          </div>
          <Field label={t('common.description')}>
            <Input value={form.description} onChange={(e) => set({ description: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('common.category')}>
              <Select value={form.category_id} onChange={(e) => set({ category_id: e.target.value })} required>
                <option value="">{t('common.selectCategory')}</option>
                {typeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {catName(c)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.account')}>
              <Select value={form.account_id} onChange={(e) => set({ account_id: e.target.value })} required>
                <option value="">{t('common.selectAccount')}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {fmt(balances[a.id!] ?? 0)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.date')}>
              <Input type="date" dir="ltr" value={form.transaction_date} onChange={(e) => set({ transaction_date: e.target.value })} required />
            </Field>
            <Field label={t('common.time')}>
              <Input type="time" dir="ltr" value={form.transaction_time} onChange={(e) => set({ transaction_time: e.target.value })} required />
            </Field>
          </div>
          <Field label={`${t('common.notes')} (${t('common.optional')})`}>
            <Textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>
          {editing && (editing.recurring_rule_id || editing.debt_payment_id) && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
              {editing.recurring_rule_id ? t('tx.editRecurringWarn') : t('tx.linkedToDebt')}
            </p>
          )}
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Button type="submit" className="flex-1">
              {t('common.save')}
            </Button>
            {!editing && (
              <Button type="button" variant="outline" className="flex-1" onClick={() => void save(true)}>
                {t('common.saveAndAdd')}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      </Modal>
    </TxFormContext.Provider>
  )
}
