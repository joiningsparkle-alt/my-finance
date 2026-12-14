import { db } from '@/db/db'
import type { Account, Budget, Category, Debt, DebtPayment, RecurringRule, Transaction, Transfer } from '@/db/types'

export const BACKUP_VERSION = 1

export interface BackupFile {
  app: 'my-finance'
  version: number
  exported_at: string
  data: {
    accounts: Account[]
    categories: Category[]
    transactions: Transaction[]
    transfers: Transfer[]
    budgets: Budget[]
    debts: Debt[]
    debt_payments: DebtPayment[]
    recurring_rules: RecurringRule[]
    settings: Array<{ key: string; value: unknown }>
  }
}

const REQUIRED_NUMERIC = new Set(['amount', 'initial_balance', 'budget_amount', 'original_amount', 'remaining_amount'])

function isInt(n: unknown): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0
}

function validateRows<T extends object>(
  rows: unknown,
  required: string[],
  table: string,
  errors: string[],
): T[] {
  if (!Array.isArray(rows)) {
    errors.push(`${table}: not an array`)
    return []
  }
  return rows.filter((row) => {
    if (typeof row !== 'object' || row === null) {
      errors.push(`${table}: invalid row`)
      return false
    }
    const r = row as Record<string, unknown>
    for (const field of required) {
      if (r[field] === undefined) {
        errors.push(`${table}: missing ${field}`)
        return false
      }
      if (REQUIRED_NUMERIC.has(field) && !isInt(r[field])) {
        errors.push(`${table}: ${field} must be a non-negative integer (centimes)`)
        return false
      }
    }
    return true
  }) as T[]
}

export function validateBackup(raw: unknown): { ok: boolean; errors: string[]; backup?: BackupFile } {
  const errors: string[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: ['Invalid file: not an object'] }
  }
  const b = raw as Partial<BackupFile>
  if (b.app !== 'my-finance') errors.push('Not a My Finance backup file')
  if (b.version !== BACKUP_VERSION) errors.push(`Unsupported backup version: ${String(b.version)}`)
  if (!b.data || typeof b.data !== 'object') {
    errors.push('Missing data section')
    return { ok: false, errors }
  }
  const d = b.data as BackupFile['data']
  const accounts = validateRows<Account>(d.accounts, ['name', 'type', 'initial_balance', 'created_at'], 'accounts', errors)
  const categories = validateRows<Category>(d.categories, ['name_ar', 'name_fr', 'type'], 'categories', errors)
  const transactions = validateRows<Transaction>(
    d.transactions,
    ['type', 'amount', 'description', 'category_id', 'account_id', 'transaction_date', 'transaction_time', 'created_at', 'updated_at'],
    'transactions',
    errors,
  )
  validateRows<Transfer>(d.transfers, ['source_account_id', 'destination_account_id', 'amount', 'transfer_date', 'created_at'], 'transfers', errors)
  validateRows<Budget>(d.budgets, ['category_id', 'month', 'year', 'budget_amount'], 'budgets', errors)
  const debts = validateRows<Debt>(d.debts, ['person_name', 'debt_type', 'original_amount', 'remaining_amount', 'status', 'created_at'], 'debts', errors)
  validateRows<DebtPayment>(d.debt_payments, ['debt_id', 'amount', 'payment_date', 'account_id', 'created_at'], 'debt_payments', errors)
  validateRows<RecurringRule>(d.recurring_rules, ['transaction_type', 'amount', 'category_id', 'account_id', 'frequency', 'next_execution_date'], 'recurring_rules', errors)
  if (!Array.isArray(d.settings)) errors.push('settings: not an array')

  const accountIds = new Set(accounts.map((a) => a.id).filter(Boolean))
  const categoryIds = new Set(categories.map((c) => c.id).filter(Boolean))
  for (const t of transactions) {
    if (!accountIds.has(t.account_id)) errors.push(`transactions: unknown account_id ${t.account_id}`)
    if (!categoryIds.has(t.category_id)) errors.push(`transactions: unknown category_id ${t.category_id}`)
  }
  for (const debt of debts) {
    if (debt.remaining_amount > debt.original_amount) errors.push(`debts: remaining > original for ${debt.person_name}`)
  }

  return {
    ok: errors.length === 0,
    errors,
    backup: errors.length === 0 ? ({ ...b, data: d } as BackupFile) : undefined,
  }
}

