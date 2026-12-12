import type { Payload, Where } from 'payload'

import { convertToUsd, parseCurrency, type Currency, type Rates } from './currency'
import { BODY_OPTIONS, DRIVE_OPTIONS, FUEL_OPTIONS, GEARBOX_OPTIONS } from './labels'

export const PAGE_SIZE = 12

export const SORTS = {
  new: { label: 'Спершу нові', sort: '-publishedAt' },
  price_asc: { label: 'Ціна: від низької', sort: 'priceUsd' },
  price_desc: { label: 'Ціна: від високої', sort: '-priceUsd' },
  year_desc: { label: 'Рік: від нових', sort: '-year' },
} as const
export type SortKey = keyof typeof SORTS

export type Filters = {
  brand?: string // slug марки
  model?: string // slug моделі
  priceFrom?: number // у вибраній валюті
  priceTo?: number
  yearFrom?: number
  yearTo?: number
  mileageToThousand?: number // «до N тис. км»
  body: string[]
  fuel: string[]
  gearbox: string[]
  drive: string[]
  sort: SortKey
  page: number
  currency: Currency
}

type Params = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : [])
const num = (v: string | string[] | undefined) => {
  const s = first(v)
  if (s == null || s.trim() === '') return undefined
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}
const onlyAllowed = (values: string[], options: readonly { value: string }[]) =>
  values.filter((v) => options.some((o) => o.value === v))

/** Розбирає параметри адреси в чисті, безпечні значення (усе невідоме ігнорується). */
export function parseFilters(params: Params): Filters {
  const sort = first(params.sort)
  const page = Math.floor(num(params.page) ?? 1)
  return {
    brand: first(params.brand) || undefined,
    model: first(params.model) || undefined,
    priceFrom: num(params.price_from),
    priceTo: num(params.price_to),
    yearFrom: num(params.year_from),
    yearTo: num(params.year_to),
    mileageToThousand: num(params.mileage_to),
    body: onlyAllowed(list(params.body), BODY_OPTIONS),
    fuel: onlyAllowed(list(params.fuel), FUEL_OPTIONS),
    gearbox: onlyAllowed(list(params.gearbox), GEARBOX_OPTIONS),
    drive: onlyAllowed(list(params.drive), DRIVE_OPTIONS),
    sort: sort && sort in SORTS ? (sort as SortKey) : 'new',
    page: page < 1 ? 1 : page,
    currency: parseCurrency(first(params.cur)),
  }
}

/** Перетворює фільтри на умову запиту Payload. Ціна у вибраній валюті переводиться в USD. */
export function buildWhere(f: Filters, rates: Rates | null): Where {
  const and: Where[] = []
  if (f.brand) and.push({ 'brand.slug': { equals: f.brand } })
  if (f.model) and.push({ 'model.slug': { equals: f.model } })
  if (f.priceFrom != null) and.push({ priceUsd: { greater_than_equal: Math.floor(convertToUsd(f.priceFrom, f.currency, rates)) } })
  if (f.priceTo != null) and.push({ priceUsd: { less_than_equal: Math.ceil(convertToUsd(f.priceTo, f.currency, rates)) } })
  if (f.yearFrom != null) and.push({ year: { greater_than_equal: f.yearFrom } })
  if (f.yearTo != null) and.push({ year: { less_than_equal: f.yearTo } })
  if (f.mileageToThousand != null) and.push({ mileageKm: { less_than_equal: f.mileageToThousand * 1000 } })
  if (f.body.length) and.push({ bodyType: { in: f.body } })
  if (f.fuel.length) and.push({ fuelType: { in: f.fuel } })
  if (f.gearbox.length) and.push({ gearbox: { in: f.gearbox } })
  if (f.drive.length) and.push({ drive: { in: f.drive } })
  return { and }
}

/**
 * Шукає авто для каталогу. Завжди з перевіркою прав доступу (overrideAccess: false) без користувача,
 * тож віддаються лише активні авто й без приватних полів, навіть якщо десь помилимось в умовах.
 */
export async function queryCars(payload: Payload, f: Filters, rates: Rates | null, limit = PAGE_SIZE) {
  return payload.find({
    collection: 'cars',
    where: buildWhere(f, rates),
    sort: SORTS[f.sort].sort,
    limit,
    page: f.page,
    depth: 2,
    overrideAccess: false,
  })
}

export type Facets = {
  brands: { slug: string; name: string; count: number }[]
  models: { slug: string; name: string; count: number }[]
}

/**
 * Марки (з кількістю активних авто) і моделі вибраної марки для фільтрів.
 * Порожні марки й моделі не показуються (ТЗ §8). Для ~40 авто достатньо одного запиту й підрахунку в коді.
 */
export async function getFacets(payload: Payload, selectedBrand?: string): Promise<Facets> {
  const { docs } = await payload.find({
    collection: 'cars',
    depth: 1,
    pagination: false,
    select: { brand: true, model: true },
    overrideAccess: false,
  })
  const brands = new Map<string, { slug: string; name: string; count: number }>()
  const models = new Map<string, { slug: string; name: string; count: number }>()
  for (const car of docs) {
    const brand = typeof car.brand === 'object' ? car.brand : null
    const model = typeof car.model === 'object' ? car.model : null
    if (!brand?.slug) continue
    const b = brands.get(brand.slug) ?? { slug: brand.slug, name: brand.name, count: 0 }
    b.count++
    brands.set(brand.slug, b)
    if (model?.slug && brand.slug === selectedBrand) {
      const m = models.get(model.slug) ?? { slug: model.slug, name: model.name, count: 0 }
      m.count++
      models.set(model.slug, m)
    }
  }
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'uk')
  return { brands: [...brands.values()].sort(byName), models: [...models.values()].sort(byName) }
}
