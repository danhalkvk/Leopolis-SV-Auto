import Link from 'next/link'
import React from 'react'

import type { Car } from '@/payload-types'
import { convertFromUsd, formatMoney, type Currency, type Rates } from '@/lib/currency'
import { carTitle, formatEngine, formatMileage } from '@/lib/format'
import { DRIVE_LABELS, GEARBOX_LABELS } from '@/lib/labels'

import { Photo } from './Photo'

type Props = { car: Car; currency: Currency; rates: Rates | null; eager?: boolean }

export function CarCard({ car, currency, rates, eager }: Props) {
  const brand = typeof car.brand === 'object' ? car.brand.name : ''
  const model = typeof car.model === 'object' ? car.model.name : ''
  const title = carTitle(brand, model, car.year)
  const cover = car.photos?.[0]?.image

  // Основна ціна у вибраній валюті; поруч — гривні (або долари, якщо вибрано гривні). Без курсу — лише USD.
  const main = convertFromUsd(car.priceUsd, currency, rates)
  const mainText = formatMoney(rates ? main : car.priceUsd, rates ? currency : 'USD')
  const secondary =
    rates && currency !== 'UAH'
      ? `≈ ${formatMoney(convertFromUsd(car.priceUsd, 'UAH', rates), 'UAH')}`
      : rates
        ? `≈ ${formatMoney(car.priceUsd, 'USD')}`
        : null

  return (
    <article className="card">
      <Link href={`/avto/${car.slug}`} className="card__link" aria-label={title}>
        <div className="card__media">
          <Photo media={cover} alt={title} sizes="(min-width: 1100px) 280px, (min-width: 700px) 33vw, 100vw" eager={eager} />
          {car.vin ? <span className="badge">VIN {car.vin}</span> : null}
        </div>
        <div className="card__body">
          <h3 className="card__title">{title}</h3>
          <p className="card__price">
            <strong>{mainText}</strong>
            {secondary ? <span className="card__price-alt">{secondary}</span> : null}
          </p>
          <dl className="specs">
            <div>
              <dt>Двигун</dt>
              <dd>{formatEngine(car.fuelType, car.engineVolumeL, car.batteryKwh)}</dd>
            </div>
            <div>
              <dt>КПП</dt>
              <dd>{GEARBOX_LABELS[car.gearbox] ?? car.gearbox}</dd>
            </div>
            <div>
              <dt>Привід</dt>
              <dd>{DRIVE_LABELS[car.drive] ?? car.drive}</dd>
            </div>
            <div>
              <dt>Пробіг</dt>
              <dd>{formatMileage(car.mileageKm)}</dd>
            </div>
          </dl>
        </div>
      </Link>
    </article>
  )
}
