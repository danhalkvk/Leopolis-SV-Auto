import type { Payload } from 'payload'

import type { Car } from '@/payload-types'

const idOf = (v: Car['brand']) => (typeof v === 'object' ? v.id : v)

/**
 * «Схожі авто» (ТЗ §7): та сама марка або ціна в межах ±20%. Власне авто не показуємо.
 * Спершу ті, що ближчі за ціною. Запит з перевіркою прав, тож неактивні авто не потраплять.
 */
export async function findSimilarCars(payload: Payload, car: Car, limit = 4): Promise<Car[]> {
  const min = Math.floor(car.priceUsd * 0.8)
  const max = Math.ceil(car.priceUsd * 1.2)
  const { docs } = await payload.find({
    collection: 'cars',
    where: {
      and: [
        { id: { not_equals: car.id } },
        { or: [{ brand: { equals: idOf(car.brand) } }, { and: [{ priceUsd: { greater_than_equal: min } }, { priceUsd: { less_than_equal: max } }] }] },
      ],
    },
    limit: 24,
    depth: 2,
    overrideAccess: false,
  })
  return docs
    .sort((a, b) => Math.abs(a.priceUsd - car.priceUsd) - Math.abs(b.priceUsd - car.priceUsd))
    .slice(0, limit)
}

/**
 * Куди вести відвідувача зі сторінки авто, якого вже немає на сайті (ТЗ §7):
 * - неактивне авто → каталог його марки;
 * - видалене авто → за префіксом slug (`land-rover-range-rover-2015-9`) шукаємо марку;
 * - чернетки й невідомі адреси → null (звичайна 404, щоб не розкривати чернетки).
 * Читаємо з overrideAccess: true, але назовні віддаємо лише slug марки.
 */
export async function resolveGoneCarRedirect(payload: Payload, slug: string): Promise<string | null> {
  const found = await payload.find({
    collection: 'cars',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
    select: { status: true, brand: true },
    overrideAccess: true,
  })
  const car = found.docs[0]
  if (car) {
    if (car.status !== 'inactive') return null
    const brand = typeof car.brand === 'object' ? car.brand : null
    return brand?.slug ? `/avto?brand=${encodeURIComponent(brand.slug)}` : '/avto'
  }

  // Авто видалене: тільки адреси виду «…-рік-id», інакше це просто помилковий URL (404).
  if (!/-\d{4}-\d+$/.test(slug)) return null
  // За префіксом slug знаходимо марку (довша збігається першою).
  const brands = await payload.find({ collection: 'brands', limit: 200, depth: 0, pagination: false, overrideAccess: true })
  const match = brands.docs
    .filter((b) => b.slug && slug.startsWith(`${b.slug}-`))
    .sort((a, b) => b.slug!.length - a.slug!.length)[0]
  return match ? `/avto?brand=${encodeURIComponent(match.slug!)}` : null
}
