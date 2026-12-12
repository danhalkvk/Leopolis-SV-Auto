import Link from 'next/link'
import React from 'react'

import { SITE } from '@/content/site'
import { getSettings } from '@/lib/data'

export async function Footer() {
  const s = await getSettings()
  const lat = s.latitude
  const lng = s.longitude
  const route = lat != null && lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : null
  const socials = [
    { label: 'Instagram', href: s.instagram },
    { label: 'Facebook', href: s.facebook },
    { label: 'YouTube', href: s.youtube },
  ].filter((x) => x.href)

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-logo">{SITE.name}</p>
          {SITE.footer.description ? <p>{SITE.footer.description}</p> : null}
        </div>
        <div>
          <h2 className="footer-title">Контакти</h2>
          <p>
            <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a>
          </p>
          <ul className="footer-list">
            {s.viber ? <li>Viber: {s.viber}</li> : null}
            {s.telegram ? <li>Telegram: {s.telegram}</li> : null}
            {s.whatsapp ? <li>WhatsApp: {s.whatsapp}</li> : null}
          </ul>
        </div>
        <div>
          <h2 className="footer-title">Де нас знайти</h2>
          {s.address ? <p>{s.address}</p> : null}
          {s.schedule?.length ? (
            <ul className="footer-list">
              {s.schedule.map((row, i) => (
                <li key={row.id ?? i}>
                  {row.days}: {row.hours}
                </li>
              ))}
            </ul>
          ) : null}
          {route ? (
            <p>
              <a href={route} target="_blank" rel="noopener noreferrer">
                Прокласти маршрут
              </a>
            </p>
          ) : null}
        </div>
        <div>
          <h2 className="footer-title">Розділи</h2>
          <ul className="footer-list">
            <li>
              <Link href="/avto">Авто в наявності</Link>
            </li>
            <li>
              <Link href="/prodaty-avto">Продати авто</Link>
            </li>
            {socials.map((x) => (
              <li key={x.label}>
                <a href={x.href!} target="_blank" rel="noopener noreferrer">
                  {x.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">© {new Date().getFullYear()} {SITE.name}</div>
    </footer>
  )
}
