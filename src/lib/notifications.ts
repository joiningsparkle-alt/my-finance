import type { Budget, Debt, NotificationPrefs, RecurringRule, Transaction } from '@/db/types'
import { budgetUsage } from '@/lib/calc'
import { daysBetween, todayStr } from '@/lib/dates'

export interface AppAlert {
  id: string
  severity: 'warning' | 'danger' | 'info'
  message_key: string
  params?: Record<string, string | number>
}

export function computeAlerts(
  transactions: Transaction[],
  budgets: Budget[],
  debts: Debt[],
  rules: RecurringRule[],
  prefs: NotificationPrefs,
): AppAlert[] {
  const alerts: AppAlert[] = []
  const now = new Date()
  const usages = budgetUsage(budgets, transactions, now.getFullYear(), now.getMonth() + 1)
  for (const u of usages) {
    if (u.budget.category_id === 0) continue
    if (prefs.budget_exceeded && u.percent >= 100) {
      alerts.push({ id: `budget-ex-${u.budget.id}`, severity: 'danger', message_key: 'notif.budgetExceeded', params: { percent: u.percent } })
    } else if (prefs.budget_threshold && u.percent >= 80) {
      alerts.push({ id: `budget-th-${u.budget.id}`, severity: 'warning', message_key: 'notif.budgetThreshold', params: { percent: u.percent } })
    }
  }
  const today = todayStr()
  for (const rule of rules) {
    if (!rule.is_active || !prefs.upcoming_recurring) continue
    const diff = daysBetween(today, rule.next_execution_date)
    if (diff >= 0 && diff <= 3) {
      alerts.push({ id: `rec-${rule.id}`, severity: 'info', message_key: 'notif.upcomingRecurring', params: { days: diff } })
    }
  }
  for (const debt of debts) {
    if (debt.status !== 'active' || !debt.due_date || !prefs.upcoming_debt) continue
    const diff = daysBetween(today, debt.due_date)
    if (diff >= 0 && diff <= 7) {
      alerts.push({ id: `debt-${debt.id}`, severity: 'warning', message_key: 'notif.upcomingDebt', params: { person: debt.person_name, days: diff } })
    }
  }
  if (prefs.unusual_spending) {
    const last30 = transactions.filter((t) => {
      if (t.type !== 'expense') return false
      const diff = daysBetween(t.transaction_date, today)
      return diff >= 1 && diff <= 30
    })
    const avg30 = last30.reduce((s, t) => s + t.amount, 0) / 30
    const todaySpend = transactions
      .filter((t) => t.type === 'expense' && t.transaction_date === today)
      .reduce((s, t) => s + t.amount, 0)
    if (last30.length >= 10 && avg30 > 0 && todaySpend > avg30 * 2.5) {
      alerts.push({ id: 'unusual', severity: 'warning', message_key: 'notif.unusualSpending' })
    }
  }
  return alerts
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  const result = await Notification.requestPermission()
  return result === 'granted'
}

export function showSystemNotification(title: string, body: string): void {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body })
  }
}
