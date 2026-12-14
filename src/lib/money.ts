import type { Lang } from '@/db/types'

export function formatMoney(cents: number, lang: Lang, currency = 'MAD'): string {
  const value = cents / 100
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-MA' : 'fr-MA', {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatNumber(cents: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-MA' : 'fr-MA', {
    minimumFractionDigits: Number.isInteger(cents / 100) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function parseAmountToCents(input: string): number | null {
  const cleaned = input.replace(/[^\d.,-]/g, '').replace(/,/g, '.')
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null
  const parts = cleaned.split('.')
  let normalized: string
  if (parts.length > 2) {
    normalized = `${parts.slice(0, -1).join('')}.${parts[parts.length - 1]}`
  } else {
    normalized = cleaned
  }
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}
