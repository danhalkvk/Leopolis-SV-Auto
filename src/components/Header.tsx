import Link from 'next/link'
import React from 'react'

import { SITE } from '@/content/site'
import { getSettings } from '@/lib/data'

import { CopyPhoneButton } from './CopyPhoneButton'

// Пункти меню ведуть лише на сторінки, які вже існують; «Про нас» і «Контакти» додамо з їхніми текстами.
const NAV = [
  { href: '/avto', label: 'Авто в наявності' },
  { href: '/prodaty-avto', label: 'Продати авто' },
]

export async function Header() {
  const settings = await getSettings()
  return (
    <header className="site-header">
      <div className="container site-header__row">
        <Link href="/" className="logo">
          {/* TODO: замінити на логотип, коли власник надасть файл */}
          {SITE.name}
        </Link>
        <nav aria-label="Основне меню" className="nav">
          {NAV.map((i) => (
            <Link key={i.href} href={i.href}>
              {i.label}
            </Link>
          ))}
        </nav>
        <CopyPhoneButton phone={settings.phone} />
      </div>
    </header>
  )
}
