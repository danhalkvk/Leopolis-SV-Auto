import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import React from 'react'

import { CarCard } from '@/components/CarCard'
import { ContactButtons, MobileContactBar } from '@/components/ContactButtons'
import { CopyButton } from '@/components/CopyButton'
import { Gallery, type GalleryPhoto } from '@/components/Gallery'
import { LeadForm } from '@/components/LeadForm'
import { convertFromUsd, formatMoney } from '@/lib/currency'
import { getPayloadClient, getRates, getSettings } from '@/lib/data'
import { carTitle, formatEngine, formatMileage } from '@/lib/format'
import { BODY_LABELS, DRIVE_LABELS, GEARBOX_LABELS } from '@/lib/labels'
import { carDescription, carJsonLd, jsonLdString, siteUrl } from '@/lib/seo'
import { findSimilarCars, resolveGoneCarRedirect } from '@/lib/similar'
import type { Car, Media } from '@/payload-types'

type Props = { params: Promise<{ slug: string }> }

async function loadCar(slug: string): Promise<Car | null> {
  const payload = await getPayloadClient()
  // overrideAccess: false — неактивні авто й чернетки для відвідувача «не існують», приватні поля не віддаються.
  const { docs } = await payload.find({
    collection: 'cars',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
    overrideAccess: false,
  })
  return docs[0] ?? null
}

const names = (car: Car) => ({
  brand: typeof car.brand === 'object' ? car.brand.name : '',
  model: typeof car.model === 'object' ? car.model.name : '',
})
const titleOf = (car: Car) => carTitle(names(car).brand, names(car).model, car.year)

const abs = (url: string | null | undefined) => (url ? (url.startsWith('http') ? url : `${siteUrl()}${url}`) : null)

function galleryPhotos(car: Car, title: string): GalleryPhoto[] {
  const out: GalleryPhoto[] = []
  for (const p of car.photos ?? []) {
    const m = typeof p.image === 'object' ? (p.image as Media) : null
    if (!m?.url) continue
    const full = m.sizes?.full?.url ?? m.url
    out.push({
      thumb: m.sizes?.thumb?.url ?? m.sizes?.card?.url ?? full,
      card: m.sizes?.card?.url ?? full,
      full,
      alt: m.alt || title,
      width: m.sizes?.card?.width ?? m.width ?? undefined,
      height: m.sizes?.card?.height ?? m.height ?? undefined,
    })
  }
  return out
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const car = await loadCar(slug)
  if (!car) return { robots: { index: false } }
  const title = titleOf(car)
  const description = carDescription(title, car)
  const url = `${siteUrl()}/avto/${car.slug}`
  const cover = abs(galleryPhotos(car, title)[0]?.full)
  return {
    title: `${title}: ${formatMoney(car.priceUsd, 'USD')}`,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website', ...(cover ? { images: [{ url: cover }] } : {}) },
  }
}

export default async function CarPage({ params }: Props) {
  const { slug } = await params
  const car = await loadCar(slug)
  if (!car) {
    // Авто продане чи видалене: ведемо на каталог його марки (постійний редірект), щоб не втрачати відвідувачів із пошуку.
    const target = await resolveGoneCarRedirect(await getPayloadClient(), slug)
    if (target) permanentRedirect(target)
    notFound()
  }

  const payload = await getPayloadClient()
  const [rates, settings, similar] = await Promise.all([getRates(), getSettings(), findSimilarCars(payload, car)])
  const title = titleOf(car)
  const pageUrl = `${siteUrl()}/avto/${car.slug}`
  const photos = galleryPhotos(car, title)
  const rows: [string, string][] = [
    ['Рік', String(car.year)],
    ['Пробіг', formatMileage(car.mileageKm)],
    ['Двигун', formatEngine(car.fuelType, car.engineVolumeL, car.batteryKwh)],
    ['КПП', GEARBOX_LABELS[car.gearbox] ?? car.gearbox],
    ['Привід', DRIVE_LABELS[car.drive] ?? car.drive],
    ['Кузов', BODY_LABELS[car.bodyType] ?? car.bodyType],
  ]
  if (car.vin) rows.push(['VIN', car.vin])

  const jsonLd = carJsonLd({
    title,
    brand: names(car).brand,
    model: names(car).model,
    url: pageUrl,
    images: photos.map((p) => abs(p.full)!).filter(Boolean),
    car,
  })

  return (
    <div className="container section car car--page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <h1>{title}</h1>
      {car.vin ? (
        <p className="car__vin">
          <span className="muted">VIN {car.vin}</span>
          <CopyButton text={car.vin} label="Скопіювати VIN" />
        </p>
      ) : null}

      <div className="car__layout">
        <Gallery photos={photos} title={title} />
        <aside className="car__side">
          <p className="car__price">
            <strong>{formatMoney(car.priceUsd, 'USD')}</strong>
            {rates ? <span className="card__price-alt">≈ {formatMoney(convertFromUsd(car.priceUsd, 'UAH', rates), 'UAH')}</span> : null}
          </p>
          <table className="spec-table">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ContactButtons settings={settings} title={title} pageUrl={pageUrl} />
        </aside>
      </div>

      {car.description ? (
        <div className="car__desc">
          <RichText data={car.description} />
        </div>
      ) : null}

      <section className="car__lead" id="lead" aria-labelledby="lead-title">
        <h2 id="lead-title">Є питання щодо цього авто?</h2>
        <p className="muted">Залиште номер, і ми зателефонуємо.</p>
        <LeadForm type="question" carId={car.id} turnstileSiteKey={process.env.TURNSTILE_SITE_KEY} />
      </section>

      {similar.length ? (
        <section className="similar" aria-labelledby="similar-title">
          <h2 id="similar-title">Схожі авто</h2>
          <div className="grid">
            {similar.map((c) => (
              <CarCard key={c.id} car={c} currency="USD" rates={rates} />
            ))}
          </div>
        </section>
      ) : null}

      <MobileContactBar settings={settings} title={title} pageUrl={pageUrl} />
    </div>
  )
}
