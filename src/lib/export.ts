import * as XLSX from 'xlsx'
import type { Account, Category, Lang, Transaction } from '@/db/types'
import { formatDate } from '@/lib/dates'

export interface ReportExportData {
  periodLabel: string
  rows: Array<{
    date: string
    description: string
    type: 'income' | 'expense'
    category: string
    account: string
    amount: number
    notes?: string
  }>
  totals: { income: number; expense: number; net: number }
}

export function exportReportXlsx(data: ReportExportData, lang: Lang): void {
  const wb = XLSX.utils.book_new()
  const money = (c: number) => c / 100
  const summary = [
    [lang === 'ar' ? 'التقرير المالي' : 'Rapport financier', data.periodLabel],
    [lang === 'ar' ? 'إجمالي الدخل' : 'Total revenus', money(data.totals.income)],
    [lang === 'ar' ? 'إجمالي المصاريف' : 'Total dépenses', money(data.totals.expense)],
    [lang === 'ar' ? 'صافي التوفير' : 'Épargne nette', money(data.totals.net)],
  ]
  const wsSummary = XLSX.utils.aoa_to_sheet(summary)
  XLSX.utils.book_append_sheet(wb, wsSummary, lang === 'ar' ? 'الملخص' : 'Résumé')

  const header = lang === 'ar'
    ? ['التاريخ', 'الوصف', 'النوع', 'الفئة', 'الحساب', 'المبلغ (د.م)', 'ملاحظات']
    : ['Date', 'Description', 'Type', 'Catégorie', 'Compte', 'Montant (MAD)', 'Notes']
  const body = data.rows.map((r) => [
    formatDate(r.date, lang),
    r.description,
    r.type === 'income' ? (lang === 'ar' ? 'دخل' : 'Revenu') : lang === 'ar' ? 'مصروف' : 'Dépense',
    r.category,
    r.account,
    money(r.amount),
    r.notes ?? '',
  ])
  const wsRows = XLSX.utils.aoa_to_sheet([header, ...body])
  wsRows['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 25 }]
  XLSX.utils.book_append_sheet(wb, wsRows, lang === 'ar' ? 'العمليات' : 'Opérations')
  XLSX.writeFile(wb, 'my-finance-report.xlsx')
}

export function printReport(): void {
  window.print()
}

export function exportTransactionsXlsx(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  lang: Lang,
): void {
  const catName = (id: number) => {
    const c = categories.find((x) => x.id === id)
    return c ? (lang === 'ar' ? c.name_ar : c.name_fr) : '—'
  }
  const accName = (id: number) => accounts.find((x) => x.id === id)?.name ?? '—'
  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const data: ReportExportData = {
    periodLabel: '—',
    rows: transactions.map((t) => ({
      date: t.transaction_date,
      description: t.description,
      type: t.type,
      category: catName(t.category_id),
      account: accName(t.account_id),
      amount: t.amount,
      notes: t.notes,
    })),
    totals: { income, expense, net: income - expense },
  }
  exportReportXlsx(data, lang)
}
