/**
 * Заявки з сайту: перевірка даних форми й телефону, обмеження частоти, антиспам.
 * Усе — чисті функції без доступу до бази, щоб їх легко тестувати.
 */

export const LEAD_TYPES = [
  { value: 'question', label: 'Питання щодо авто' },
  { value: 'sell', label: 'Продати авто' },
] as const
export type LeadType = (typeof LEAD_TYPES)[number]['value']

export type LeadData = {
  type: LeadType
  name: string
  phone: string
  carId?: number
  message?: string
  sell?: { brand: string; model: string; year?: number; mileageKm?: number; priceUsd?: number; description?: string }
}

export type LeadErrors = Partial<Record<'name' | 'phone' | 'message' | 'brand' | 'model' | 'year' | 'mileageKm' | 'priceUsd', string>>

/**
 * Телефон → «+380XXXXXXXXX». Приймає «050 111 22 33», «(050) 111-22-33», «380501112233», «+380…».
 * Номери інших країн приймаються лише з «+» (10–15 цифр). Усе інше → null.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim()
  const digits = raw.replace(/\D/g, '')
  if (raw.startsWith('+')) {
    if (digits.startsWith('380')) return digits.length === 12 ? `+${digits}` : null
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null
  }
  if (digits.length === 12 && digits.startsWith('380')) return `+${digits}`
  if (digits.length === 10 && digits.startsWith('0')) return `+38${digits}`
  return null
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const intOrNull = (v: string): number | null => (/^\d{1,9}$/.test(v.replace(/\s/g, '')) ? Number(v.replace(/\s/g, '')) : null)

export function validateLead(raw: Record<string, unknown>, now = new Date()): { ok: true; data: LeadData } | { ok: false; errors: LeadErrors } {
  const errors: LeadErrors = {}
  const type: LeadType = raw.type === 'sell' ? 'sell' : 'question'

  const name = text(raw.name)
  if (name.length < 2 || name.length > 80) errors.name = 'Вкажіть імʼя (від 2 до 80 символів)'

  const phone = normalizePhone(text(raw.phone))
  if (!phone) errors.phone = 'Вкажіть номер телефону, наприклад 050 123 45 67'

  const message = text(raw.message)
  if (message.length > 2000) errors.message = 'Повідомлення задовге (до 2000 символів)'

  const carIdNum = intOrNull(text(raw.carId))
  const data: LeadData = { type, name, phone: phone ?? '' }
  if (carIdNum != null && carIdNum > 0) data.carId = carIdNum
  if (message) data.message = message

  if (type === 'question' && !data.carId && !message) errors.message = 'Напишіть, що вас цікавить'

  if (type === 'sell') {
    const brand = text(raw.brand)
    const model = text(raw.model)
    if (!brand || brand.length > 60) errors.brand = 'Вкажіть марку'
    if (!model || model.length > 60) errors.model = 'Вкажіть модель'
    const sell: NonNullable<LeadData['sell']> = { brand, model }

    const yearText = text(raw.year)
    if (yearText) {
      const year = intOrNull(yearText)
      if (year == null || year < 1980 || year > now.getFullYear() + 1) errors.year = `Рік від 1980 до ${now.getFullYear() + 1}`
      else sell.year = year
    }
    const km = text(raw.mileageKm)
    if (km) {
      const v = intOrNull(km)
      if (v == null || v > 2_000_000) errors.mileageKm = 'Пробіг у кілометрах, цілим числом'
      else sell.mileageKm = v
    }
    const price = text(raw.priceUsd)
    if (price) {
      const v = intOrNull(price)
      if (v == null || v > 10_000_000) errors.priceUsd = 'Ціна в доларах, цілим числом'
      else sell.priceUsd = v
    }
    if (message) sell.description = message
    data.sell = sell
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data }
}

/**
 * Обмеження частоти: не більше `max` спроб за `windowMs` з однієї адреси.
 * Лічильник у памʼяті процесу: для одного сервера (наш випадок) цього достатньо, після перезапуску скидається.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>()
  constructor(
    private max: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  /** true — спробу дозволено (і враховано); false — забагато спроб. */
  allow(key: string): boolean {
    const t = this.now()
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs)
    if (recent.length >= this.max) {
      this.hits.set(key, recent)
      return false
    }
    recent.push(t)
    this.hits.set(key, recent)
    if (this.hits.size > 5000) this.prune(t)
    return true
  }

  private prune(t: number) {
    for (const [k, v] of this.hits) if (v.every((x) => t - x >= this.windowMs)) this.hits.delete(k)
  }
}
