import { describe, expect, it } from 'vitest'

import { convertFromUsd, convertToUsd, fetchNbuRates, formatMoney, parseCurrency } from '@/lib/currency'
import { carTitle, formatEngine, formatMileage } from '@/lib/format'

describe('formatMileage', () => {
  it('округлює до тисяч', () => {
    expect(formatMileage(180000)).toBe('180 тис. км')
    expect(formatMileage(149600)).toBe('150 тис. км')
    expect(formatMileage(1000)).toBe('1 тис. км')
  })
  it('менше 1000 км показує у кілометрах', () => {
    expect(formatMileage(850)).toBe('850 км')
    expect(formatMileage(0)).toBe('0 км')
  })
})

describe('formatEngine', () => {
  it('пальне + об’єм з одним знаком', () => {
    expect(formatEngine('petrol', 2)).toBe('Бензин 2.0')
    expect(formatEngine('hybrid', 2.5)).toBe('Гібрид 2.5')
    expect(formatEngine('lpg-petrol', 1.6)).toBe('Газ/бензин 1.6')
  })
  it('для електро — ємність батареї', () => {
    expect(formatEngine('electric', null, 75)).toBe('Електро 75 кВт·год')
  })
})

describe('carTitle', () => {
  it('марка модель рік', () => expect(carTitle('Audi', 'A6', 2015)).toBe('Audi A6 2015'))
})

describe('валюти', () => {
  const rates = { usd: 41.5, eur: 48.2 }

  it('UAH округлюється до сотень, EUR до десятків, USD без змін', () => {
    expect(convertFromUsd(19640, 'UAH', rates)).toBe(815100) // 815 060 → 815 100
    expect(convertFromUsd(10000, 'EUR', rates)).toBe(8610) // 8 609.96 → 8 610
    expect(convertFromUsd(10000, 'USD', rates)).toBe(10000)
  })

  it('без курсу лишається USD (нічого не вигадуємо)', () => {
    expect(convertFromUsd(10000, 'UAH', null)).toBe(10000)
    expect(convertToUsd(415000, 'UAH', null)).toBe(415000)
  })

  it('зворотний переказ для фільтра за ціною', () => {
    expect(convertToUsd(415000, 'UAH', rates)).toBeCloseTo(10000, 5)
    expect(convertToUsd(8610, 'EUR', rates)).toBeCloseTo(10000, -1)
  })

  it('parseCurrency: невідоме → USD', () => {
    expect(parseCurrency('UAH')).toBe('UAH')
    expect(parseCurrency('eur')).toBe('USD')
    expect(parseCurrency(undefined)).toBe('USD')
  })

  it('formatMoney', () => {
    expect(formatMoney(12500, 'USD')).toBe('$12 500')
    expect(formatMoney(815100, 'UAH')).toBe('815 100 ₴')
    expect(formatMoney(8610, 'EUR')).toBe('€8 610')
  })
})

describe('fetchNbuRates', () => {
  const json = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch

  it('читає курс USD і EUR з відповіді НБУ', async () => {
    const rates = await fetchNbuRates(
      json([
        { cc: 'EUR', rate: 48.2, exchangedate: '12.12.2026' },
        { cc: 'USD', rate: 41.5, exchangedate: '12.12.2026' },
      ]),
    )
    expect(rates).toEqual({ usd: 41.5, eur: 48.2, date: '12.12.2026' })
  })

  it('при помилці мережі, поганій відповіді чи нульовому курсі повертає null', async () => {
    expect(await fetchNbuRates((async () => { throw new Error('offline') }) as unknown as typeof fetch)).toBeNull()
    expect(await fetchNbuRates(json([], false))).toBeNull()
    expect(await fetchNbuRates(json([{ cc: 'USD', rate: 41.5 }]))).toBeNull()
    expect(await fetchNbuRates(json([{ cc: 'USD', rate: 0 }, { cc: 'EUR', rate: 48 }]))).toBeNull()
  })
})
