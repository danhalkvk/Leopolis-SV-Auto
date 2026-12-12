'use server'

import { headers } from 'next/headers'

import { getPayloadClient } from '@/lib/data'
import { processLead, type LeadResult } from '@/lib/submitLead'

export type LeadState = LeadResult | { status: 'idle' }

/** Серверна дія форм заявок. Вся логіка в `processLead` (src/lib/submitLead.ts), тут лише дані запиту. */
export async function submitLead(_prev: LeadState, formData: FormData): Promise<LeadState> {
  const h = await headers()
  // За Cloudflare/Caddy справжня адреса приходить у заголовках; перший у x-forwarded-for — клієнт.
  const ip = h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  const raw = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === 'string'))
  return processLead(raw, { payload: await getPayloadClient(), ip })
}
