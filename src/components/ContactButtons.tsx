import React from 'react'

import { inquiryText, telLink, telegramLink, viberLink, whatsappLink } from '@/lib/contacts'

type Settings = { phone: string; viber?: string | null; telegram?: string | null; whatsapp?: string | null }

/** Посилання на зв'язок із готовим текстом (ТЗ §7). Месенджери без заповненого контакту не показуються. */
export function contactLinks(s: Settings, title: string, pageUrl: string) {
  const text = inquiryText(title, pageUrl)
  return [
    { key: 'tel', label: 'Подзвонити', href: telLink(s.phone) },
    { key: 'viber', label: 'Viber', href: viberLink(s.viber) },
    { key: 'telegram', label: 'Telegram', href: telegramLink(s.telegram, text) },
    { key: 'whatsapp', label: 'WhatsApp', href: whatsappLink(s.whatsapp, text) },
  ].filter((l): l is { key: string; label: string; href: string } => Boolean(l.href))
}

type Props = { settings: Settings; title: string; pageUrl: string }

/** Блок контактів у бічній колонці: великий дзвінок + месенджери. */
export function ContactButtons({ settings, title, pageUrl }: Props) {
  const links = contactLinks(settings, title, pageUrl)
  const [call, ...messengers] = links
  return (
    <div className="contacts">
      <a className="btn btn--red" href={call.href}>
        Подзвонити: {settings.phone}
      </a>
      {messengers.length ? (
        <div className="contacts__messengers">
          {messengers.map((l) => (
            <a key={l.key} className="btn btn--ghost" href={l.href} target={l.key === 'viber' ? undefined : '_blank'} rel="noopener noreferrer">
              {l.label}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** Закріплена панель знизу на екранах ≤ 920 px: Дзвінок / Viber / Telegram / WhatsApp. */
export function MobileContactBar({ settings, title, pageUrl }: Props) {
  const links = contactLinks(settings, title, pageUrl)
  return (
    <nav className="contact-bar" aria-label="Зв'язок з нами">
      {links.map((l) => (
        <a key={l.key} href={l.href} className={l.key === 'tel' ? 'contact-bar__call' : undefined} target={l.key === 'tel' || l.key === 'viber' ? undefined : '_blank'} rel="noopener noreferrer">
          {l.label}
        </a>
      ))}
    </nav>
  )
}
