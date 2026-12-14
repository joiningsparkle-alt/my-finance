import { db } from '@/db/db'
import type { Frequency, RecurringRule, Transaction } from '@/db/types'
import { addDays, addMonths, addYears, nowTimeStr, todayStr } from '@/lib/dates'

function advance(dateStr: string, frequency: Frequency): string {
  switch (frequency) {
    case 'daily':
      return addDays(dateStr, 1)
    case 'weekly':
      return addDays(dateStr, 7)
    case 'monthly':
      return addMonths(dateStr, 1)
    case 'yearly':
      return addYears(dateStr, 1)
  }
}

export async function runDueRecurringRules(): Promise<number> {
  const today = todayStr()
  const rules = await db.recurring_rules.where('is_active').equals(1).toArray()
  const accounts = await db.accounts.toArray()
  const accountIds = new Set(accounts.map((a) => a.id))
  let created = 0
  for (const rule of rules) {
    if (!accountIds.has(rule.account_id)) continue
    let next = rule.next_execution_date
    let guard = 0
    const newTx: Transaction[] = []
    while (next <= today && guard < 366) {
      if (!rule.end_date || next <= rule.end_date) {
        const exists = await db.transactions
          .where('recurring_rule_id')
          .equals(rule.id!)
          .filter((t) => t.transaction_date === next)
          .first()
        if (!exists) {
          newTx.push({
            type: rule.transaction_type,
            amount: rule.amount,
            description: rule.description,
            category_id: rule.category_id,
            account_id: rule.account_id,
            transaction_date: next,
            transaction_time: nowTimeStr(),
            recurring_rule_id: rule.id,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
        }
      }
      next = advance(next, rule.frequency)
      guard++
    }
    const updated: Partial<RecurringRule> = { next_execution_date: next }
    if (rule.end_date && next > rule.end_date) updated.is_active = 0
    await db.recurring_rules.update(rule.id!, updated)
    if (newTx.length > 0) {
      await db.transactions.bulkAdd(newTx)
      created += newTx.length
    }
  }
  return created
}
