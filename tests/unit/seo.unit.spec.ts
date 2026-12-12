import { describe, expect, it } from 'vitest'

import { carDescription, carJsonLd, jsonLdString, siteUrl } from '@/lib/seo'

const car = { year: 2015, priceUsd: 12500, mileageKm: 180000, fuelType: 'diesel', gearbox: 'automatic', drive: 'awd', bodyType: 'sedan', vin: 'WAUZZZ4G5FN012345' } as const

describe('seo', () => {
  it('siteUrl: без кінцевого слеша, з запасним значенням', () => {
    expect(siteUrl({ SITE_URL: 'https://leoauto.com.ua/' })).toBe('https://leoauto.com.ua')
    expect(siteUrl({})).toBe('http://localhost:3000')
  })

  it('schema.org Car: VIN, ціна, пробіг у км', () => {
    const ld = carJsonLd({ title: 'Audi A6 2015', brand: 'Audi', model: 'A6', url: 'https://x/avto/a', images: ['https://x/1.webp'], car: { ...car } }) as Record<string, unknown>
    expect(ld['@type']).toBe('Car')
    expect(ld.vehicleIdentificationNumber).toBe('WAUZZZ4G5FN012345')
    expect(ld.offers).toMatchObject({ price: 12500, priceCurrency: 'USD' })
    expect(ld.mileageFromOdometer).toMatchObject({ value: 180000, unitCode: 'KMT' })
    expect(ld.image).toEqual(['https://x/1.webp'])
  })

  it('schema.org Car: без VIN і без фото цих ключів немає', () => {
    const ld = carJsonLd({ title: 't', brand: 'b', model: 'm', url: 'u', images: [], car: { ...car, vin: null } }) as Record<string, unknown>
    expect('vehicleIdentificationNumber' in ld).toBe(false)
    expect('image' in ld).toBe(false)
  })

  it('JSON для script не може закрити тег', () => {
    expect(jsonLdString({ a: '</script><b>' })).not.toContain('<')
  })

  it('опис містить ціну, пробіг і двигун', () => {
    const d = carDescription('Audi A6 2015', { ...car, engineVolumeL: 3 })
    expect(d).toContain('Audi A6 2015 за $12')
    expect(d).toContain('180 тис. км')
    expect(d).toContain('дизель 3.0')
  })
})
