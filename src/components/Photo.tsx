import React from 'react'

import type { Media } from '@/payload-types'

type Props = { media: Media | number | string | null | undefined; alt: string; sizes: string; eager?: boolean }

/**
 * Фото авто. Файли вже стиснуті у WebP кількох розмірів (thumb/card/full), тому віддаємо їх через
 * srcset без додаткової обробки Next.js: браузер сам бере підходящий розмір.
 * Якщо фото немає — сіра заглушка.
 */
export function Photo({ media, alt, sizes, eager }: Props) {
  if (!media || typeof media !== 'object' || !media.url) {
    return <div className="photo photo--empty" role="img" aria-label="Фото буде додано" />
  }
  const s = media.sizes
  const srcSet = [
    s?.thumb?.url && s.thumb.width ? `${s.thumb.url} ${s.thumb.width}w` : null,
    s?.card?.url && s.card.width ? `${s.card.url} ${s.card.width}w` : null,
    s?.full?.url && s.full.width ? `${s.full.url} ${s.full.width}w` : null,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="photo"
      src={s?.card?.url ?? media.url}
      srcSet={srcSet || undefined}
      sizes={sizes}
      alt={media.alt || alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  )
}
