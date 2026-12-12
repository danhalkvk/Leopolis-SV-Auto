'use client'

import React, { useRef, useState } from 'react'

/** Червона кнопка з номером: клік копіює номер у буфер обміну (рішення Dan, ТЗ §4). */
export function CopyPhoneButton({ phone }: { phone: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(phone)
    } catch {
      return // немає доступу до буфера (напр. http) — просто нічого не показуємо
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2500)
  }

  return (
    <>
      <button type="button" className="phone-btn" onClick={copy} aria-label={`Скопіювати номер ${phone}`}>
        <span aria-hidden="true">☎</span>
        <span className="phone-btn__text">{phone}</span>
      </button>
      <span className="toast" role="status" aria-live="polite">
        {copied ? 'Номер скопійовано' : ''}
      </span>
    </>
  )
}
