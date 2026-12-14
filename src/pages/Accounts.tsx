import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { db } from '@/db/db'
import type { Account, AccountType } from '@/db/types'
import { useApp } from '@/state/AppContext'
import { AccountAvatar, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Toggle } from '@/components/ui'
import { computeAccounts } from '@/lib/calc'
import { formatDate, nowTimeStr, todayStr } from '@/lib/dates'
import { parseAmountToCents } from '@/lib/money'

const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'savings', 'other']
const COLORS = ['#16A085', '#2E86C1', '#B05BDF', '#E98A2B', '#E45B64', '#203D60', '#0E9F8C', '#D45BA2']

export function AccountsPage() {
  const { t, fmt, confirm, toast } = useApp()
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const transfers = useLiveQuery(() => db.transfers.toArray(), []) ?? []

  const computed = useMemo(() => computeAccounts(accounts, transactions, transfers), [accounts, transactions, transfers])
  const balances = useMemo(() => Object.fromEntries(computed.map((c) => [c.account.id, c.currentBalance])), [computed])

  const [accountModal, setAccountModal] = useState<{ open: boolean; editing: Account | null }>({ open: false, editing: null })
  const [transferModal, setTransferModal] = useState(false)

  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('cash')
  const [initial, setInitial] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [overdraft, setOverdraft] = useState(false)

  const [srcId, setSrcId] = useState('')
  const [dstId, setDstId] = useState('')
  const [amount, setAmount] = useState('')
  const [trDate, setTrDate] = useState(todayStr())
  const [trDesc, setTrDesc] = useState('')

  const openAccountModal = (account?: Account) => {
    if (account) {
      setName(account.name)
      setType(account.type)
      setInitial(String(account.initial_balance / 100))
      setColor(account.color)
      setOverdraft(account.allow_overdraft)
      setAccountModal({ open: true, editing: account })
    } else {
      setName('')
      setType('cash')
      setInitial('')
      setColor(COLORS[Math.floor(Math.random() * COLORS.length)])
      setOverdraft(false)
      setAccountModal({ open: true, editing: null })
    }
  }

  const saveAccount = async () => {
    const cents = parseAmountToCents(initial) ?? 0
    if (!name.trim()) {
      toast(t('common.required'), 'error')
      return
    }
    if (accountModal.editing) {
      await db.accounts.update(accountModal.editing.id!, { name: name.trim(), type, initial_balance: cents, color, allow_overdraft: overdraft })
      toast(t('common.updated'))
    } else {
      await db.accounts.add({ name: name.trim(), type, initial_balance: cents, color, allow_overdraft: overdraft, created_at: new Date().toISOString() })
      toast(t('common.saved'))
    }
    setAccountModal({ open: false, editing: null })
  }

  const deleteAccount = async (account: Account) => {
    const ok = await confirm({ title: t('common.delete'), message: t('accounts.deleteAccountConfirm'), danger: true, confirmLabel: t('common.delete') })
    if (!ok) return
    const id = account.id!
    await db.transaction('rw', [db.accounts, db.transactions, db.transfers], async () => {
      await db.transactions.where('account_id').equals(id).delete()
      await db.transfers.where('source_account_id').equals(id).delete()
      await db.transfers.where('destination_account_id').equals(id).delete()
      await db.accounts.delete(id)
    })
    toast(t('common.deleted'))
  }

  const doTransfer = async () => {
    const cents = parseAmountToCents(amount)
    if (!srcId || !dstId) {
      toast(t('common.required'), 'error')
      return
    }
    if (srcId === dstId) {
      toast(t('accounts.sameAccountError'), 'error')
      return
    }
    if (cents === null || cents <= 0) {
      toast(t('common.invalidAmount'), 'error')
      return
    }
    const src = accounts.find((a) => a.id === Number(srcId))
    if (src && !src.allow_overdraft && (balances[src.id!] ?? 0) - cents < 0) {
      toast(t('accounts.insufficientFunds'), 'error')
      return
    }
    await db.transfers.add({
      source_account_id: Number(srcId),
      destination_account_id: Number(dstId),
      amount: cents,
      transfer_date: trDate,
      transfer_time: nowTimeStr(),
      description: trDesc.trim() || undefined,
      created_at: new Date().toISOString(),
    })
    toast(t('common.saved'))
    setTransferModal(false)
    setAmount('')
    setTrDesc('')
  }

  const recentTransfers = useMemo(
    () => [...transfers].sort((a, b) => (b.transfer_date + b.transfer_time).localeCompare(a.transfer_date + a.transfer_time)).slice(0, 8),
    [transfers],
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('accounts.title')}
        actions={
          <>
            <Button variant="outline" onClick={() => setTransferModal(true)}>
              <ArrowLeftRight size={16} /> {t('accounts.newTransfer')}
            </Button>
            <Button onClick={() => openAccountModal()}>
              <Plus size={16} /> {t('accounts.addAccount')}
            </Button>
          </>
        }
      />

      {computed.length === 0 ? (
        <EmptyState title={t('common.noData')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {computed.map(({ account, currentBalance, totalIncome, totalExpense }) => (
            <Card key={account.id} className="p-5">
              <div className="mb-4 flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <AccountAvatar name={account.name} color={account.color} size={44} />
                  <div>
                    <p className="font-bold">{account.name}</p>
                    <p className="text-xs text-ink-soft dark:text-ink-dark-soft">{t(`accounts.type.${account.type}`)}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button className="rounded-lg p-1.5 text-ink-soft hover:bg-line/60 dark:text-ink-dark-soft dark:hover:bg-line-dark/60" onClick={() => openAccountModal(account)} aria-label={t('common.edit')}>
                    <Pencil size={14} />
                  </button>
                  <button className="rounded-lg p-1.5 text-expense hover:bg-expense/10" onClick={() => void deleteAccount(account)} aria-label={t('common.delete')}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <p className="text-[11px] font-semibold text-ink-soft dark:text-ink-dark-soft">{t('accounts.currentBalance')}</p>
              <p className={`text-2xl font-extrabold tabular ${currentBalance < 0 ? 'text-expense' : ''}`} dir="ltr">
                {fmt(currentBalance)}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-income-soft p-2 dark:bg-income/10">
                  <ArrowUpRight size={14} className="mx-auto text-income" />
                  <p className="mt-0.5 text-xs font-bold tabular text-income-dark dark:text-income" dir="ltr">{fmt(totalIncome)}</p>
                </div>
                <div className="rounded-xl bg-expense-soft p-2 dark:bg-expense/10">
                  <ArrowDownLeft size={14} className="mx-auto text-expense" />
                  <p className="mt-0.5 text-xs font-bold tabular text-expense-dark dark:text-expense" dir="ltr">{fmt(totalExpense)}</p>
                </div>
                <div className="rounded-xl bg-line/50 p-2 dark:bg-line-dark/50">
                  <ArrowLeftRight size={14} className="mx-auto text-ink-soft dark:text-ink-dark-soft" />
                  <p className="mt-0.5 text-xs font-bold tabular text-ink-soft dark:text-ink-dark-soft" dir="ltr">
                    {fmt(computed.find((c) => c.account.id === account.id)?.transfersIn ?? 0)}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card className="p-5">
        <h3 className="mb-2 font-bold">{t('accounts.newTransfer')}</h3>
        {recentTransfers.length === 0 ? (
          <p className="py-3 text-center text-sm text-ink-soft dark:text-ink-dark-soft">{t('common.noData')}</p>
        ) : (
          <div className="divide-y divide-line/60 dark:divide-line-dark/60">
            {recentTransfers.map((tr) => (
              <div key={tr.id} className="flex items-center gap-3 py-2.5">
                <ArrowLeftRight size={16} className="shrink-0 text-navy-700 dark:text-navy-100" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {accounts.find((a) => a.id === tr.source_account_id)?.name ?? '—'} →{' '}
                    {accounts.find((a) => a.id === tr.destination_account_id)?.name ?? '—'}
                  </p>
                  <p className="text-xs text-ink-soft dark:text-ink-dark-soft">{formatDate(tr.transfer_date, 'fr')}</p>
                </div>
                <span className="text-sm font-bold tabular" dir="ltr">{fmt(tr.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={accountModal.open} onClose={() => setAccountModal({ open: false, editing: null })} title={accountModal.editing ? t('accounts.editAccount') : t('accounts.addAccount')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void saveAccount()
          }}
          className="space-y-4"
        >
          <Field label={t('accounts.accountName')}>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('accounts.accountType')}>
              <Select value={type} onChange={(e) => setType(e.target.value as AccountType)}>
                {ACCOUNT_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {t(`accounts.type.${tp}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('accounts.initialBalance')}>
              <Input inputMode="decimal" dir="ltr" value={initial} onChange={(e) => setInitial(e.target.value)} placeholder="0.00" />
            </Field>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink-soft dark:text-ink-dark-soft">{t('common.name')}</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={`h-8 w-8 rounded-full transition-transform ${color === c ? 'scale-110 ring-2 ring-navy-700 ring-offset-2 dark:ring-offset-navy-950' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-surface px-3 py-2.5 dark:bg-navy-900">
            <span className="text-sm font-semibold">{t('accounts.overdraftAllowed')}</span>
            <Toggle checked={overdraft} onChange={setOverdraft} label={t('accounts.overdraftAllowed')} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1">{t('common.save')}</Button>
            <Button type="button" variant="ghost" onClick={() => setAccountModal({ open: false, editing: null })}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={transferModal} onClose={() => setTransferModal(false)} title={t('accounts.newTransfer')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void doTransfer()
          }}
          className="space-y-4"
        >
          <Field label={t('accounts.sourceAccount')}>
            <Select value={srcId} onChange={(e) => setSrcId(e.target.value)} required>
              <option value="">{t('common.selectAccount')}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {fmt(balances[a.id!] ?? 0)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('accounts.destinationAccount')}>
            <Select value={dstId} onChange={(e) => setDstId(e.target.value)} required>
              <option value="">{t('common.selectAccount')}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {fmt(balances[a.id!] ?? 0)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('accounts.transferAmount')}>
              <Input inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required />
            </Field>
            <Field label={t('accounts.transferDate')}>
              <Input type="date" dir="ltr" value={trDate} onChange={(e) => setTrDate(e.target.value)} required />
            </Field>
          </div>
          <Field label={`${t('common.description')} (${t('common.optional')})`}>
            <Input value={trDesc} onChange={(e) => setTrDesc(e.target.value)} />
          </Field>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1">{t('common.confirm')}</Button>
            <Button type="button" variant="ghost" onClick={() => setTransferModal(false)}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
