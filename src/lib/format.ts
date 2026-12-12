import { FUEL_LABELS } from './labels'

/** Пробіг: ціле число км → «180 тис. км» або «850 км» (ТЗ §5). */
export function formatMileage(km: number): string {
  if (km < 1000) return `${km} км`
  return `${Math.round(km / 1000)} тис. км`
}

/** Двигун: «Бензин 2.0», «Гібрид 2.5», для електро — «Електро 75 кВт·год». */
export function formatEngine(fuelType: string, engineVolumeL?: number | null, batteryKwh?: number | null): string {
  const fuel = FUEL_LABELS[fuelType] ?? fuelType
  if (fuelType === 'electric') return batteryKwh ? `${fuel} ${batteryKwh} кВт·год` : fuel
  return engineVolumeL != null ? `${fuel} ${engineVolumeL.toFixed(1)}` : fuel
}

export const carTitle = (brand: string, model: string, year: number) => `${brand} ${model} ${year}`
