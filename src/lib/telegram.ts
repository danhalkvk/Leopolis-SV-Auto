import { LEAD_TYPES, type LeadData } from './leads'

type Env = Record<string, string | undefined>
type Fetcher = typeof fetch

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

type Notice = { id: number | string; lead: LeadData; carTitle?: string | null; carUrl?: string | null; adminUrl?: string | null }

/** Текст сповіщення про нову заявку (HTML для Telegram; усі введені користувачем значення екрануються). */
export function leadMessage({ id, lead, carTitle, carUrl, adminUrl }: Notice): string {
  const type = LEAD_TYPES.find((t) => t.value === lead.type)?.label ?? lead.type
  const lines = [`<b>Нова заявка №${id}: ${esc(type)}</b>`, `Імʼя: ${esc(lead.name)}`, `Телефон: ${esc(lead.phone)}`]
  if (carTitle) lines.push(`Авто: ${carUrl ? `<a href="${esc(carUrl)}">${esc(carTitle)}</a>` : esc(carTitle)}`)
  if (lead.sell) {
    const s = lead.sell
    const parts = [`${s.brand} ${s.model}`, s.year ? `${s.year} р.` : null, s.mileageKm != null ? `${s.mileageKm} км` : null, s.priceUsd != null ? `бажана ціна $${s.priceUsd}` : null]
    lines.push(`Продає: ${esc(parts.filter(Boolean).join(', '))}`)
  }
  if (lead.message) lines.push(`Повідомлення: ${esc(lead.message)}`)
  if (adminUrl) lines.push(`<a href="${esc(adminUrl)}">Відкрити в адмінці</a>`)
  return lines.join('\n')
}

/**
 * Надсилає повідомлення в Telegram. Без TELEGRAM_BOT_TOKEN і TELEGRAM_CHAT_ID нічого не робить.
 * Ніколи не кидає помилку: збій Telegram не повинен ламати прийом заявки (вона вже збережена в базі).
 * Повертає true, якщо Telegram прийняв повідомлення.
 */
export async function sendTelegram(html: string, env: Env = process.env, fetcher: Fetcher = fetch): Promise<boolean> {
  const token = env.TELEGRAM_BOT_TOKEN
  const chat = env.TELEGRAM_CHAT_ID
  if (!token || !chat) return false
  try {
    const res = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    })
    return res.ok
  } catch {
    return false
  }
}
