import { describe, expect, it } from 'vitest'

import { buildWhere, parseFilters } from '@/lib/catalog'
import { withParams } from '@/lib/url'

describe('parseFilters', () => {
  it('значення за замовчуванням', () => {
    const f = parseFilters({})
    expect(f).toMatchObject({ sort: 'new', page: 1, currency: 'USD', body: [], fuel: [] })
  })

  it('читає числа, списки й валюту', () => {
    const f = parseFilters({
      brand: 'audi', price_to: '15000', year_from: '2012', mileage_to: '150',
      body: ['sedan', 'suv'], fuel: 'diesel', sort: 'price_asc', page: '3', cur: 'UAH',
    })
    expect(f).toMatchObject({
      brand: 'audi', priceTo: 15000, yearFrom: 2012, mileageToThousand: 150,
      body: ['sedan', 'suv'], fuel: ['diesel'], sort: 'price_asc', page: 3, currency: 'UAH',
    })
  })

  it('ігнорує сміття: невідомі значення, від’ємні й нечислові', () => {
    const f = parseFilters({ body: ['sedan', 'tank'], price_to: 'abc', year_from: '-5', sort: 'hack', page: '0', fuel: "' OR 1=1" })
    expect(f.body).toEqual(['sedan'])
    expect(f.priceTo).toBeUndefined()
    expect(f.yearFrom).toBeUndefined()
    expect(f.sort).toBe('new')
    expect(f.page).toBe(1)
    expect(f.fuel).toEqual([])
  })

  it('приймає кому як десятковий роздільник і округлює номер сторінки вниз', () => {
    expect(parseFilters({ price_to: '1500,5' }).priceTo).toBe(1500.5)
    expect(parseFilters({ page: '2.9' }).page).toBe(2)
  })
})

describe('buildWhere', () => {
  const rates = { usd: 40, eur: 50 }

  it('порожні фільтри — порожня умова', () => {
    expect(buildWhere(parseFilters({}), null)).toEqual({ and: [] })
  })

  it('ціна у гривнях переводиться в USD (від — вниз, до — вгору)', () => {
    const where = buildWhere(parseFilters({ price_from: '410000', price_to: '415000', cur: 'UAH' }), rates)
    expect(where.and).toContainEqual({ priceUsd: { greater_than_equal: 10250 } })
    expect(where.and).toContainEqual({ priceUsd: { less_than_equal: 10375 } })
  })

  it('без курсу ціна лишається в USD', () => {
    const where = buildWhere(parseFilters({ price_to: '15000', cur: 'UAH' }), null)
    expect(where.and).toContainEqual({ priceUsd: { less_than_equal: 15000 } })
  })

  it('пробіг «до N тис.» переводиться в км, переліки — через in', () => {
    const where = buildWhere(parseFilters({ mileage_to: '150', body: ['sedan'], brand: 'audi' }), null)
    expect(where.and).toContainEqual({ mileageKm: { less_than_equal: 150000 } })
    expect(where.and).toContainEqual({ bodyType: { in: ['sedan'] } })
    expect(where.and).toContainEqual({ 'brand.slug': { equals: 'audi' } })
  })
})

describe('withParams', () => {
  it('змінює й прибирає параметри, зберігає списки', () => {
    expect(withParams({ brand: 'audi', body: ['sedan', 'suv'], page: '3' }, { page: undefined, sort: 'price_asc' }))
      .toBe('?brand=audi&body=sedan&body=suv&sort=price_asc')
    expect(withParams({}, {})).toBe('')
  })
})
