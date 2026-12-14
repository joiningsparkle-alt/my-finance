import Dexie, { type Table } from 'dexie'
import type {
  Account,
  Budget,
  Category,
  Debt,
  DebtPayment,
  RecurringRule,
  SettingRow,
  Transaction,
  Transfer,
} from './types'

export class FinanceDB extends Dexie {
  accounts!: Table<Account, number>
  categories!: Table<Category, number>
  transactions!: Table<Transaction, number>
  transfers!: Table<Transfer, number>
  budgets!: Table<Budget, number>
  debts!: Table<Debt, number>
  debt_payments!: Table<DebtPayment, number>
  recurring_rules!: Table<RecurringRule, number>
  settings!: Table<SettingRow, string>

  constructor() {
    super('my-finance')
    this.version(1).stores({
      accounts: '++id, name, type',
      categories: '++id, type, is_default',
      transactions:
        '++id, type, amount, category_id, account_id, transaction_date, recurring_rule_id, debt_payment_id, [account_id+transaction_date], [type+transaction_date]',
      transfers:
        '++id, source_account_id, destination_account_id, transfer_date, [source_account_id+transfer_date], [destination_account_id+transfer_date]',
      budgets: '++id, category_id, year, month, [category_id+month+year]',
      debts: '++id, debt_type, status, due_date',
      debt_payments: '++id, debt_id, payment_date, transaction_id',
      recurring_rules: '++id, is_active, next_execution_date',
      settings: 'key',
    })
  }
}

export const db = new FinanceDB()

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return row === undefined ? fallback : (row.value as T)
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}
