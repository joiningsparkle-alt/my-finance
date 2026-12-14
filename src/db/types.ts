export type TransactionType = 'income' | 'expense'
export type AccountType = 'cash' | 'bank' | 'savings' | 'other'
export type DebtType = 'i_owe' | 'owed_to_me'
export type DebtStatus = 'active' | 'settled'
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly'
export type ThemeMode = 'light' | 'dark' | 'system'
export type Lang = 'ar' | 'fr'

export interface Account {
  id?: number
  name: string
  type: AccountType
  initial_balance: number
  color: string
  allow_overdraft: boolean
  created_at: string
}

export interface Category {
  id?: number
  name_ar: string
  name_fr: string
  type: TransactionType
  icon: string
  color: string
  is_default: 0 | 1
}

export interface Transaction {
  id?: number
  type: TransactionType
  amount: number
  description: string
  category_id: number
  account_id: number
  transaction_date: string
  transaction_time: string
  notes?: string
  recurring_rule_id?: number
  debt_payment_id?: number
  created_at: string
  updated_at: string
}

export interface Transfer {
  id?: number
  source_account_id: number
  destination_account_id: number
  amount: number
  transfer_date: string
  transfer_time: string
  description?: string
  notes?: string
  created_at: string
}

export interface Budget {
  id?: number
  category_id: number
  month: number
  year: number
  budget_amount: number
}

export interface Debt {
  id?: number
  person_name: string
  debt_type: DebtType
  original_amount: number
  remaining_amount: number
  start_date: string
  due_date?: string
  status: DebtStatus
  description?: string
  account_id: number
  created_at: string
}

export interface DebtPayment {
  id?: number
  debt_id: number
  amount: number
  payment_date: string
  account_id: number
  transaction_id?: number
  created_at: string
}

export interface RecurringRule {
  id?: number
  transaction_type: TransactionType
  amount: number
  description: string
  category_id: number
  account_id: number
  frequency: Frequency
  start_date: string
  end_date?: string
  next_execution_date: string
  is_active: 0 | 1
  created_at: string
}

export interface NotificationPrefs {
  budget_threshold: boolean
  budget_exceeded: boolean
  upcoming_recurring: boolean
  upcoming_debt: boolean
  unusual_spending: boolean
}

export interface AppSettings {
  language: Lang
  currency: string
  theme: ThemeMode
  auto_lock_minutes: number
  lock_enabled: boolean
  pin_hash?: string
  pin_salt?: string
  webauthn_credential_id?: string
  notifications: NotificationPrefs
  last_backup_at?: string
  demo_seeded: boolean
  onboarded: boolean
}

export interface SettingRow {
  key: string
  value: unknown
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  currency: 'MAD',
  theme: 'system',
  auto_lock_minutes: 5,
  lock_enabled: false,
  notifications: {
    budget_threshold: true,
    budget_exceeded: true,
    upcoming_recurring: true,
    upcoming_debt: true,
    unusual_spending: true,
  },
  demo_seeded: false,
  onboarded: false,
}
