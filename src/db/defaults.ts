import { db } from './db'
import type { Account, Category, Transaction } from './types'

export const DEFAULT_CATEGORIES: Category[] = [
  { name_ar: 'الراتب الشهري', name_fr: 'Salaire mensuel', type: 'income', icon: 'banknote', color: '#16A085', is_default: 1 },
  { name_ar: 'دخل تجاري', name_fr: 'Revenus commercial', type: 'income', icon: 'store', color: '#0E9F8C', is_default: 1 },
  { name_ar: 'دخل حر', name_fr: 'Freelance', type: 'income', icon: 'laptop', color: '#2E86C1', is_default: 1 },
  { name_ar: 'مبالغ مستردة', name_fr: 'Remboursements', type: 'income', icon: 'undo', color: '#7D8CE0', is_default: 1 },
  { name_ar: 'دخل آخر', name_fr: 'Autres revenus', type: 'income', icon: 'plus-circle', color: '#5B8DEF', is_default: 1 },
  { name_ar: 'أطعمة ومشروبات', name_fr: 'Alimentation', type: 'expense', icon: 'utensils', color: '#E45B64', is_default: 1 },
  { name_ar: 'نقل ومواصلات', name_fr: 'Transport', type: 'expense', icon: 'bus', color: '#E98A2B', is_default: 1 },
  { name_ar: 'فواتير وخدمات', name_fr: 'Factures', type: 'expense', icon: 'receipt', color: '#8E7AE5', is_default: 1 },
  { name_ar: 'مشتريات', name_fr: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#D45BA2', is_default: 1 },
  { name_ar: 'صحة', name_fr: 'Santé', type: 'expense', icon: 'heart', color: '#E45B8A', is_default: 1 },
  { name_ar: 'سكن وإيجار', name_fr: 'Logement', type: 'expense', icon: 'home', color: '#2E86C1', is_default: 1 },
  { name_ar: 'العائلة', name_fr: 'Famille', type: 'expense', icon: 'users', color: '#16A085', is_default: 1 },
  { name_ar: 'قروض وأقساط', name_fr: 'Crédits', type: 'expense', icon: 'landmark', color: '#B05BDF', is_default: 1 },
  { name_ar: 'ترفيه', name_fr: 'Loisirs', type: 'expense', icon: 'clapperboard', color: '#E9B44C', is_default: 1 },
  { name_ar: 'مصاريف أخرى', name_fr: 'Autres dépenses', type: 'expense', icon: 'more-horizontal', color: '#7A8CA6', is_default: 1 },
]

export const DEFAULT_ACCOUNTS: Account[] = [
  { name: 'المحفظة النقدية / Cash Wallet', type: 'cash', initial_balance: 150000, color: '#16A085', allow_overdraft: true, created_at: new Date().toISOString() },
  { name: 'CIH Bank', type: 'bank', initial_balance: 845000, color: '#2E86C1', allow_overdraft: false, created_at: new Date().toISOString() },
  { name: 'Attijariwafa — Épargne', type: 'savings', initial_balance: 1200000, color: '#B05BDF', allow_overdraft: false, created_at: new Date().toISOString() },
]

export async function ensureDefaults(): Promise<void> {
  const catCount = await db.categories.count()
  if (catCount === 0) await db.categories.bulkAdd(DEFAULT_CATEGORIES.map((c) => ({ ...c })))
  const accCount = await db.accounts.count()
  if (accCount === 0) await db.accounts.bulkAdd(DEFAULT_ACCOUNTS.map((a) => ({ ...a })))
}

export function dateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return dateStr(d)
}

