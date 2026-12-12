import { describe, expect, it } from 'vitest'

import { RateLimiter, normalizePhone, validateLead } from '@/lib/leads'
import { leadMessage, sendTelegram } from '@/lib/telegram'
import { verifyTurnstile } from '@/lib/turnstile'

describe('normalizePhone', () => {
  it('українські формати → +380…', () => {
    for (const v of ['050 111 22 33', '(050) 111-22-33', '0501112233', '380501112233', '+380 50 111 22 33']) {
      expect(normalizePhone(v)).toBe('+380501112233')
    }
  })
  it('іноземний номер лише з «+»', () => {
    expect(normalizePhone('+48 600 123 456')).toBe('+48600123456')
    expect(normalizePhone('48600123456')).toBeNull()
  })
  it('сміття й короткі номери відхиляються', () => {
    for (const v of ['', 'abc', '12345', '+380 50 111', '0501112233444', '+12']) expect(normalizePhone(v)).toBeNull()
  })
})

describe('validateLead', () => {
  const now = new Date('2026-12-12')
  it('питання щодо авто: достатньо імені, телефону й id авто', () => {
    const r = validateLead({ type: 'question', name: ' Іван ', phone: '050 111 22 33', carId: '7' }, now)
    expect(r).toEqual({ ok: true, data: { type: 'question', name: 'Іван', phone: '+380501112233', carId: 7 } })
  })
  it('питання без авто вимагає повідомлення', () => {
    const r = validateLead({ type: 'question', name: 'Іван', phone: '0501112233' }, now)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.message).toBeTruthy()
  })
  it('помилки по кожному полю', () => {
    const r = validateLead({ type: 'sell', name: 'І', phone: '123', brand: '', model: '', year: '1900', mileageKm: 'багато', priceUsd: '-5' }, now)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['brand', 'mileageKm', 'model', 'name', 'phone', 'priceUsd', 'year'])
  })
  it('продаж: числа з пробілами, опис іде в sell.description', () => {
    const r = validateLead({ type: 'sell', name: 'Оля', phone: '0501112233', brand: 'Audi', model: 'A6', year: '2015', mileageKm: '180 000', priceUsd: '12 500', message: 'Один власник' }, now)
    expect(r).toMatchObject({ ok: true, data: { type: 'sell', sell: { brand: 'Audi', model: 'A6', year: 2015, mileageKm: 180000, priceUsd: 12500, description: 'Один власник' } } })
  })
  it('невідомий тип стає «питання», а не ламає форму', () => {
    const r = validateLead({ type: 'hack', name: 'Іван', phone: '0501112233', message: 'привіт' }, now)
    expect(r).toMatchObject({ ok: true, data: { type: 'question' } })
  })
  it('рік не може бути з далекого майбутнього', () => {
    const r = validateLead({ type: 'sell', name: 'Оля', phone: '0501112233', brand: 'A', model: 'B', year: '2030' }, now)
    expect(r.ok).toBe(false)
  })
})

describe('RateLimiter', () => {
  it('дозволяє max спроб за вікно, потім знову', () => {
    let t = 0
    const rl = new RateLimiter(2, 1000, () => t)
    expect([rl.allow('a'), rl.allow('a'), rl.allow('a')]).toEqual([true, true, false])
    expect(rl.allow('b')).toBe(true)
    t = 1001
    expect(rl.allow('a')).toBe(true)
  })
})

describe('turnstile', () => {
  const ok = (success: boolean) => (async () => new Response(JSON.stringify({ success }))) as unknown as typeof fetch
  it('без секрету: у розробці пропускає, на сервері відмовляє', async () => {
    expect(await verifyTurnstile(null, null, { NODE_ENV: 'development' })).toBe(true)
    expect(await verifyTurnstile('x', null, { NODE_ENV: 'production' })).toBe(false)
  })
  it('з секретом вимагає токен і відповідь success', async () => {
    const env = { TURNSTILE_SECRET_KEY: 's', NODE_ENV: 'production' }
    expect(await verifyTurnstile(null, null, env, ok(true))).toBe(false)
    expect(await verifyTurnstile('t', '1.2.3.4', env, ok(true))).toBe(true)
    expect(await verifyTurnstile('t', null, env, ok(false))).toBe(false)
  })
  it('збій мережі = відмова, а не виняток', async () => {
    const boom = (async () => { throw new Error('net') }) as unknown as typeof fetch
    expect(await verifyTurnstile('t', null, { TURNSTILE_SECRET_KEY: 's' }, boom)).toBe(false)
  })
})

describe('telegram', () => {
  it('екранує HTML у введених користувачем значеннях', () => {
    const m = leadMessage({ id: 5, lead: { type: 'question', name: '<b>Хакер</b>', phone: '+380501112233', message: 'a & b <script>' } })
    expect(m).toContain('&lt;b&gt;Хакер&lt;/b&gt;')
    expect(m).toContain('a &amp; b &lt;script&gt;')
    expect(m).not.toContain('<script>')
  })
  it('повідомлення про продаж містить авто й ціну', () => {
    const m = leadMessage({ id: 1, lead: { type: 'sell', name: 'Оля', phone: '+380501112233', sell: { brand: 'Audi', model: 'A6', year: 2015, priceUsd: 12500 } }, adminUrl: 'https://x/admin/collections/leads/1' })
    expect(m).toContain('Продати авто')
    expect(m).toContain('Audi A6, 2015 р., бажана ціна $12500')
    expect(m).toContain('https://x/admin/collections/leads/1')
  })
  it('без токена нічого не шле, помилка мережі не кидається', async () => {
    let calls = 0
    const f = (async () => { calls++; return new Response('{}') }) as unknown as typeof fetch
    expect(await sendTelegram('x', {}, f)).toBe(false)
    expect(calls).toBe(0)
    expect(await sendTelegram('x', { TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1' }, f)).toBe(true)
    const boom = (async () => { throw new Error('net') }) as unknown as typeof fetch
    expect(await sendTelegram('x', { TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1' }, boom)).toBe(false)
  })
})
