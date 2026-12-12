import type { Car } from '@/payload-types'

import { BODY_LABELS, DRIVE_LABELS, FUEL_LABELS, GEARBOX_LABELS } from './labels'
import { formatMoney } from './currency'
import { formatEngine, formatMileage } from './format'

/** Адреса сайту для абсолютних посилань (Open Graph, schema.org). На сервері задається SITE_URL. */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  return (env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '')
}

/** Короткий опис для <meta name="description"> і Open Graph. */
export function carDescription(title: string, car: Pick<Car, 'priceUsd' | 'mileageKm' | 'fuelType' | 'engineVolumeL' | 'batteryKwh' | 'gearbox' | 'drive'>): string {
  const parts = [
    `${title} за ${formatMoney(car.priceUsd, 'USD')}`,
    `пробіг ${formatMileage(car.mileageKm)}`,
    formatEngine(car.fuelType, car.engineVolumeL, car.batteryKwh).toLowerCase(),
    (GEARBOX_LABELS[car.gearbox] ?? car.gearbox).toLowerCase(),
    `привід ${(DRIVE_LABELS[car.drive] ?? car.drive).toLowerCase()}`,
  ]
  return `${parts.join(', ')}. Автомайданчик у Львові.`
}

type JsonLdInput = {
  title: string
  brand: string
  model: string
  url: string
  images: string[]
  car: Pick<Car, 'year' | 'priceUsd' | 'mileageKm' | 'fuelType' | 'gearbox' | 'drive' | 'bodyType' | 'vin'>
}

/** schema.org `Car`; `vehicleIdentificationNumber` лише якщо VIN заповнений (ТЗ §7). */
export function carJsonLd({ title, brand, model, url, images, car }: JsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Car',
    name: title,
    brand: { '@type': 'Brand', name: brand },
    model,
    url,
    ...(images.length ? { image: images } : {}),
    ...(car.vin ? { vehicleIdentificationNumber: car.vin } : {}),
    modelDate: String(car.year),
    vehicleModelDate: String(car.year),
    mileageFromOdometer: { '@type': 'QuantitativeValue', value: car.mileageKm, unitCode: 'KMT' },
    fuelType: FUEL_LABELS[car.fuelType] ?? car.fuelType,
    vehicleTransmission: GEARBOX_LABELS[car.gearbox] ?? car.gearbox,
    driveWheelConfiguration: DRIVE_LABELS[car.drive] ?? car.drive,
    bodyType: BODY_LABELS[car.bodyType] ?? car.bodyType,
    offers: {
      '@type': 'Offer',
      price: car.priceUsd,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url,
    },
  }
}

/** JSON для вставки в <script type="application/ld+json">: «<» екранується, щоб текст не міг закрити тег. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