function nowTime(h: number, min: number): string {
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export async function seedDemoData(): Promise<void> {
  const settingsRow = await db.settings.get('app')
  const st = (settingsRow?.value ?? {}) as { demo_seeded?: boolean }
  if (st.demo_seeded) return
  const accounts = await db.accounts.toArray()
  const categories = await db.categories.toArray()
  if (accounts.length === 0 || categories.length === 0) return
  const cash = accounts.find((a) => a.type === 'cash') ?? accounts[0]
  const bank = accounts.find((a) => a.type === 'bank') ?? accounts[accounts.length - 1]
  const cat = (nameFr: string) => categories.find((c) => c.name_fr === nameFr)!.id!

  const now = new Date().toISOString()
  const tx: Transaction[] = []
  const add = (
    type: 'income' | 'expense',
    amount: number,
    description: string,
    category: string,
    account: number,
    day: number,
    time: string,
  ) => {
    tx.push({
      type,
      amount,
      description,
      category_id: cat(category),
      account_id: account,
      transaction_date: daysAgo(day),
      transaction_time: time,
      created_at: now,
      updated_at: now,
    })
  }

  for (const d of [35, 5]) {
    add('income', 600000, 'الراتب الشهري', 'Salaire mensuel', bank.id!, d, nowTime(9, 0))
  }
  add('income', 45000, 'مشروع تصميم (فريلانس)', 'Freelance', bank.id!, 12, nowTime(18, 30))
  add('income', 12000, 'بيع هاتف قديم', 'Autres revenus', cash.id!, 8, nowTime(14, 0))
  add('income', 30000, 'أرباح تجارية', 'Revenus commercial', cash.id!, 3, nowTime(11, 15))

  const expenses: Array<[number, string, string, number, number, string]> = [
    [34, 'فاتورة الماء والكهرباء', 'Factures', 42000, bank.id!, nowTime(10, 0)],
    [33, 'قسط الإنترنت', 'Factures', 29900, bank.id!, nowTime(10, 5)],
    [30, 'تسوق أسبوعي', 'Alimentation', 65000, bank.id!, nowTime(19, 0)],
    [28, 'إيجار الشهر', 'Logement', 250000, bank.id!, nowTime(9, 30)],
    [26, 'طبيب أسنان', 'Santé', 35000, cash.id!, nowTime(16, 45)],
    [20, 'فطور صباحي', 'Alimentation', 2000, cash.id!, nowTime(8, 15)],
    [20, 'ترامواي', 'Transport', 700, cash.id!, nowTime(8, 40)],
    [20, 'قهوة', 'Alimentation', 1800, cash.id!, nowTime(10, 20)],
    [14, 'تسوق البقالة', 'Alimentation', 15000, cash.id!, nowTime(18, 0)],
    [14, 'أقساط القرض', 'Crédits', 120000, bank.id!, nowTime(9, 0)],
    [13, 'سينما مع العائلة', 'Loisirs', 12000, cash.id!, nowTime(20, 30)],
    [12, 'هدايا العيد', 'Famille', 20000, cash.id!, nowTime(12, 0)],
    [9, 'محطة الوقود', 'Transport', 30000, bank.id!, nowTime(17, 10)],
    [7, 'تسوق ملابس', 'Shopping', 28000, bank.id!, nowTime(15, 40)],
    [6, 'فاتورة الهاتف', 'Factures', 9900, bank.id!, nowTime(10, 0)],
    [5, 'عشاء في مطعم', 'Alimentation', 18000, cash.id!, nowTime(21, 0)],
    [3, 'أدوية الصيدلية', 'Santé', 8500, cash.id!, nowTime(11, 30)],
    [2, 'حلويات وأطعمة', 'Alimentation', 5500, cash.id!, nowTime(17, 20)],
    [1, 'أجرة تاكسي', 'Transport', 3500, cash.id!, nowTime(9, 10)],
    [0, 'فطور صباحي', 'Alimentation', 2000, cash.id!, nowTime(8, 20)],
    [0, 'حافلة', 'Transport', 600, cash.id!, nowTime(8, 45)],
    [0, 'قرطاسية', 'Shopping', 4500, cash.id!, nowTime(13, 15)],
  ]
  for (const [d, desc, category, amount, acc, time] of expenses) {
    add('expense', amount, desc, category, acc, d, time)
  }

  await db.transaction('rw', [db.transactions, db.transfers, db.budgets, db.debts, db.recurring_rules, db.settings], async () => {
    await db.transactions.bulkAdd(tx)
    await db.transfers.bulkAdd([
      {
        source_account_id: bank.id!,
        destination_account_id: cash.id!,
        amount: 50000,
        transfer_date: daysAgo(10),
        transfer_time: nowTime(12, 0),
        description: 'سحب نقدي / Retrait',
        created_at: now,
      },
    ])
    const nowD = new Date()
    await db.budgets.bulkAdd([
      { category_id: 0, month: nowD.getMonth() + 1, year: nowD.getFullYear(), budget_amount: 400000 },
      { category_id: cat('Alimentation'), month: nowD.getMonth() + 1, year: nowD.getFullYear(), budget_amount: 150000 },
      { category_id: cat('Transport'), month: nowD.getMonth() + 1, year: nowD.getFullYear(), budget_amount: 50000 },
      { category_id: cat('Loisirs'), month: nowD.getMonth() + 1, year: nowD.getFullYear(), budget_amount: 30000 },
    ])
    const nextMonth = new Date(nowD)
    nextMonth.setMonth(nextMonth.getMonth() + 1)
    nextMonth.setDate(1)
    await db.recurring_rules.bulkAdd([
      {
        transaction_type: 'income',
        amount: 600000,
        description: 'الراتب الشهري',
        category_id: cat('Salaire mensuel'),
        account_id: bank.id!,
        frequency: 'monthly',
        start_date: daysAgo(35),
        next_execution_date: dateStr(nextMonth),
        is_active: 1,
        created_at: now,
      },
      {
        transaction_type: 'expense',
        amount: 29900,
        description: 'قسط الإنترنت',
        category_id: cat('Factures'),
        account_id: bank.id!,
        frequency: 'monthly',
        start_date: daysAgo(33),
        next_execution_date: dateStr(nextMonth),
        is_active: 1,
        created_at: now,
      },
    ])
    await db.debts.bulkAdd([
      {
        person_name: 'Karim',
        debt_type: 'i_owe',
        original_amount: 100000,
        remaining_amount: 50000,
        start_date: daysAgo(20),
        due_date: dateStr(new Date(nowD.getTime() + 12 * 86400000)),
        status: 'active',
        description: 'سلفة شخصية',
        account_id: cash.id!,
        created_at: now,
      },
      {
        person_name: 'Samir',
        debt_type: 'owed_to_me',
        original_amount: 150000,
        remaining_amount: 100000,
        start_date: daysAgo(25),
        due_date: dateStr(new Date(nowD.getTime() + 5 * 86400000)),
        status: 'active',
        description: 'قرض لصديق',
        account_id: cash.id!,
        created_at: now,
      },
    ])
    await db.settings.put({ key: 'app', value: { ...(settingsRow?.value as object ?? {}), demo_seeded: true } })
  })
}
