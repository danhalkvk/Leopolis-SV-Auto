import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'

import { CarCard } from '@/components/CarCard'
import { CatalogFilters } from '@/components/CatalogFilters'
import { getFacets, parseFilters, queryCars, SORTS } from '@/lib/catalog'
import { CURRENCIES } from '@/lib/currency'
import { getPayloadClient, getRates } from '@/lib/data'
import { withParams } from '@/lib/url'

export const metadata: Metadata = { title: 'Авто в наявності' }

type SearchParams = Record<string, string | string[] | undefined>

export default async function CatalogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const payload = await getPayloadClient()
  const rates = await getRates()
  // Без курсу НБУ показуємо лише USD, щоб не вигадувати ціни.
  const filters = parseFilters(rates ? params : { ...params, cur: 'USD' })

  const [result, facets] = await Promise.all([queryCars(payload, filters, rates), getFacets(payload, filters.brand)])
  const page = result.page ?? 1
  const link = (changes: Record<string, string | undefined>) => `/avto${withParams(params, changes)}`

  return (
    <div className="container section catalog">
      <div className="catalog__top">
        <h1>Авто в наявності</h1>
        <p className="muted">
          {result.totalDocs} {pluralCars(result.totalDocs)}
        </p>
      </div>

      <div className="toolbar">
        <div className="sort">
          <span className="muted">Сортування:</span>
          {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((key) => (
            <Link key={key} href={link({ sort: key, page: undefined })} aria-current={filters.sort === key ? 'true' : undefined}>
              {SORTS[key].label}
            </Link>
          ))}
        </div>
        {rates ? (
          <div className="currency" aria-label="Валюта">
            {CURRENCIES.map((c) => (
              <Link key={c} href={link({ cur: c, price_from: undefined, price_to: undefined, page: undefined })} aria-current={filters.currency === c ? 'true' : undefined}>
                {c}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <div className="catalog__layout">
        <CatalogFilters filters={filters} facets={facets} total={result.totalDocs} />
        <div>
          {result.docs.length ? (
            <div className="grid grid--catalog">
              {result.docs.map((car, i) => (
                <CarCard key={car.id} car={car} currency={filters.currency} rates={rates} eager={i < 3} />
              ))}
            </div>
          ) : (
            <p className="empty">
              За вашими фільтрами авто не знайдено. <Link href={`/avto?cur=${filters.currency}`}>Скинути фільтри</Link>
            </p>
          )}

          {result.totalPages > 1 ? (
            <nav className="pager" aria-label="Сторінки">
              {page > 1 ? <Link href={link({ page: String(page - 1) })}>← Назад</Link> : <span />}
              <span className="muted">
                {page} з {result.totalPages}
              </span>
              {page < result.totalPages ? <Link href={link({ page: String(page + 1) })}>Далі →</Link> : <span />}
            </nav>
          ) : null}
          {rates ? <p className="muted note">Курс НБУ на {rates.date}. Ціни в EUR і ₴ орієнтовні.</p> : null}
        </div>
      </div>
    </div>
  )
}

// 1 авто, 2–4 авто, 5+ авто — для української форма однакова («авто» не змінюється).
function pluralCars(_n: number) {
  return 'авто'
}
