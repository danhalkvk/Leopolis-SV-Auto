import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '@/payload.config'
import { storagePlugins } from '@/storage'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
const createdIds: number[] = []
const tag = Math.random().toString(36).slice(2, 8)

const upload = async (width: number, height: number, name: string) => {
  const data = await sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } },
  })
    .jpeg()
    .toBuffer()
  const doc = await payload.create({
    collection: 'media',
    data: { alt: 'тест' },
    file: { data, mimetype: 'image/jpeg', name: `${name}-${tag}.jpg`, size: data.length },
  })
  createdIds.push(doc.id)
  return doc
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
})

afterAll(async () => {
  for (const id of createdIds) await payload.delete({ collection: 'media', id }).catch(() => {})
})

describe('media: WebP і розміри', () => {
  it('велике фото конвертується у WebP і отримує розміри thumb/card/full', async () => {
    const doc = await upload(3000, 2000, 'big')
    expect(doc.mimeType).toBe('image/webp')
    expect(doc.width).toBe(1920) // оригінал обмежений 1920 px
    expect(doc.sizes?.thumb?.width).toBe(400)
    expect(doc.sizes?.card?.width).toBe(800)
    expect(doc.sizes?.full?.width).toBe(1920)
    for (const size of ['thumb', 'card', 'full'] as const) {
      expect(doc.sizes?.[size]?.mimeType).toBe('image/webp')
    }
  })

  it('мале фото не розтягується', async () => {
    const doc = await upload(300, 200, 'small')
    expect(doc.width).toBe(300)
    expect(doc.sizes?.card?.width ?? 300).toBeLessThanOrEqual(300)
    expect(doc.sizes?.full?.width ?? 300).toBeLessThanOrEqual(300)
  })

  it('не-зображення відхиляється', async () => {
    const data = Buffer.from('просто текст')
    await expect(
      payload.create({
        collection: 'media',
        data: { alt: 'x' },
        file: { data, mimetype: 'text/plain', name: `a-${tag}.txt`, size: data.length },
      }),
    ).rejects.toThrow()
  })

  it('alt-текст обов’язковий', async () => {
    const data = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).png().toBuffer()
    await expect(
      payload.create({
        collection: 'media',
        data: {} as never,
        file: { data, mimetype: 'image/png', name: `n-${tag}.png`, size: data.length },
      }),
    ).rejects.toThrow()
  })

  it('фото публічне для читання, але завантажувати може лише адмін', async () => {
    const doc = await upload(100, 100, 'pub')
    await expect(payload.findByID({ collection: 'media', id: doc.id, overrideAccess: false })).resolves.toBeTruthy()
    const data = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).png().toBuffer()
    await expect(
      payload.create({
        collection: 'media',
        data: { alt: 'x' },
        file: { data, mimetype: 'image/png', name: `v-${tag}.png`, size: data.length },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })
})

describe('storagePlugins (Cloudflare R2)', () => {
  const full = {
    R2_ACCOUNT_ID: 'acc',
    R2_BUCKET: 'bucket',
    R2_ACCESS_KEY_ID: 'key',
    R2_SECRET_ACCESS_KEY: 'secret',
  }

  it('без змінних R2 плагін не вмикається', () => {
    expect(storagePlugins({})).toHaveLength(0)
  })

  it('з неповним набором змінних плагін не вмикається', () => {
    expect(storagePlugins({ ...full, R2_SECRET_ACCESS_KEY: undefined })).toHaveLength(0)
  })

  it('з повним набором змінних плагін вмикається', () => {
    expect(storagePlugins(full)).toHaveLength(1)
    expect(storagePlugins({ ...full, R2_PUBLIC_URL: 'https://photos.example.com/' })).toHaveLength(1)
  })
})