async function getSettingsValue(): Promise<Record<string, unknown>> {
  const row = await db.settings.get('app')
  return (row?.value ?? {}) as Record<string, unknown>
}

export async function createBackupObject(): Promise<BackupFile> {
  const [accounts, categories, transactions, transfers, budgets, debts, debt_payments, recurring_rules, settings] =
    await Promise.all([
      db.accounts.toArray(),
      db.categories.toArray(),
      db.transactions.toArray(),
      db.transfers.toArray(),
      db.budgets.toArray(),
      db.debts.toArray(),
      db.debt_payments.toArray(),
      db.recurring_rules.toArray(),
      db.settings.toArray(),
    ])
  return {
    app: 'my-finance',
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    data: { accounts, categories, transactions, transfers, budgets, debts, debt_payments, recurring_rules, settings },
  }
}

export async function exportBackup(): Promise<void> {
  const backup = await createBackupObject()
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const d = new Date()
  a.href = url
  a.download = `my-finance-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`
  a.click()
  URL.revokeObjectURL(url)
  await db.settings.put({ key: 'last_backup', value: backup })
  await db.settings.put({ key: 'app', value: { ...(await getSettingsValue()), last_backup_at: backup.exported_at } })
}

export async function importBackup(raw: unknown): Promise<{ ok: boolean; errors: string[] }> {
  const { ok, errors, backup } = validateBackup(raw)
  if (!ok || !backup) return { ok, errors }
  const d = backup.data
  await db.transaction(
    'rw',
    [db.accounts, db.categories, db.transactions, db.transfers, db.budgets, db.debts, db.debt_payments, db.recurring_rules, db.settings],
    async () => {
      await Promise.all([
        db.accounts.clear(),
        db.categories.clear(),
        db.transactions.clear(),
        db.transfers.clear(),
        db.budgets.clear(),
        db.debts.clear(),
        db.debt_payments.clear(),
        db.recurring_rules.clear(),
      ])
      await db.accounts.bulkAdd(d.accounts)
      await db.categories.bulkAdd(d.categories)
      await db.transactions.bulkAdd(d.transactions)
      await db.transfers.bulkAdd(d.transfers)
      await db.budgets.bulkAdd(d.budgets)
      await db.debts.bulkAdd(d.debts)
      await db.debt_payments.bulkAdd(d.debt_payments)
      await db.recurring_rules.bulkAdd(d.recurring_rules)
      for (const row of d.settings) await db.settings.put(row)
    },
  )
  return { ok: true, errors: [] }
}

export async function restoreLastBackup(): Promise<boolean> {
  const row = await db.settings.get('last_backup')
  if (!row) return false
  const result = await importBackup(row.value)
  return result.ok
}

export async function resetAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.accounts, db.categories, db.transactions, db.transfers, db.budgets, db.debts, db.debt_payments, db.recurring_rules, db.settings],
    async () => {
      await Promise.all([
        db.accounts.clear(),
        db.categories.clear(),
        db.transactions.clear(),
        db.transfers.clear(),
        db.budgets.clear(),
        db.debts.clear(),
        db.debt_payments.clear(),
        db.recurring_rules.clear(),
        db.settings.clear(),
      ])
    },
  )
}

export async function removeDemoData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.transactions, db.transfers, db.budgets, db.debts, db.debt_payments, db.recurring_rules, db.settings],
    async () => {
      await Promise.all([
        db.transactions.clear(),
        db.transfers.clear(),
        db.budgets.clear(),
        db.debts.clear(),
        db.debt_payments.clear(),
        db.recurring_rules.clear(),
      ])
      await db.settings.put({ key: 'app', value: { ...(await getSettingsValue()), demo_seeded: false } })
    },
  )
}
