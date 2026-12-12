import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '@/payload.config'
import { getFacets, parseFilters, queryCars } from '@/lib/catalog'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const tag = Math.random().toString(36).slice(2, 8)
let payload: Payload
let mediaId: number
let audiId: number
let bmwId: number
let a6Id: number
let a4Id: number
let x5Id: number
const cars: Record<string, number> = {}
const made = { cars: [] as number[] }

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
      ownerPhone: '+380501112233',
      ...over,
    } as never,
  })
  cars[key] = car.id
  made.cars.push(car.id)
}

// Усі запити — як від відвідувача: лише наші тестові марки, щоб інші дані в базі не заважали.
const find = (params: Record<string, string | string[]>, limit?: number) =>
  queryCars(payload, parseFilters({ brand: undefined, ...params }), null, limit)
const ids = (r: { docs: { id: number }[] }) => r.docs.map((d) => d.id)
const mine = (r: { docs: { id: number }[] }) => ids(r).filter((id) => made.cars.includes(id))

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const png = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#555' } }).png().toBuffer()
  mediaId = (
    await payload.create({
      collection: 'media',
      data: { alt: 'тест' },
      file: { data: png, mimetype: 'image/png', name: `c-${tag}.png`, size: png.length },
    })
  ).id
  audiId = (await payload.create({ collection: 'brands', data: { name: `Audi${tag}` } })).id
  bmwId = (await payload.create({ collection: 'brands', data: { name: `Bmw${tag}` } })).id
  a6Id = (await payload.create({ collection: 'models', data: { name: 'A6', brand: audiId } })).id
  a4Id = (await payload.create({ collection: 'models', data: { name: 'A4', brand: audiId } })).id
  x5Id = (await payload.create({ collection: 'models', data: { name: 'X5', brand: bmwId } })).id

  await create('cheap', { priceUsd: 8000, year: 2012, mileageKm: 220000, model: a4Id, bodyType: 'wagon' })
  await create('mid', { priceUsd: 12000, year: 2016, mileageKm: 120000 })
  await create('bmw', { brand: bmwId, model: x5Id, priceUsd: 25000, year: 2019, mileageKm: 60000, bodyType: 'suv', fuelType: 'petrol', engineVolumeL: 3.0 })
  await create('draft', { status: 'draft', priceUsd: 5000 })
  await create('inactive', { status: 'inactive', priceUsd: 6000 })
})

afterAll(async () => {
  for (const id of made.cars) await payload.delete({ collection: 'cars', id }).catch(() => {})
  for (const id of [a6Id, a4Id, x5Id]) await payload.delete({ collection: 'models', id }).catch(() => {})
  for (const id of [audiId, bmwId]) await payload.delete({ collection: 'brands', id }).catch(() => {})
  await payload.delete({ collection: 'media', id: mediaId }).catch(() => {})
})

describe('каталог: queryCars', () => {
  it('віддає лише активні авто', async () => {
    const r = await find({}, 100)
    expect(mine(r).sort()).toEqual([cars.cheap, cars.mid, cars.bmw].sort())
  })

  it('не віддає приватні поля', async () => {
    const r = await find({}, 100)
    for (const doc of r.docs) expect(doc).not.toHaveProperty('ownerPhone')
  })

  it('фільтр за маркою і моделлю (за slug)', async () => {
    const audi = await find({ brand: `audi${tag}`.toLowerCase() }, 100)
    expect(mine(audi).sort()).toEqual([cars.cheap, cars.mid].sort())
    const a4 = await find({ brand: `audi${tag}`.toLowerCase(), model: `audi${tag}-a4`.toLowerCase() }, 100)
    expect(mine(a4)).toEqual([cars.cheap])
  })

  it('фільтри ціни, року, пробігу, кузова, пального', async () => {
    expect(mine(await find({ price_from: '9000', price_to: '20000' }, 100))).toEqual([cars.mid])
    expect(mine(await find({ year_from: '2016' }, 100)).sort()).toEqual([cars.mid, cars.bmw].sort())
    expect(mine(await find({ mileage_to: '100' }, 100))).toEqual([cars.bmw])
    expect(mine(await find({ body: ['wagon', 'suv'] }, 100)).sort()).toEqual([cars.cheap, cars.bmw].sort())
    expect(mine(await find({ fuel: 'petrol' }, 100))).toEqual([cars.bmw])
  })

  it('сортування за ціною', async () => {
    const asc = mine(await find({ sort: 'price_asc', brand: `audi${tag}`.toLowerCase() }, 100))
    expect(asc).toEqual([cars.cheap, cars.mid])
    const desc = mine(await find({ sort: 'price_desc', brand: `audi${tag}`.toLowerCase() }, 100))
    expect(desc).toEqual([cars.mid, cars.cheap])
  })

  it('пагінація', async () => {
    const f = { brand: `audi${tag}`.toLowerCase(), sort: 'price_asc' }
    const p1 = await queryCars(payload, parseFilters({ ...f, page: '1' }), null, 1)
    const p2 = await queryCars(payload, parseFilters({ ...f, page: '2' }), null, 1)
    expect(p1.totalDocs).toBe(2)
    expect(p1.totalPages).toBe(2)
    expect(ids(p1)).toEqual([cars.cheap])
    expect(ids(p2)).toEqual([cars.mid])
  })

  it('ціна у гривнях рахується за курсом', async () => {
    const rates = { usd: 40, eur: 50 }
    // 500 000 ₴ = 12 500 $: підходять 8 000 $ і 12 000 $, але не 25 000 $
    const r = await queryCars(payload, parseFilters({ price_to: '500000', cur: 'UAH', brand: `audi${tag}`.toLowerCase() }), rates, 100)
    expect(mine(r).sort()).toEqual([cars.cheap, cars.mid].sort())
    const none = await queryCars(payload, parseFilters({ price_to: '300000', cur: 'UAH', brand: `bmw${tag}`.toLowerCase() }), rates, 100)
    expect(mine(none)).toEqual([])
  })
})

describe('каталог: getFacets', () => {
  it('рахує лише активні авто; моделі — лише вибраної марки', async () => {
    const audiSlug = `audi${tag}`.toLowerCase()
    const facets = await getFacets(payload, audiSlug)
    const audi = facets.brands.find((b) => b.slug === audiSlug)
    expect(audi?.count).toBe(2) // чернетка й неактивне не рахуються
    expect(facets.brands.find((b) => b.slug === `bmw${tag}`.toLowerCase())?.count).toBe(1)
    expect(facets.models.map((m) => m.slug).sort()).toEqual([`${audiSlug}-a4`, `${audiSlug}-a6`])
  })

  it('без вибраної марки моделей немає', async () => {
    expect((await getFacets(payload)).models).toEqual([])
  })
})
