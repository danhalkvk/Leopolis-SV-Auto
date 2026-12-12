'use client'

import React from 'react'

type Props = { brands: { slug: string; name: string; count: number }[]; value?: string }

/** Список марок: після вибору форма надсилається сама, щоб одразу підвантажились моделі цієї марки. */
export function BrandSelect({ brands, value }: Props) {
  return (
    <select
      name="brand"
      defaultValue={value ?? ''}
      onChange={(e) => {
        const form = e.currentTarget.form
        if (!form) return
        // Модель іншої марки не підходить — скидаємо її й сторінку.
        form.querySelectorAll<HTMLSelectElement>('select[name="model"]').forEach((s) => (s.value = ''))
        form.querySelectorAll<HTMLInputElement>('input[name="page"]').forEach((i) => i.remove())
        form.requestSubmit()
      }}
    >
      <option value="">Усі марки</option>
      {brands.map((b) => (
        <option key={b.slug} value={b.slug}>
          {b.name} ({b.count})
        </option>
      ))}
    </select>
  )
}
