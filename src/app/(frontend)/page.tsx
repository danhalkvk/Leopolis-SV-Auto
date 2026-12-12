import Link from 'next/link'
import React from 'react'

import { CarCard } from '@/components/CarCard'
import { SITE } from '@/content/site'
import { getFacets, parseFilters, queryCars } from '@/lib/catalog'
import { getPayloadClient, getRates } from '@/lib/data'

export default async function HomePage() {
  const payload = await getPayloadClient()
  const [rates, facets] = await Promise.all([getRates(), getFacets(await getPayloadClient())])
  const filters = parseFilters({})
  const latest = await queryCars(payload, filters, rates, 8)
  const hero = SITE.hero

  return (
    <>
      <section className="hero">
        <div className="container hero__grid">
          <div>
            <h1>{hero.title}</h1>
            <p className="hero__sub">{hero.subtitle}</p>
            <form method="get" action="/avto" className="quick-search">
              <select name="brand" defaultValue="" aria-label="Марка">
                <option value="">Усі марки</option>
                {facets.brands.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name} ({b.count})
                  </option>
                ))}
              </select>
              <input type="number" name="price_to" inputMode="numeric" min={0} placeholder="Ціна до, $" aria-label="Ціна до, $" />
              <button type="submit" className="btn btn--red">
                Знайти авто
              </button>
            </form>
          </div>
          {hero.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="hero__photo" src={hero.photo.src} alt={hero.photo.alt} />
          ) : (
            <div className="hero__photo hero__photo--empty" role="img" aria-label="Фото майданчика буде додано" />
          )}
        </div>
      </section>

      <section className="container section">
        <div className="section__head">
          <h2>Нові надходження</h2>
          <Link href="/avto">Усі авто →</Link>
        </div>
        {latest.docs.length ? (
          <div className="grid">
            {latest.docs.map((car, i) => (
              <CarCard key={car.id} car={car} currency="USD" rates={rates} eager={i < 4} />
            ))}
          </div>
        ) : (
          <p className="empty">Поки що в наявності немає авто. Зазирніть пізніше.</p>
        )}
      </section>

      {SITE.about ? (
        <section className="container section" id="about">
          <h2>{SITE.about.title}</h2>
          <p>{SITE.about.intro}</p>
        </section>
      ) : null}
    </>
  )
}
