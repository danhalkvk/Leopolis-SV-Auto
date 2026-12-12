import { cache } from 'react'
import { getPayload } from 'payload'

import config from '@payload-config'

import { fetchNbuRates } from './currency'
import { SITE } from '@/content/site'

export const getPayloadClient = cache(async () => getPayload({ config }))

/** Курс НБУ: один запит на відображення сторінки (далі Next.js тримає кеш на добу). */
export const getRates = cache(async () => fetchNbuRates())

/** Налаштування сайту (телефон, адреса, соцмережі) з адмінки; порожні значення замінюємо заглушками. */
export const getSettings = cache(async () => {
  const payload = await getPayloadClient()
  const s = await payload.findGlobal({ slug: 'settings', depth: 0, overrideAccess: false })
  return { ...s, phone: s.phone || SITE.fallbackPhone }
})
