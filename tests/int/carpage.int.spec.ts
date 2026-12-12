import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '@/payload.config'
import { findSimilarCars, resolveGoneCarRedirect } from '@/lib/similar'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const tag = Math.random().toString(36).slice(2, 8)
const brandSlug = `audi${tag}`.toLowerCase()
let payload: Payload
let mediaId: number
let audiId: number
let bmwId: number
let a6Id: number
let x5Id: number
const cars: Record<string, number> = {}
const made: number[] = []

const create = async (key: string, over: Record<string, unknown>) => {
  const car = await payload.create({
    collection: 'cars',
    data: {
      status: 'active',
      brand: audiId,
      model: a6Id,
      year: 2015,
      priceUsd: 10000,
      mileageKm: 150000,
      fuelType: 'diesel',
      engineVolumeL: 2.0,
      gearbox: 'automatic',
      drive: 'awd',
      bodyType: 'sedan',
      photos: [{ image: mediaId }],
      ...over,
    } as never,
  })
  cars[key] = car.id
  made.push(car.id)
  return car
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const png = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#555' } }).png().toBuffer()
  mediaId = (
    await payload.create({
      collection: 'media',
      data: { alt: 'тест' },
      file: { data: png, mimetype: 'image/png', name: `p-${tag}.png`, size: png.length },
    })
  ).id
  audiId = (await payload.create({ collection: 'brands', data: { name: `Audi${tag}` } })).id
  bmwId = (await payload.create({ collection: 'brands', data: { name: `Bmw${tag}` } })).id
  a6Id = (await payload.create({ collection: 'models', data: { name: 'A6', brand: audiId } })).id
  x5Id = (await payload.create({ collection: 'models', data: { name: 'X5', brand: bmwId } })).id

  await create('base', {})
  await create('sameBrandFar', { priceUsd: 30000 })
  await create('otherNear', { brand: bmwId, model: x5Id, priceUsd: 11000 })
  await create('otherFar', { brand: bmwId, model: x5Id, priceUsd: 20000 })
  await create('draftNear', { brand: bmwId, model: x5Id, priceUsd: 10500, status: 'draft' })
  await create('inactiveNear', { brand: bmwId, model: x5Id, priceUsd: 10200, status: 'inactive' })
})

afterAll(async () => {
  for (const id of made) await payload.delete({ collection: 'cars', id }).catch(() => {})
  await payload.delete({ collection: 'models', id: a6Id }).catch(() => {})
  await payload.delete({ collection: 'models', id: x5Id }).catch(() => {})
  for (const id of [audiId, bmwId]) await payload.delete({ collection: 'brands', id }).catch(() => {})
  await payload.delete({ collection: 'media', id: mediaId }).catch(() => {})
})

describe('схожі авто', () => {
  it('та сама марка або ціна ±20%, без самого авто, чернеток і неактивних', async () => {
    const base = await payload.findByID({ collection: 'cars', id: cars.base, depth: 0 })
    const similar = (await findSimilarCars(payload, base, 100)).map((c) => c.id).filter((id) => made.includes(id))
    expect(similar).toContain(cars.sameBrandFar)
    expect(similar).toContain(cars.otherNear)
    expect(similar).not.toContain(cars.otherFar)
    expect(similar).not.toContain(cars.base)
    expect(similar).not.toContain(cars.draftNear)
    expect(similar).not.toContain(cars.inactiveNear)
  })

  it('ближчі за ціною — першими, і не більше ліміту', async () => {
    const base = await payload.findByID({ collection: 'cars', id: cars.base, depth: 0 })
    const all = (await findSimilarCars(payload, base, 100)).filter((c) => made.includes(c.id))
    expect(all.map((c) => c.id)).toEqual([cars.otherNear, cars.sameBrandFar])
    expect(await findSimilarCars(payload, base, 1)).toHaveLength(1)
  })

  it('не віддає приватні поля', async () => {
    const base = await payload.findByID({ collection: 'cars', id: cars.base, depth: 0 })
    for (const c of await findSimilarCars(payload, base, 100)) expect(c).not.toHaveProperty('ownerPhone')
  })
})

describe('редірект зниклих авто', () => {
  const slugOf = async (key: string) => (await payload.findByID({ collection: 'cars', id: cars[key], depth: 0 })).slug as string

  it('неактивне авто веде на каталог його марки', async () => {
    expect(await resolveGoneCarRedirect(payload, await slugOf('inactiveNear'))).toBe(`/avto?brand=bmw${tag}`.toLowerCase())
  })

  it('активне авто й чернетка не редіректяться (чернетки не розкриваємо)', async () => {
    expect(await resolveGoneCarRedirect(payload, await slugOf('base'))).toBeNull()
    expect(await resolveGoneCarRedirect(payload, await slugOf('draftNear'))).toBeNull()
  })

  it('видалене авто веде на каталог марки за префіксом slug', async () => {
    expect(await resolveGoneCarRedirect(payload, `${brandSlug}-a6-2015-99999999`)).toBe(`/avto?brand=${brandSlug}`)
  })

  it('випадкова адреса або невідома марка — 404', async () => {
    expect(await resolveGoneCarRedirect(payload, `${brandSlug}-щось-не-те`)).toBeNull()
    expect(await resolveGoneCarRedirect(payload, `${brandSlug}-whatever`)).toBeNull()
    expect(await resolveGoneCarRedirect(payload, 'nonexistent-brand-a6-2015-1')).toBeNull()
  })
})
