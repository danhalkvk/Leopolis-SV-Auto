import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Інтеграційні тести: працюють з Payload Local API на справжній базі Postgres (DATABASE_URL).
// Усе, що створюють тести, видаляється в afterAll, тож базу можна використовувати повторно.

// Мінімальний валідний PNG 1x1 — потрібен лише щоб створити запис у media.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

const tag = Math.random().toString(36).slice(2, 8)

let payload: Payload
let brandId: number
let otherBrandId: number
let modelId: number
let otherModelId: number
let mediaId: number
let adminUser: Awaited<ReturnType<Payload['create']>> & { collection: 'users' }

const created = { cars: [] as number[] }

const baseCar = () => ({
  status: 'draft' as const,
  brand: brandId,
  model: modelId,
  year: 2015,
  priceUsd: 12500,
  mileageKm: 180000,
  fuelType: 'diesel' as const,
  engineVolumeL: 2.0,
  gearbox: 'automatic' as const,
  drive: 'awd' as const,
  bodyType: 'sedan' as const,
})

const createCar = async (overrides: Record<string, unknown> = {}) => {
  const car = await payload.create({
    collection: 'cars',
    data: { ...baseCar(), ...overrides } as never,
  })
  created.cars.push(car.id)
  return car
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })

  const brand = await payload.create({ collection: 'brands', data: { name: `Audi ${tag}` } })
  const other = await payload.create({ collection: 'brands', data: { name: `BMW ${tag}` } })
  brandId = brand.id
  otherBrandId = other.id
  modelId = (await payload.create({ collection: 'models', data: { name: 'A6', brand: brandId } })).id
  otherModelId = (await payload.create({ collection: 'models', data: { name: 'X5', brand: otherBrandId } })).id

  mediaId = (
    await payload.create({
      collection: 'media',
      data: { alt: 'test' },
      file: { data: PNG, mimetype: 'image/png', name: `t-${tag}.png`, size: PNG.length },
    })
  ).id

  adminUser = (await payload.create({
    collection: 'users',
    data: { email: `admin-${tag}@example.com`, password: 'test-password-123' },
  })) as never
})

afterAll(async () => {
  for (const id of created.cars) await payload.delete({ collection: 'cars', id }).catch(() => {})
  await payload.delete({ collection: 'models', id: modelId }).catch(() => {})
  await payload.delete({ collection: 'models', id: otherModelId }).catch(() => {})
  await payload.delete({ collection: 'brands', id: brandId }).catch(() => {})
  await payload.delete({ collection: 'brands', id: otherBrandId }).catch(() => {})
  await payload.delete({ collection: 'media', id: mediaId }).catch(() => {})
  await payload.delete({ collection: 'users', id: adminUser.id }).catch(() => {})
})

describe('brands і models', () => {
  it('створюють slug з назви', async () => {
    const brand = await payload.findByID({ collection: 'brands', id: brandId })
    expect(brand.slug).toBe(`audi-${tag}`)
    const model = await payload.findByID({ collection: 'models', id: modelId })
    expect(model.slug).toBe(`audi-${tag}-a6`)
  })

  it('транслітерують українські назви', async () => {
    const brand = await payload.create({ collection: 'brands', data: { name: `Шкода ${tag}` } })
    expect(brand.slug).toBe(`shkoda-${tag}`)
    await payload.delete({ collection: 'brands', id: brand.id })
  })

  it('не дозволяють дві марки з однаковою назвою', async () => {
    await expect(payload.create({ collection: 'brands', data: { name: `Audi ${tag}` } })).rejects.toThrow()
  })
})

describe('cars: slug і життєвий цикл', () => {
  it('slug має вигляд марка-модель-рік-id', async () => {
    const car = await createCar()
    expect(car.slug).toBe(`audi-${tag}-a6-2015-${car.id}`)
    const fromDb = await payload.findByID({ collection: 'cars', id: car.id })
    expect(fromDb.slug).toBe(car.slug)
  })

  it('slug не змінюється при редагуванні', async () => {
    const car = await createCar()
    const updated = await payload.update({ collection: 'cars', id: car.id, data: { year: 2016 } })
    expect(updated.slug).toBe(car.slug)
  })

  it('draft → active → inactive → active виставляє дати', async () => {
    const car = await createCar()
    expect(car.publishedAt).toBeFalsy()
    expect(car.deactivatedAt).toBeFalsy()

    const active = await payload.update({
      collection: 'cars',
      id: car.id,
      data: { status: 'active', photos: [{ image: mediaId }] },
    })
    expect(active.publishedAt).toBeTruthy()
    const firstPublishedAt = active.publishedAt

    const inactive = await payload.update({ collection: 'cars', id: car.id, data: { status: 'inactive' } })
    expect(inactive.deactivatedAt).toBeTruthy()
    expect(inactive.publishedAt).toBe(firstPublishedAt)

    const restored = await payload.update({ collection: 'cars', id: car.id, data: { status: 'active' } })
    expect(restored.deactivatedAt).toBeFalsy()
    expect(restored.publishedAt).toBe(firstPublishedAt)
  })

  it('активне авто без фото не публікується, чернетка — можна', async () => {
    await expect(createCar({ status: 'active' })).rejects.toThrow()
    await expect(createCar({ status: 'draft' })).resolves.toBeTruthy()
  })
})

