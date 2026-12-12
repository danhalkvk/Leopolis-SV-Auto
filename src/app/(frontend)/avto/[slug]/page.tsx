import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import React from 'react'

import { Photo } from '@/components/Photo'
import { convertFromUsd, formatMoney } from '@/lib/currency'
import { getPayloadClient, getRates, getSettings } from '@/lib/data'
import { carTitle, formatEngine, formatMileage } from '@/lib/format'
import { BODY_LABELS, DRIVE_LABELS, GEARBOX_LABELS } from '@/lib/labels'

type Props = { params: Promise<{ slug: string }> }

async function loadCar(slug: string) {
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

const titleOf = (car: NonNullable<Awaited<ReturnType<typeof loadCar>>>) =>
  carTitle(typeof car.brand === 'object' ? car.brand.name : '', typeof car.model === 'object' ? car.model.name : '', car.year)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const car = await loadCar((await params).slug)
  return car ? { title: titleOf(car) } : {}
}

// Тимчасова проста сторінка авто. Повна версія (галерея на весь екран, схожі авто, SEO, редірект
// неактивних, заявки) — етап 5.
export default async function CarPage({ params }: Props) {
  const car = await loadCar((await params).slug)
  if (!car) notFound()

  const [rates, settings] = await Promise.all([getRates(), getSettings()])
  const title = titleOf(car)
  const rows: [string, string][] = [
    ['Рік', String(car.year)],
    ['Пробіг', formatMileage(car.mileageKm)],
    ['Двигун', formatEngine(car.fuelType, car.engineVolumeL, car.batteryKwh)],
    ['КПП', GEARBOX_LABELS[car.gearbox] ?? car.gearbox],
    ['Привід', DRIVE_LABELS[car.drive] ?? car.drive],
    ['Кузов', BODY_LABELS[car.bodyType] ?? car.bodyType],
  ]

  return (
    <div className="container section car">
      <h1>{title}</h1>
      {car.vin ? <p className="muted">VIN {car.vin}</p> : null}

      <div className="car__layout">
        <div className="car__photos">
          {car.photos?.length ? (
            car.photos.map((p, i) => (
              <Photo key={p.id ?? i} media={p.image} alt={title} sizes="(min-width: 920px) 60vw, 100vw" eager={i === 0} />
            ))
          ) : (
            <Photo media={null} alt={title} sizes="100vw" />
          )}
        </div>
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
          <a className="btn btn--red" href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>
            Подзвонити: {settings.phone}
          </a>
        </aside>
      </div>

      {car.description ? (
        <div className="car__desc">
          <RichText data={car.description} />
        </div>
      ) : null}
    </div>
  )
}
