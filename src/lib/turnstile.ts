type Env = Record<string, string | undefined>
type Fetcher = typeof fetch

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/**
 * Перевірка Cloudflare Turnstile (антиспам на формах).
 * - Є TURNSTILE_SECRET_KEY → перевіряємо токен на сервері Cloudflare.
 * - Ключа немає: у розробці пропускаємо, а на сервері (NODE_ENV=production) відмовляємо:
 *   краще не приймати заявки, ніж лишити форми без захисту.
 */
export async function verifyTurnstile(token: string | null | undefined, ip: string | null, env: Env = process.env, fetcher: Fetcher = fetch): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET_KEY
  if (!secret) return env.NODE_ENV !== 'production'
  if (!token) return false
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (ip) body.set('remoteip', ip)
    const res = await fetcher(VERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(5000) })
    if (!res.ok) return false
    const json = (await res.json()) as { success?: boolean }
    return json.success === true
  } catch {
    return false
  }
}
