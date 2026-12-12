'use client'

import React, { useRef, useState } from 'react'

/** Кнопка «скопіювати текст» (напр. VIN): після кліку на 2,5 с показує «Скопійовано». */
export function CopyButton({ text, label, doneLabel = 'Скопійовано' }: { text: string; label: string; doneLabel?: string }) {
  const [done, setDone] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      return
    }
    setDone(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(false), 2500)
  }

  return (
    <button type="button" className="btn btn--ghost btn--small" onClick={copy}>
      <span aria-live="polite">{done ? doneLabel : label}</span>
    </button>
  )
}
