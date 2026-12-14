import type { Account, Budget, Transaction, Transfer } from '@/db/types'

export interface AccountComputed {
  account: Account
  totalIncome: number
  totalExpense: number
  transfersIn: number
  transfersOut: number
  currentBalance: number
}

export function computeAccounts(
  accounts: Account[],
  transactions: Transaction[],
  transfers: Transfer[],
): AccountComputed[] {
  const map = new Map<number, AccountComputed>()
  for (const account of accounts) {
    map.set(account.id!, {
      account,
      totalIncome: 0,
      totalExpense: 0,
      transfersIn: 0,
      transfersOut: 0,
      currentBalance: account.initial_balance,
    })
  }
  for (const t of transactions) {
    const row = map.get(t.account_id)
    if (!row) continue
    if (t.type === 'income') {
      row.totalIncome += t.amount
      row.currentBalance += t.amount
    } else {
      row.totalExpense += t.amount
      row.currentBalance -= t.amount
    }
  }
  for (const tr of transfers) {
    const src = map.get(tr.source_account_id)
    const dst = map.get(tr.destination_account_id)
    if (src) {
      src.transfersOut += tr.amount
      src.currentBalance -= tr.amount
    }
    if (dst) {
      dst.transfersIn += tr.amount
      dst.currentBalance += tr.amount
    }
  }
  return [...map.values()]
}

export function totalBalance(computed: AccountComputed[]): number {
  return computed.reduce((sum, a) => sum + a.currentBalance, 0)
}

export interface DaySummary {
  date: string
  opening: number
  income: number
  expense: number
  net: number
  closing: number
  transactions: number
}

export function daySummaryFor(
  date: string,
  transactions: Transaction[],
  accounts: Account[],
): DaySummary {
  let opening = accounts.reduce((s, a) => s + a.initial_balance, 0)
  let income = 0
  let expense = 0
  let count = 0
  for (const t of transactions) {
    if (t.transaction_date < date) {
      opening += t.type === 'income' ? t.amount : -t.amount
    } else if (t.transaction_date === date) {
      count++
      if (t.type === 'income') income += t.amount
      else expense += t.amount
    }
  }
  const net = income - expense
  return { date, opening, income, expense, net, closing: opening + net, transactions: count }
}

export interface MonthSummary {
  income: number
  expense: number
  savings: number
  transactions: number
}

export function monthSummaryFor(year: number, month: number, transactions: Transaction[]): MonthSummary {
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  let income = 0
  let expense = 0
  let count = 0
  for (const t of transactions) {
    if (t.transaction_date.startsWith(prefix)) {
      count++
      if (t.type === 'income') income += t.amount
      else expense += t.amount
    }
  }
  return { income, expense, savings: income - expense, transactions: count }
}

export function categoryTotals(transactions: Transaction[], type: 'income' | 'expense'): Map<number, number> {
  const map = new Map<number, number>()
  for (const t of transactions) {
    if (t.type === type) map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount)
  }
  return map
}

export function balanceEvolution(
  from: string,
  to: string,
  transactions: Transaction[],
  accounts: Account[],
): Array<{ date: string; balance: number }> {
  let balance = accounts.reduce((s, a) => s + a.initial_balance, 0)
  const byDate = new Map<string, number>()
  for (const t of transactions) {
    if (t.transaction_date < from) {
      balance += t.type === 'income' ? t.amount : -t.amount
    } else if (t.transaction_date <= to) {
      byDate.set(
        t.transaction_date,
        (byDate.get(t.transaction_date) ?? 0) + (t.type === 'income' ? t.amount : -t.amount),
      )
    }
  }
  const points: Array<{ date: string; balance: number }> = []
  const d = new Date(from)
  const end = new Date(to)
  let guard = 0
  while (d <= end && guard < 400) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    balance += byDate.get(key) ?? 0
    points.push({ date: key, balance })
    d.setDate(d.getDate() + 1)
    guard++
  }
  return points
}

export function dailyInOut(
  from: string,
  to: string,
  transactions: Transaction[],
): Array<{ date: string; income: number; expense: number }> {
  const byDate = new Map<string, { income: number; expense: number }>()
  for (const t of transactions) {
    if (t.transaction_date < from || t.transaction_date > to) continue
    const row = byDate.get(t.transaction_date) ?? { income: 0, expense: 0 }
    if (t.type === 'income') row.income += t.amount
    else row.expense += t.amount
    byDate.set(t.transaction_date, row)
  }
  const out: Array<{ date: string; income: number; expense: number }> = []
  const d = new Date(from)
  const end = new Date(to)
  let guard = 0
  while (d <= end && guard < 400) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ date: key, ...(byDate.get(key) ?? { income: 0, expense: 0 }) })
    d.setDate(d.getDate() + 1)
    guard++
  }
  return out
}

export interface BudgetUsage {
  budget: Budget
  spent: number
  remaining: number
  percent: number
}

export function budgetUsage(
  budgets: Budget[],
  transactions: Transaction[],
  year: number,
  month: number,
): BudgetUsage[] {
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  const spentByCat = new Map<number, number>()
  let totalSpent = 0
  for (const t of transactions) {
    if (t.type !== 'expense' || !t.transaction_date.startsWith(prefix)) continue
    spentByCat.set(t.category_id, (spentByCat.get(t.category_id) ?? 0) + t.amount)
    totalSpent += t.amount
  }
  return budgets
    .filter((b) => b.year === year && b.month === month)
    .map((b) => {
      const spent = b.category_id === 0 ? totalSpent : (spentByCat.get(b.category_id) ?? 0)
      return {
        budget: b,
        spent,
        remaining: b.budget_amount - spent,
        percent: b.budget_amount > 0 ? Math.round((spent / b.budget_amount) * 100) : 0,
      }
    })
    .sort((a, b) => a.budget.category_id - b.budget.category_id)
}

export interface SearchQuery {
  text?: string
  type?: 'income' | 'expense' | ''
  category_id?: number | null
  account_id?: number | null
  from?: string
  to?: string
  minAmount?: number | null
  maxAmount?: number | null
}

export function searchTransactions(transactions: Transaction[], query: SearchQuery): Transaction[] {
  const text = query.text?.trim().toLowerCase() ?? ''
  return transactions.filter((t) => {
    if (query.type && t.type !== query.type) return false
    if (query.category_id && t.category_id !== query.category_id) return false
    if (query.account_id && t.account_id !== query.account_id) return false
    if (query.from && t.transaction_date < query.from) return false
    if (query.to && t.transaction_date > query.to) return false
    if (query.minAmount != null && t.amount < query.minAmount) return false
    if (query.maxAmount != null && t.amount > query.maxAmount) return false
    if (text) {
      const amountMatch = String(t.amount / 100).includes(text)
      const descMatch = t.description.toLowerCase().includes(text)
      const notesMatch = (t.notes ?? '').toLowerCase().includes(text)
      if (!amountMatch && !descMatch && !notesMatch) return false
    }
    return true
  })
}
