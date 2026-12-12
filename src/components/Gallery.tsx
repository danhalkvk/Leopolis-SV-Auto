'use client'

import React, { useEffect, useRef, useState } from 'react'

export type GalleryPhoto = { thumb: string; card: string; full: string; alt: string; width?: number; height?: number }

/**
 * Галерея авто: велике фото, мініатюри (lazy), перегляд на весь екран зі стрілками клавіатури й свайпом.
 * Без бібліотек: повноекранний режим — стандартний <dialog> (Esc закриває, фокус не тікає).
 * На вузьких екранах показуємо 3 мініатюри й плитку «+N фото» (ТЗ §5а).
 */
export function Gallery({ photos, title }: { photos: GalleryPhoto[]; title: string }) {
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const touchX = useRef<number | null>(null)
  const total = photos.length

  const go = (delta: number) => setIndex((i) => (i + delta + total) % total)
  const open = (i: number) => {
    setIndex(i)
    dialog.current?.showModal()
  }

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    const onKey = (e: KeyboardEvent) => {
      if (!el.open) return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total])

  if (!total) return <div className="photo photo--empty gallery__empty" role="img" aria-label="Фото буде додано" />

  const current = photos[index]
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current == null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
  }
  const touch = { onTouchStart: (e: React.TouchEvent) => (touchX.current = e.touches[0].clientX), onTouchEnd }

  return (
    <div className="gallery">
      <div className="gallery__main" {...touch}>
        <button type="button" className="gallery__open" onClick={() => open(index)} aria-label={`Відкрити фото на весь екран (${index + 1} з ${total})`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.card} srcSet={`${current.card} 800w, ${current.full} 1920w`} sizes="(min-width: 921px) 60vw, 100vw" alt={current.alt || title} width={current.width} height={current.height} />
        </button>
        {total > 1 ? (
          <>
            <button type="button" className="gallery__nav gallery__nav--prev" onClick={() => go(-1)} aria-label="Попереднє фото">
              ‹
            </button>
            <button type="button" className="gallery__nav gallery__nav--next" onClick={() => go(1)} aria-label="Наступне фото">
              ›
            </button>
            <span className="gallery__count" aria-live="polite">
              {index + 1} / {total}
            </span>
          </>
        ) : null}
      </div>

      {total > 1 ? (
        <ul className="gallery__thumbs">
          {photos.map((p, i) => (
            <li key={i} className={i === index ? 'is-active' : undefined}>
              <button type="button" onClick={() => setIndex(i)} aria-label={`Фото ${i + 1}`} aria-current={i === index}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumb} alt="" loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
          {total > 3 ? (
            <li className="gallery__more">
              <button type="button" onClick={() => open(3)}>
                +{total - 3} фото
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}

      <dialog ref={dialog} className="lightbox" aria-label={`Фото: ${title}`} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div className="lightbox__inner" {...touch}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.full} alt={current.alt || title} />
          <button type="button" className="lightbox__close" onClick={() => dialog.current?.close()} aria-label="Закрити">
            ×
          </button>
          {total > 1 ? (
            <>
              <button type="button" className="gallery__nav gallery__nav--prev" onClick={() => go(-1)} aria-label="Попереднє фото">
                ‹
              </button>
              <button type="button" className="gallery__nav gallery__nav--next" onClick={() => go(1)} aria-label="Наступне фото">
                ›
              </button>
              <span className="gallery__count">
                {index + 1} / {total}
              </span>
            </>
          ) : null}
        </div>
      </dialog>
    </div>
  )
}
