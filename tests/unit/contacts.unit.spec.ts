import { describe, expect, it } from 'vitest'

import { inquiryText, telLink, telegramLink, viberLink, whatsappLink } from '@/lib/contacts'

describe('contacts', () => {
  it('tel: залишає лише цифри та +', () => {
    expect(telLink('+380 50 111-22-33')).toBe('tel:+380501112233')
  })

  it('текст запиту містить назву й посилання', () => {
    expect(inquiryText('Audi A6 2015', 'https://x.ua/avto/audi-a6-2015-1')).toBe('Доброго дня! Цікавить Audi A6 2015\nhttps://x.ua/avto/audi-a6-2015-1')
  })

  it('Telegram: @імʼя, t.me/імʼя, повне посилання, номер', () => {
    const t = 'Привіт'
    expect(telegramLink('@leopolis_auto', t)).toBe(`https://t.me/leopolis_auto?text=${encodeURIComponent(t)}`)
    expect(telegramLink('t.me/leopolis_auto')).toBe('https://t.me/leopolis_auto')
    expect(telegramLink('https://t.me/leopolis_auto', t)).toBe(`https://t.me/leopolis_auto?text=${encodeURIComponent(t)}`)
    expect(telegramLink('050 111 22 33')).toBe('https://t.me/+380501112233')
  })

  it('WhatsApp: різні формати номера дають один і той самий wa.me', () => {
    for (const v of ['+380 50 111 22 33', '050 111 22 33', '380501112233', '(050) 111-22-33']) {
      expect(whatsappLink(v)).toBe('https://wa.me/380501112233')
    }
    expect(whatsappLink('0501112233', 'a b')).toBe('https://wa.me/380501112233?text=a%20b')
  })

  it('Viber: чат з номером у міжнародному форматі', () => {
    expect(viberLink('050 111 22 33')).toBe('viber://chat?number=%2B380501112233')
  })

  it('порожнє або сміттєве значення дає null, а не зламане посилання', () => {
    for (const f of [telegramLink, whatsappLink, viberLink]) {
      expect(f('')).toBeNull()
      expect(f(null)).toBeNull()
      expect(f('   ')).toBeNull()
    }
    expect(whatsappLink('abc')).toBeNull()
    expect(telegramLink('ab')).toBeNull()
  })
})