describe('cars: валідація', () => {
  it('VIN приводиться до великих літер і пробіли прибираються', async () => {
    const car = await createCar({ vin: ' wauzzz4g 5fn012345 ' })
    expect(car.vin).toBe('WAUZZZ4G5FN012345')
  })

  it('VIN з I/O/Q або неправильної довжини відхиляється', async () => {
    await expect(createCar({ vin: 'WAUZZZ4G5FN01234I' })).rejects.toThrow()
    await expect(createCar({ vin: 'WAUZZZ4G5FN01234' })).rejects.toThrow()
  })

  it('рік: межі 1980 … поточний+1', async () => {
    await expect(createCar({ year: 1979 })).rejects.toThrow()
    await expect(createCar({ year: new Date().getFullYear() + 2 })).rejects.toThrow()
    await expect(createCar({ year: new Date().getFullYear() + 1 })).resolves.toBeTruthy()
  })

  it("об'єм двигуна обов'язковий, окрім електро; округлюється до 0.1", async () => {
    await expect(createCar({ engineVolumeL: undefined })).rejects.toThrow()
    const car = await createCar({ engineVolumeL: 1.9999 })
    expect(car.engineVolumeL).toBe(2)
  })

  it("для електро потрібна батарея, а об'єм двигуна очищається", async () => {
    await expect(createCar({ fuelType: 'electric', engineVolumeL: undefined })).rejects.toThrow()
    const ev = await createCar({ fuelType: 'electric', engineVolumeL: 2.0, batteryKwh: 75 })
    expect(ev.batteryKwh).toBe(75)
    expect(ev.engineVolumeL).toBeFalsy()
  })

  it('модель має належати вибраній марці', async () => {
    await expect(createCar({ model: otherModelId })).rejects.toThrow()
  })

  it('частковий update не ламає валідацію', async () => {
    const car = await createCar()
    const updated = await payload.update({ collection: 'cars', id: car.id, data: { priceUsd: 11900 } })
    expect(updated.priceUsd).toBe(11900)
  })
})

describe('cars: доступ і приватні поля', () => {
  const privateData = {
    ownerName: 'Іван Тестовий',
    ownerPhone: '+380501112233',
    sourceType: 'owner' as const,
    minPriceUsd: 11000,
    commission: 500,
    autoRiaUrl: 'https://auto.ria.com/uk/auto_test_1.html',
    internalNotes: 'тільки для адміна',
  }
  const PRIVATE_KEYS = Object.keys(privateData).concat('acceptedAt')

  it('адмін бачить і зберігає приватні поля', async () => {
    const car = await createCar(privateData)
    const read = await payload.findByID({
      collection: 'cars',
      id: car.id,
      user: adminUser as never,
      overrideAccess: false,
    })
    expect(read.ownerPhone).toBe(privateData.ownerPhone)
    expect(read.internalNotes).toBe(privateData.internalNotes)
  })

  it('відвідувач бачить лише активні авто', async () => {
    const draft = await createCar({ internalNotes: `draft-${tag}` })
    const active = await createCar({ status: 'active', photos: [{ image: mediaId }] })

    const list = await payload.find({
      collection: 'cars',
      overrideAccess: false,
      limit: 100,
      where: { brand: { equals: brandId } },
    })
    const ids = list.docs.map((d) => d.id)
    expect(ids).toContain(active.id)
    expect(ids).not.toContain(draft.id)
  })

  it('відвідувач не отримує приватні поля активного авто', async () => {
    const car = await createCar({ ...privateData, status: 'active', photos: [{ image: mediaId }] })
    const pub = await payload.findByID({ collection: 'cars', id: car.id, overrideAccess: false })
    for (const key of PRIVATE_KEYS) {
      expect(pub, `поле ${key} не має бути в публічній відповіді`).not.toHaveProperty(key)
    }
    expect(pub.priceUsd).toBe(12500)
  })

  it('відвідувач не може створювати, змінювати чи видаляти авто', async () => {
    const car = await createCar()
    await expect(
      payload.create({ collection: 'cars', data: baseCar() as never, overrideAccess: false }),
    ).rejects.toThrow()
    await expect(
      payload.update({ collection: 'cars', id: car.id, data: { priceUsd: 1 }, overrideAccess: false }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'cars', id: car.id, overrideAccess: false })).rejects.toThrow()
  })

  it('відвідувач не може відфільтрувати авто за приватним полем (витік через пошук)', async () => {
    const needle = `needle-${tag}`
    await createCar({ status: 'active', photos: [{ image: mediaId }], ownerName: needle })
    const attempt = await payload
      .find({ collection: 'cars', overrideAccess: false, where: { ownerName: { equals: needle } } })
      .then((r) => r.docs.length)
      .catch(() => 0)
    expect(attempt).toBe(0)
  })
})

describe('globals', () => {
  it('settings читається без логіну і має значення за замовчуванням', async () => {
    const settings = await payload.findGlobal({ slug: 'settings', overrideAccess: false })
    expect(settings.latitude).toBeCloseTo(49.771944, 5)
    expect(settings.longitude).toBeCloseTo(24.0255, 4)
  })

  it('settings не можна змінити без логіну, але адмін може', async () => {
    await expect(
      payload.updateGlobal({ slug: 'settings', data: { phone: '+380991112233' }, overrideAccess: false }),
    ).rejects.toThrow()
    const updated = await payload.updateGlobal({
      slug: 'settings',
      data: { phone: '+380991112233', schedule: [{ days: 'Пн–Сб', hours: '09:00–18:00' }] },
      user: adminUser as never,
      overrideAccess: false,
    })
    expect(updated.phone).toBe('+380991112233')
    expect(updated.schedule?.[0]?.days).toBe('Пн–Сб')
  })

  it('about читається публічно', async () => {
    const about = await payload.findGlobal({ slug: 'about', overrideAccess: false })
    expect(about.title).toBe('Про нас')
  })
})
