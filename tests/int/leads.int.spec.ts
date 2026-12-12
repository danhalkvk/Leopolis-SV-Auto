import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '@/payload.config'
import { RateLimiter } from '@/lib/leads'
import { processLead } from '@/lib/submitLead'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const tag = Math.random().toString(36).slice(2, 8)
let payload: Payload
let mediaId: number
let brandId: number
let modelId: number
let activeCar: number
let draftCar: number

const env = { NODE_ENV: 'development', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1', SITE_URL: 'https://leoauto.test' }
const sent: { url: string; body: string }[] = []
const tg = (async (url: string, init: RequestInit) => {
  sent.push({ url, body: String(init.body) })
  return new Response('{"ok":true}')
}) as unknown as typeof fetch
const form = (over: Record<string, unknown> = {}) => ({ type: 'question', name: `Тест ${tag}`, phone: '050 111 22 33', message: 'Чи є авто?', ...over })
const run = (raw: Record<string, unknown>, over: Partial<Parameters<typeof processLead>[1]> = {}) =>
  processLead(raw, { payload, ip: '1.1.1.1', limiter: new RateLimiter(100, 1000), env, fetcher: tg, ...over })
const mine = async () => (await payload.find({ collection: 'leads', where: { name: { contains: tag } }, limit: 100, depth: 0 })).docs

const makeCar = async (status: 'active' | 'draft') =>
  (
    await payload.create({
      collection: 'cars',
      data: { status, brand: brandId, model: modelId, year: 2015, priceUsd: 9000, mileageKm: 100000, fuelType: 'diesel', engineVolumeL: 2, gearbox: 'automatic', drive: 'awd', bodyType: 'sedan', photos: [{ image: mediaId }] } as never,
    })
  ).id

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#555' } }).png().toBuffer()
  mediaId = (await payload.create({ collection: 'media', data: { alt: 'т' }, file: { data: png, mimetype: 'image/png', name: `l-${tag}.png`, size: png.length } })).id
  brandId = (await payload.create({ collection: 'brands', data: { name: `Lb${tag}` } })).id
  modelId = (await payload.create({ collection: 'models', data: { name: 'M1', brand: brandId } })).id
  activeCar = await makeCar('active')
  draftCar = await makeCar('draft')
})

afterAll(async () => {
  await payload.delete({ collection: 'leads', where: { name: { contains: tag } } }).catch(() => {})
  for (const id of [activeCar, draftCar]) await payload.delete({ collection: 'cars', id }).catch(() => {})
  await payload.delete({ collection: 'models', id: modelId }).catch(() => {})
  await payload.delete({ collection: 'brands', id: brandId }).catch(() => {})
  await payload.delete({ collection: 'media', id: mediaId }).catch(() => {})
})

describe('заявки: processLead', () => {
  it('зберігає заявку з авто й шле Telegram із посиланнями', async () => {
    sent.length = 0
    const r = await run(form({ carId: String(activeCar) }))
    expect(r).toEqual({ status: 'ok' })
    const [lead] = await mine()
    expect(lead).toMatchObject({ type: 'question', status: 'new', phone: '+380501112233', message: 'Чи є авто?' })
    expect(typeof lead.car === 'object' ? (lead.car as { id: number }).id : lead.car).toBe(activeCar)
    expect(sent).toHaveLength(1)
    expect(sent[0].url).toBe('https://api.telegram.org/bott/sendMessage')
    expect(sent[0].body).toContain('https://leoauto.test/admin/collections/leads/')
    expect(sent[0].body).toContain(`Lb${tag} M1 2015`)
  })

  it('чернетка не прив’язується до заявки', async () => {
    const before = (await mine()).length
    expect(await run(form({ carId: String(draftCar), name: `Чернетка ${tag}` }))).toEqual({ status: 'ok' })
    const lead = (await mine()).find((l) => l.name.startsWith('Чернетка'))
    expect(lead?.car ?? null).toBeNull()
    expect((await mine()).length).toBe(before + 1)
  })

  it('заявка на продаж зберігає дані авто', async () => {
    const r = await run({ type: 'sell', name: `Продавець ${tag}`, phone: '0501112233', brand: 'Audi', model: 'A6', year: '2015', mileageKm: '180000', priceUsd: '12500', message: 'Один власник' })
    expect(r).toEqual({ status: 'ok' })
    const lead = (await mine()).find((l) => l.type === 'sell')
    expect(lead?.sell).toMatchObject({ brand: 'Audi', model: 'A6', year: 2015, mileageKm: 180000, priceUsd: 12500, description: 'Один власник' })
  })

  it('невалідні дані → помилки по полях, нічого не зберігається', async () => {
    const before = (await mine()).length
    const r = await run(form({ name: `${tag}`, phone: '123' }))
    expect(r).toMatchObject({ status: 'error', errors: { phone: expect.any(String) } })
    expect((await mine()).length).toBe(before)
  })

  it('приманка (honeypot): «успіх» для бота, але без запису й без Telegram', async () => {
    const before = (await mine()).length
    sent.length = 0
    expect(await run(form({ website: 'http://spam.example' }))).toEqual({ status: 'ok' })
    expect((await mine()).length).toBe(before)
    expect(sent).toHaveLength(0)
  })

  it('ліміт частоти: після max спроб з однієї адреси відмова', async () => {
    const limiter = new RateLimiter(2, 60_000)
    const before = (await mine()).length
    expect((await run(form(), { limiter, ip: '9.9.9.9' })).status).toBe('ok')
    expect((await run(form(), { limiter, ip: '9.9.9.9' })).status).toBe('ok')
    expect(await run(form(), { limiter, ip: '9.9.9.9' })).toMatchObject({ status: 'error', message: expect.any(String) })
    expect((await run(form(), { limiter, ip: '8.8.8.8' })).status).toBe('ok')
    expect((await mine()).length).toBe(before + 3)
  })

  it('на сервері без ключа Turnstile форма відхиляється', async () => {
    const before = (await mine()).length
    expect(await run(form(), { env: { ...env, NODE_ENV: 'production' } })).toMatchObject({ status: 'error' })
    expect((await mine()).length).toBe(before)
  })

  it('збій Telegram не втрачає заявку', async () => {
    const before = (await mine()).length
    const boom = (async () => { throw new Error('net') }) as unknown as typeof fetch
    expect(await run(form({ name: `Без ТГ ${tag}` }), { fetcher: boom })).toEqual({ status: 'ok' })
    expect((await mine()).length).toBe(before + 1)
  })
})

describe('заявки: доступ', () => {
  it('відвідувач не може ні створити, ні прочитати заявки через API', async () => {
    await expect(payload.create({ collection: 'leads', data: { type: 'question', status: 'new', name: `Хакер ${tag}`, phone: '+380501112233' }, overrideAccess: false })).rejects.toThrow()
    await expect(payload.find({ collection: 'leads', overrideAccess: false })).rejects.toThrow()
  })
})
