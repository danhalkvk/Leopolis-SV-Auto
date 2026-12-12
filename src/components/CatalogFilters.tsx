import React from 'react'

import type { Filters, Facets } from '@/lib/catalog'
import { BODY_OPTIONS, DRIVE_OPTIONS, FUEL_OPTIONS, GEARBOX_OPTIONS } from '@/lib/labels'

import { BrandSelect } from './BrandSelect'

type Props = { filters: Filters; facets: Facets; total: number }

const checks = (name: string, options: readonly { label: string; value: string }[], selected: string[]) => (
  <fieldset className="field">
    <legend>{name}</legend>
    <div className="checks">
      {options.map((o) => (
        <label key={o.value}>
          <input type="checkbox" name={FIELD[name]} value={o.value} defaultChecked={selected.includes(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  </fieldset>
)
const FIELD: Record<string, string> = { Кузов: 'body', Пальне: 'fuel', КПП: 'gearbox', Привід: 'drive' }

/**
 * Фільтри каталогу. Це звичайна HTML-форма (метод GET): працює й без JavaScript, а вибір потрапляє в адресу,
 * тож пошуком можна ділитися. На вузьких екранах панель відкривається кнопкою «Фільтри» на весь екран.
 */
export function CatalogFilters({ filters: f, facets, total }: Props) {
  const cur = f.currency
  return (
    <>
      <input type="checkbox" id="filters-toggle" className="filters-toggle" />
      <label htmlFor="filters-toggle" className="btn btn--ghost filters-open">
        Фільтри
      </label>
      <form method="get" action="/avto" className="filters" aria-label="Фільтри каталогу">
        <div className="filters__head">
          <strong>Фільтри</strong>
          <label htmlFor="filters-toggle" className="filters-close" aria-label="Закрити">
            ×
          </label>
        </div>
        <input type="hidden" name="sort" value={f.sort} />
        <input type="hidden" name="cur" value={cur} />

        <label className="field">
          <span>Марка</span>
          <BrandSelect brands={facets.brands} value={f.brand} />
        </label>
        <label className="field">
          <span>Модель</span>
          <select name="model" defaultValue={f.model ?? ''} disabled={!f.brand}>
            <option value="">{f.brand ? 'Усі моделі' : 'Спершу виберіть марку'}</option>
            {facets.models.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.name} ({m.count})
              </option>
            ))}
          </select>
        </label>

        <fieldset className="field">
          <legend>Ціна, {cur === 'UAH' ? '₴' : cur === 'EUR' ? '€' : '$'}</legend>
          <div className="range">
            <input type="number" name="price_from" inputMode="numeric" min={0} placeholder="від" defaultValue={f.priceFrom} aria-label="Ціна від" />
            <input type="number" name="price_to" inputMode="numeric" min={0} placeholder="до" defaultValue={f.priceTo} aria-label="Ціна до" />
          </div>
        </fieldset>
        <fieldset className="field">
          <legend>Рік</legend>
          <div className="range">
            <input type="number" name="year_from" inputMode="numeric" min={1980} placeholder="від" defaultValue={f.yearFrom} aria-label="Рік від" />
            <input type="number" name="year_to" inputMode="numeric" min={1980} placeholder="до" defaultValue={f.yearTo} aria-label="Рік до" />
          </div>
        </fieldset>
        <label className="field">
          <span>Пробіг до, тис. км</span>
          <input type="number" name="mileage_to" inputMode="numeric" min={0} placeholder="наприклад, 150" defaultValue={f.mileageToThousand} />
        </label>

        {checks('Кузов', BODY_OPTIONS, f.body)}
        {checks('Пальне', FUEL_OPTIONS, f.fuel)}
        {checks('КПП', GEARBOX_OPTIONS, f.gearbox)}
        {checks('Привід', DRIVE_OPTIONS, f.drive)}

        <div className="filters__actions">
          <button type="submit" className="btn btn--red">
            Показати {total} авто
          </button>
          <a href={`/avto?cur=${cur}`} className="btn btn--ghost">
            Скинути
          </a>
        </div>
      </form>
    </>
  )
}
