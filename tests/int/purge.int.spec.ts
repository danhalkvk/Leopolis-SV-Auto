import fs from 'fs'
import path from 'path'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '@/payload.config'
import { purgeInactiveCars } from '@/jobs/purgeInactiveCars'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const tag = Math.random().toString(36).slice(2, 8)
const DAY = 24 * 60 * 60 * 1000

let payload: Payload
let brandId: number
let modelId: number
const cleanup = { cars: [] as number[], media: [] as number[] }

const makeMedia = async (name: string) => {
  const data = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#336' } }).jpeg().toBuffer()
  const doc = await payload.create({
    collection: 'media',
    data: { alt: 'тест' },
    file: { data, mimetype: 'image/jpeg', name: `${name}-${tag}.jpg`, size: data.length },
  })
  cleanup.media.push(doc.id)
  return doc
}

const makeCar = async (photoIds: number[], status: 'active' | 'inactive' | 'draft' = 'active') => {
  const car = await payload.create({
    collection: 'cars',
    data: {
      status,
      brand: brandId,
      model: modelId,
      year: 2018,
      priceUsd: 10000,
      mileageKm: 100000,
      fuelType: 'petrol',
      engineVolumeL: 1.6,
      gearbox: 'manual',
      drive: 'fwd',
      bodyType: 'hatchback',
      photos: photoIds.map((id) => ({ image: id })),
    },
  })
  cleanup.cars.push(car.id)
  return car
}

const exists = async (collection: 'cars' | 'media', id: number) =>
  payload
    .findByID({ collection, id, depth: 0 })
    .then(() => true)
    .catch(() => false)

const fileOnDisk = (filename: string) =>
  fs.existsSync(path.join(process.cwd(), 'media', filename))

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  brandId = (await payload.create({ collection: 'brands', data: { name: `Skoda ${tag}` } })).id
  modelId = (await payload.create({ collection: 'models', data: { name: 'Fabia', brand: brandId } })).id
})

afterAll(async () => {
  for (const id of cleanup.cars) await payload.delete({ collection: 'cars', id }).catch(() => {})
  for (const id of cleanup.media) await payload.delete({ collection: 'media', id }).catch(() => {})
  await payload.delete({ collection: 'models', id: modelId }).catch(() => {})
  await payload.delete({ collection: 'brands', id: brandId }).catch(() => {})
})

describe('purgeInactiveCars', () => {
  it('видаляє авто й фото через 7 днів після деактивації, але не раніше', async () => {
    const photo = await makeMedia('a')
    const car = await makeCar([photo.id])
    const inactive = await payload.update({ collection: 'cars', id: car.id, data: { status: 'inactive' } })
    const deactivated = new Date(inactive.deactivatedAt as string)
    expect(photo.filename && fileOnDisk(photo.filename)).toBe(true)

    // Через 6 днів: ще лежить (можна відновити).
    const early = await purgeInactiveCars(payload, { now: new Date(deactivated.getTime() + 6 * DAY) })
    expect(early.deletedCars).toBe(0)
    expect(await exists('cars', car.id)).toBe(true)

    // Через 7 днів і 1 хвилину: видалено разом із фото й файлом.
    const late = await purgeInactiveCars(payload, { now: new Date(deactivated.getTime() + 7 * DAY + 60_000) })
    expect(late.deletedCars).toBe(1)
    expect(late.deletedMedia).toBe(1)
    expect(await exists('cars', car.id)).toBe(false)
    expect(await exists('media', photo.id)).toBe(false)
    expect(fileOnDisk(photo.filename as string)).toBe(false)
  })

  it('відновлене авто не видаляється', async () => {
    const photo = await makeMedia('restored')
    const car = await makeCar([photo.id])
    await payload.update({ collection: 'cars', id: car.id, data: { status: 'inactive' } })
    await payload.update({ collection: 'cars', id: car.id, data: { status: 'active' } })

    const result = await purgeInactiveCars(payload, { now: new Date(Date.now() + 30 * DAY) })
    expect(result.deletedCars).toBe(0)
    expect(await exists('cars', car.id)).toBe(true)
    expect(await exists('media', photo.id)).toBe(true)
  })

  it('чернетки й активні авто не чіпає', async () => {
    const draft = await makeCar([], 'draft')
    const photo = await makeMedia('act')
    const active = await makeCar([photo.id], 'active')
    await purgeInactiveCars(payload, { now: new Date(Date.now() + 30 * DAY) })
    expect(await exists('cars', draft.id)).toBe(true)
    expect(await exists('cars', active.id)).toBe(true)
  })

  it('спільне фото лишається, поки його використовує інше авто', async () => {
    const shared = await makeMedia('shared')
    const own = await makeMedia('own')
    const gone = await makeCar([shared.id, own.id])
    const stays = await makeCar([shared.id])
    const inactive = await payload.update({ collection: 'cars', id: gone.id, data: { status: 'inactive' } })

    const result = await purgeInactiveCars(payload, {
      now: new Date(new Date(inactive.deactivatedAt as string).getTime() + 8 * DAY),
    })
    expect(result.deletedCars).toBe(1)
    expect(result.deletedMedia).toBe(1) // лише власне фото
    expect(result.failed).toBe(0) // і жодних спроб видалити спільне
    expect(await exists('cars', gone.id)).toBe(false)
    expect(await exists('cars', stays.id)).toBe(true)
    expect(await exists('media', own.id)).toBe(false) // власне фото видалено
    expect(await exists('media', shared.id)).toBe(true) // спільне лишилось
  })

  it('задача працює через чергу Payload', async () => {
    const photo = await makeMedia('queue')
    const car = await makeCar([photo.id])
    const inactive = await payload.update({ collection: 'cars', id: car.id, data: { status: 'inactive' } })
    // Задача використовує реальний час, тому «старимо» запис напряму в БД на 8 днів.
    await payload.db.updateOne({
      collection: 'cars',
      id: car.id,
      data: { deactivatedAt: new Date(new Date(inactive.deactivatedAt as string).getTime() - 8 * DAY).toISOString() },
    })

    await payload.jobs.queue({ task: 'purge-inactive-cars', input: {}, queue: 'daily' })
    await payload.jobs.run({ queue: 'daily' })

    expect(await exists('cars', car.id)).toBe(false)
    expect(await exists('media', photo.id)).toBe(false)
  })
})
