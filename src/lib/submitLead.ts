import type { Payload } from 'payload'

import { RateLimiter, validateLead, type LeadErrors } from './leads'
import { siteUrl } from './seo'
import { leadMessage, sendTelegram } from './telegram'
import { verifyTurnstile } from './turnstile'

export type LeadResult = { status: 'ok' } | { status: 'error'; message?: string; errors?: LeadErrors }

// 5 заявок за 10 хвилин з однієї адреси.
export const leadLimiter = new RateLimiter(5, 10 * 60 * 1000)

type Deps = {
  payload: Payload
  ip: string | null
  limiter?: RateLimiter
  env?: Record<string, string | undefined>
  fetcher?: typeof fetch
}

/**
 * Приймає заявку з форми: антиспам (приманка, ліміт, Turnstile) → перевірка даних → запис у базу → Telegram.
 * Заявка зберігається в базі ДО сповіщення, тому збій Telegram її не втрачає.
 */
export async function processLead(raw: Record<string, unknown>, { payload, ip, limiter = leadLimiter, env = process.env, fetcher }: Deps): Promise<LeadResult> {
  // Приманка: людина це поле не бачить і не заповнює, а спам-боти заповнюють. Відповідаємо «успіхом», щоб бот не підлаштовувався.
  if (typeof raw.website === 'string' && raw.website.trim() !== '') return { status: 'ok' }

  if (!limiter.allow(ip ?? 'unknown')) return { status: 'error', message: 'Забагато заявок. Спробуйте за кілька хвилин або зателефонуйте нам.' }

  const checked = validateLead(raw)
  if (!checked.ok) return { status: 'error', errors: checked.errors }
  const lead = checked.data

  const token = typeof raw['cf-turnstile-response'] === 'string' ? (raw['cf-turnstile-response'] as string) : null
  if (!(await verifyTurnstile(token, ip, env, fetcher))) return { status: 'error', message: 'Не вдалося підтвердити, що ви не робот. Оновіть сторінку й спробуйте ще раз.' }

  // Авто з форми приймаємо лише якщо воно справді є на сайті (активне): перевірка з правами відвідувача.
  let carTitle: string | null = null
  let carSlug: string | null = null
  let carId: number | undefined
  if (lead.carId) {
    const found = await payload.find({ collection: 'cars', where: { id: { equals: lead.carId } }, limit: 1, depth: 1, overrideAccess: false })
    const car = found.docs[0]
    if (car) {
      carId = car.id
      carSlug = car.slug ?? null
      const brand = typeof car.brand === 'object' ? car.brand.name : ''
      const model = typeof car.model === 'object' ? car.model.name : ''
      carTitle = `${brand} ${model} ${car.year}`.trim()
    }
  }

  const doc = await payload.create({
    collection: 'leads',
    data: {
      type: lead.type,
      status: 'new',
      name: lead.name,
      phone: lead.phone,
      ...(lead.message ? { message: lead.message } : {}),
      ...(carId ? { car: carId } : {}),
      ...(lead.sell ? { sell: lead.sell } : {}),
    },
  })

  const base = siteUrl(env)
  await sendTelegram(
    leadMessage({
      id: doc.id,
      lead,
      carTitle,
      carUrl: carSlug ? `${base}/avto/${carSlug}` : null,
      adminUrl: `${base}/admin/collections/leads/${doc.id}`,
    }),
    env,
    fetcher,
  )
  return { status: 'ok' }
}
