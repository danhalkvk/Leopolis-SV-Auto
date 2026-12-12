export type Currency = 'USD' | 'EUR' | 'UAH'
export const CURRENCIES: Currency[] = ['USD', 'EUR', 'UAH']

/** Скільки гривень коштує 1 USD та 1 EUR (офіційний курс НБУ). */
export type Rates = { usd: number; eur: number; date?: string }

const NBU_URL = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json'

export function parseCurrency(value: unknown): Currency {
  return value === 'EUR' || value === 'UAH' ? value : 'USD'
}

/**
 * Курс НБУ. Кешується на добу (Next.js revalidate). Якщо НБУ недоступний або відповідь
 * має неочікуваний вигляд — повертає null, і сайт показує лише ціни в USD (без вигаданих цифр).
 */
export async function fetchNbuRates(fetcher: typeof fetch = fetch): Promise<Rates | null> {
  try {
    const res = await fetcher(NBU_URL, { next: { revalidate: 60 * 60 * 24 } } as RequestInit)
    if (!res.ok) return null
    const list = (await res.json()) as { cc?: string; rate?: number; exchangedate?: string }[]
    const usd = list.find((r) => r.cc === 'USD')
    const eur = list.find((r) => r.cc === 'EUR')
    if (!usd?.rate || !eur?.rate || usd.rate <= 0 || eur.rate <= 0) return null
    return { usd: usd.rate, eur: eur.rate, date: usd.exchangedate }
  } catch {
    return null
  }
}

/** Переводить суму з USD у вибрану валюту. Округлення за ТЗ: UAH до сотень, EUR до десятків. */
export function convertFromUsd(usd: number, to: Currency, rates: Rates | null): number {
  if (to === 'USD' || !rates) return usd
  if (to === 'UAH') return Math.round((usd * rates.usd) / 100) * 100
  return Math.round((usd * rates.usd) / rates.eur / 10) * 10
}

/** Переводить суму з вибраної валюти в USD (для фільтра за ціною). */
export function convertToUsd(amount: number, from: Currency, rates: Rates | null): number {
  if (from === 'USD' || !rates) return amount
  if (from === 'UAH') return amount / rates.usd
  return (amount * rates.eur) / rates.usd
}

const SYMBOL: Record<Currency, string> = { USD: '$', EUR: '€', UAH: '₴' }

export function formatMoney(amount: number, currency: Currency): string {
  const num = new Intl.NumberFormat('uk-UA').format(amount).replace(/ /g, ' ')
  return currency === 'UAH' ? `${num} ₴` : `${SYMBOL[currency]}${num}`
}
