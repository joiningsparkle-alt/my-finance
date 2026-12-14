import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { db } from '@/db/db'
import type { Frequency, RecurringRule, TransactionType } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Segmented, Select } from '@/components/ui'
import { formatDate, todayStr } from '@/lib/dates'
import { parseAmountToCents } from '@/lib/money'

const FREQUENCIES: Frequency[] = ['daily', 'weekly', 'monthly', 'yearly']

export function RecurringPage() {
  const { t, fmt, catName, confirm, toast } = useApp()
  const rules = useLiveQuery(() => db.recurring_rules.toArray(), []) ?? []
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []

  const [modal, setModal] = useState<{ open: boolean; editing: RecurringRule | null }>({ open: false, editing: null })
  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [startDate, setStartDate] = useState(todayStr())
  const [endDate, setEndDate] = useState('')

  const openModal = (rule?: RecurringRule) => {
    if (rule) {
      setType(rule.transaction_type)
      setAmount(String(rule.amount / 100))
      setDescription(rule.description)
      setCategoryId(String(rule.category_id))
      setAccountId(String(rule.account_id))
      setFrequency(rule.frequency)
      setStartDate(rule.start_date)
      setEndDate(rule.end_date ?? '')
      setModal({ open: true, editing: rule })
    } else {
      setType('expense')
      setAmount('')
      setDescription('')
      setCategoryId('')
      setAccountId(accounts[0] ? String(accounts[0].id) : '')
      setFrequency('monthly')
      setStartDate(todayStr())
      setEndDate('')
      setModal({ open: true, editing: null })
    }
  }

  const save = async () => {
    const cents = parseAmountToCents(amount)
    if (!description.trim() || cents === null || cents <= 0 || !categoryId || !accountId) {
      toast(t('common.required'), 'error')
      return
    }
    const base = {
      transaction_type: type,
      amount: cents,
      description: description.trim(),
      category_id: Number(categoryId),
      account_id: Number(accountId),
      frequency,
      start_date: startDate,
      end_date: endDate || undefined,
      is_active: modal.editing?.is_active ?? (1 as 0 | 1),
      created_at: modal.editing?.created_at ?? new Date().toISOString(),
    }
    if (modal.editing) {
      await db.recurring_rules.update(modal.editing.id!, base)
      toast(t('common.updated'))
    } else {
      await db.recurring_rules.add({ ...base, next_execution_date: startDate })
      toast(t('common.saved'))
    }
    setModal({ open: false, editing: null })
  }

  const toggleActive = async (rule: RecurringRule) => {
    await db.recurring_rules.update(rule.id!, { is_active: rule.is_active ? 0 : 1 })
  }

  const remove = async (rule: RecurringRule) => {
    const ok = await confirm({ title: t('common.delete'), message: t('common.deleteConfirm'), danger: true, confirmLabel: t('common.delete') })
    if (!ok) return
    await db.recurring_rules.delete(rule.id!)
    toast(t('common.deleted'))
  }

  const typeCategories = categories.filter((c) => c.type === type)

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('recurring.title')}
        actions={
          <Button onClick={() => openModal()}>
            <Plus size={16} /> {t('recurring.addRule')}
          </Button>
        }
      />

      <p className="rounded-xl bg-line/40 px-4 py-3 text-xs text-ink-soft dark:bg-line-dark/40 dark:text-ink-dark-soft">
        {t('recurring.executedNote')}
      </p>

      {rules.length === 0 ? (
        <EmptyState title={t('recurring.empty')} subtitle={t('recurring.addRule')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rules.map((rule) => {
            const cat = categories.find((c) => c.id === rule.category_id)
            const isIncome = rule.transaction_type === 'income'
            return (
              <Card key={rule.id} className={`p-4 ${rule.is_active ? '' : 'opacity-60'}`}>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{rule.description}</p>
                    <p className="text-xs text-ink-soft dark:text-ink-dark-soft">
                      {cat ? catName(cat) : '—'} · {accounts.find((a) => a.id === rule.account_id)?.name ?? '—'}
                    </p>
                  </div>
                  <span className={`text-sm font-bold tabular ${isIncome ? 'text-income' : 'text-expense'}`} dir="ltr">
                    {isIncome ? '+' : '−'} {fmt(rule.amount)}
                  </span>
                </div>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                  <Badge color="neutral">{t(`recurring.${rule.frequency}`)}</Badge>
                  <Badge color="neutral">
                    {t('recurring.nextExecution')}: {formatDate(rule.next_execution_date, 'fr')}
                  </Badge>
                  <Badge color={rule.is_active ? 'income' : 'neutral'}>{rule.is_active ? t('common.active') : t('common.inactive')}</Badge>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1 !py-2 text-xs" onClick={() => openModal(rule)}>
                    <Pencil size={13} /> {t('common.edit')}
                  </Button>
                  <Button variant="ghost" className="!px-2 !py-2" onClick={() => void toggleActive(rule)} aria-label={t('common.active')}>
                    <Power size={14} className={rule.is_active ? 'text-income' : ''} />
                  </Button>
                  <Button variant="danger" className="!px-2 !py-2" onClick={() => void remove(rule)} aria-label={t('common.delete')}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modal.open} onClose={() => setModal({ open: false, editing: null })} title={modal.editing ? t('recurring.editRule') : t('recurring.addRule')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
          className="space-y-4"
        >
          <Segmented
            options={[
              { value: 'expense' as TransactionType, label: t('tx.typeExpense') },
              { value: 'income' as TransactionType, label: t('tx.typeIncome') },
            ]}
            value={type}
            onChange={(v) => {
              setType(v)
              setCategoryId('')
            }}
          />
          <Field label={t('common.description')}>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} required />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('common.amount')}>
              <Input inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required />
            </Field>
            <Field label={t('recurring.frequency')}>
              <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {t(`recurring.${f}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.category')}>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                <option value="">{t('common.selectCategory')}</option>
                {typeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {catName(c)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.account')}>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                <option value="">{t('common.selectAccount')}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('recurring.startDate')}>
              <Input type="date" dir="ltr" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </Field>
            <Field label={`${t('recurring.endDate')} (${t('recurring.noEndDate')})`}>
              <Input type="date" dir="ltr" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </Field>
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1">{t('common.save')}</Button>
            <Button type="button" variant="ghost" onClick={() => setModal({ open: false, editing: null })}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
