/**
 * Посилання на зв'язок: дзвінок, Telegram, WhatsApp, Viber.
 * У налаштуваннях сайту власник може ввести що завгодно («@leopolis», «+380 50 111 22 33»,
 * повне посилання), тому тут усе приводиться до робочих посилань. Порожнє значення → null.
 */

const digits = (v: string) => v.replace(/\D/g, '')

/** Готовий текст повідомлення (ТЗ §7): «Доброго дня! Цікавить {Назва}» + посилання на сторінку авто. */
export function inquiryText(title: string, pageUrl: string): string {
  return `Доброго дня! Цікавить ${title}\n${pageUrl}`
}

export function telLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

/** Номер → цифри з кодом країни: «050 111 22 33» → «380501112233», «+380 50…» → «380…». */
function normalizePhoneDigits(v: string): string | null {
  const d = digits(v)
  if (d.length < 9) return null
  if (d.startsWith('380') && d.length === 12) return d
  if (d.length === 10 && d.startsWith('0')) return `38${d}`
  if (d.length === 9) return `380${d}`
  return d
}

export function telegramLink(value: string | null | undefined, text?: string): string | null {
  const v = value?.trim()
  if (!v) return null
  const q = text ? `?text=${encodeURIComponent(text)}` : ''
  if (/^https?:\/\//i.test(v)) {
    try {
      const url = new URL(v)
      if (text && !url.searchParams.has('text')) url.searchParams.set('text', text)
      return url.toString()
    } catch {
      return null
    }
  }
  const handle = v.replace(/^@/, '').replace(/^t\.me\//i, '')
  if (/^[A-Za-z0-9_]{4,32}$/.test(handle)) return `https://t.me/${handle}${q}`
  // схоже на номер телефону: t.me/+380…
  const phone = normalizePhoneDigits(v)
  return phone ? `https://t.me/+${phone}${q}` : null
}

export function whatsappLink(value: string | null | undefined, text?: string): string | null {
  const v = value?.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) {
    try {
      const url = new URL(v)
      if (text && !url.searchParams.has('text')) url.searchParams.set('text', text)
      return url.toString()
    } catch {
      return null
    }
  }
  const phone = normalizePhoneDigits(v)
  return phone ? `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null
}

/** Viber відкриває чат із номером, готового тексту не підтримує. */
export function viberLink(value: string | null | undefined): string | null {
  const v = value?.trim()
  if (!v) return null
  if (/^(https?|viber):\/\//i.test(v)) return v
  const phone = normalizePhoneDigits(v)
  return phone ? `viber://chat?number=%2B${phone}` : null
}
