import type { CollectionConfig, RelationshipFieldSingleValidation, Where } from 'payload'

import { adminOnlyField, isLoggedIn } from '../access'
import { slugify } from '../hooks/slugify'

const MIN_YEAR = 1980
const currentYear = () => new Date().getFullYear()

// Значення в базі — латиницею (стабільні, зручні для фільтрів в URL), підписи в адмінці — українською.
export const FUEL_TYPES = [
  { label: 'Бензин', value: 'petrol' },
  { label: 'Дизель', value: 'diesel' },
  { label: 'Газ/бензин', value: 'lpg-petrol' },
  { label: 'Гібрид', value: 'hybrid' },
  { label: 'Електро', value: 'electric' },
] as const

export const GEARBOXES = [
  { label: 'Механіка', value: 'manual' },
  { label: 'Автомат', value: 'automatic' },
  { label: 'Робот', value: 'robot' },
  { label: 'Варіатор', value: 'cvt' },
] as const

export const DRIVES = [
  { label: 'Передній', value: 'fwd' },
  { label: 'Задній', value: 'rwd' },
  { label: 'Повний', value: 'awd' },
] as const

export const BODY_TYPES = [
  { label: 'Седан', value: 'sedan' },
  { label: 'Універсал', value: 'wagon' },
  { label: 'Хетчбек', value: 'hatchback' },
  { label: 'Кросовер / позашляховик', value: 'suv' },
  { label: 'Мінівен', value: 'minivan' },
  { label: 'Купе', value: 'coupe' },
  { label: 'Кабріолет', value: 'convertible' },
  { label: 'Пікап', value: 'pickup' },
  { label: 'Ліфтбек', value: 'liftback' },
] as const

// VIN: 17 символів, латиниця + цифри, без літер I, O, Q (за стандартом ISO 3779).
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/

// Доступ до приватних полів: читає й змінює лише залогінений адміністратор.
const privateAccess = { read: adminOnlyField, create: adminOnlyField, update: adminOnlyField }

const idOf = (ref: unknown): number | string | undefined =>
  ref && typeof ref === 'object' ? (ref as { id: number | string }).id : (ref as number | string | undefined)

export const Cars: CollectionConfig = {
  slug: 'cars',
  labels: { singular: 'Авто', plural: 'Авто' },
  admin: {
    useAsTitle: 'slug',
    defaultColumns: ['slug', 'status', 'year', 'priceUsd', 'updatedAt'],
    group: 'Каталог',
  },
  access: {
    // Відвідувач сайту бачить лише активні оголошення. Адмін бачить усе (чернетки, неактивні).
    read: ({ req }): boolean | Where => {
      if (req.user) return true
      return { status: { equals: 'active' } }
    },
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  hooks: {
    beforeValidate: [
      ({ data, originalDoc }) => {
        if (!data) return data

        // VIN: прибираємо пробіли й робимо великими літерами.
        if (typeof data.vin === 'string') {
          const vin = data.vin.replace(/\s+/g, '').toUpperCase()
          data.vin = vin === '' ? null : vin
        }

        // Об'єм двигуна: 1 знак після коми (decimal(3,1) з ТЗ).
        if (typeof data.engineVolumeL === 'number') {
          data.engineVolumeL = Math.round(data.engineVolumeL * 10) / 10
        }

        // Для електромобіля об'єм двигуна не має сенсу; для решти — ємність батареї.
        const fuel = data.fuelType ?? originalDoc?.fuelType
        if (fuel === 'electric') data.engineVolumeL = null
        else if (fuel) data.batteryKwh = null

        return data
      },
    ],
    beforeChange: [
      // Життєвий цикл: draft → active → inactive (ТЗ §8). Дати ставимо автоматично.
      ({ data, originalDoc }) => {
        const prev = originalDoc?.status as string | undefined
        const next = (data.status ?? prev) as string | undefined
        if (next === prev && originalDoc) return data

        if (next === 'active') {
          if (!data.publishedAt && !originalDoc?.publishedAt) data.publishedAt = new Date().toISOString()
          data.deactivatedAt = null // відновлення з inactive скасовує відлік 7 днів
        } else if (next === 'inactive') {
          data.deactivatedAt = new Date().toISOString()
        }
        return data
      },
    ],
    afterChange: [
      // slug містить id (audi-a6-2015-123), а id відомий лише після створення — тому ставимо його тут.
      // Пишемо напряму в БД (db.updateOne), щоб не запускати повторно хуки й валідацію.
      async ({ doc, operation, req }) => {
        if (operation !== 'create' && doc.slug) return doc

        const [brand, model] = await Promise.all([
          req.payload.findByID({ collection: 'brands', id: idOf(doc.brand)!, depth: 0, req }),
          req.payload.findByID({ collection: 'models', id: idOf(doc.model)!, depth: 0, req }),
        ])
        const slug = slugify(`${brand.name} ${model.name} ${doc.year} ${doc.id}`)
        await req.payload.db.updateOne({ collection: 'cars', id: doc.id, data: { slug }, req })
        return { ...doc, slug }
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Оголошення',
          fields: [
            {
              name: 'status',
              type: 'select',
              label: 'Статус',
              required: true,
              defaultValue: 'draft',
              index: true,
              options: [
                { label: 'Чернетка', value: 'draft' },
                { label: 'Активне (видно на сайті)', value: 'active' },
                { label: 'Неактивне (продано / знято)', value: 'inactive' },
              ],
              admin: {
                position: 'sidebar',
                description: 'Неактивні авто можна відновити протягом 7 днів, потім їх видалить фонова задача.',
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'brand',
                  type: 'relationship',
                  relationTo: 'brands',
                  label: 'Марка',
                  required: true,
                  index: true,
                },
                {
                  name: 'model',
                  type: 'relationship',
                  relationTo: 'models',
                  label: 'Модель',
                  required: true,
                  index: true,
                  // У випадаючому списку показуємо лише моделі вибраної марки...
                  filterOptions: ({ data }) => {
                    const brandId = idOf(data?.brand)
                    return brandId ? { brand: { equals: brandId } } : true
                  },
                  // ...а на сервері перевіряємо це ще раз (адмінку можна обійти через API).
                  validate: (async (value, { data, req }) => {
                    if (!value) return 'Вкажіть модель'
                    const brandId = idOf((data as { brand?: unknown })?.brand)
                    const model = await req.payload.findByID({
                      collection: 'models',
                      id: idOf(value)!,
                      depth: 0,
                      req,
                    })
                    if (brandId && String(idOf(model.brand)) !== String(brandId)) {
                      return 'Ця модель не належить вибраній марці'
                    }
                    return true
                  }) as RelationshipFieldSingleValidation,
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'year',
                  type: 'number',
                  label: 'Рік випуску',
                  required: true,
                  index: true,
                  validate: (value: number | null | undefined) => {
                    if (value == null) return 'Вкажіть рік випуску'
                    if (!Number.isInteger(value)) return 'Рік має бути цілим числом'
                    if (value < MIN_YEAR || value > currentYear() + 1) {
                      return `Рік має бути від ${MIN_YEAR} до ${currentYear() + 1}`
                    }
                    return true
                  },
                },
                {
                  name: 'priceUsd',
                  type: 'number',
                  label: 'Ціна, $',
                  required: true,
                  min: 0,
                  index: true,
                },
                {
                  name: 'mileageKm',
                  type: 'number',
                  label: 'Пробіг, км',
                  required: true,
                  min: 0,
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'fuelType',
                  type: 'select',
                  label: 'Пальне',
                  required: true,
                  index: true,
                  options: [...FUEL_TYPES],
                },
                {
                  name: 'engineVolumeL',
                  type: 'number',
                  label: "Об'єм двигуна, л",
                  admin: {
                    step: 0.1,
                    condition: (data) => data?.fuelType !== 'electric',
                    description: 'Наприклад, 2.0. Для електромобіля не заповнюється.',
                  },
                  validate: (value: number | null | undefined, { siblingData }: { siblingData: Record<string, unknown> }) => {
                    if (siblingData?.fuelType === 'electric') return true
                    if (value == null) return "Вкажіть об'єм двигуна (для електро — не потрібно)"
                    if (value < 0.1 || value > 9.9) return "Об'єм двигуна має бути від 0.1 до 9.9 л"
                    return true
                  },
                },
                {
                  name: 'batteryKwh',
                  type: 'number',
                  label: 'Батарея, кВт·год',
                  min: 0,
                  admin: {
                    condition: (data) => data?.fuelType === 'electric',
                  },
                  validate: (value: number | null | undefined, { siblingData }: { siblingData: Record<string, unknown> }) => {
                    if (siblingData?.fuelType !== 'electric') return true
                    if (value == null || value <= 0) return 'Для електромобіля вкажіть ємність батареї'
                    return true
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'gearbox', type: 'select', label: 'Коробка', required: true, index: true, options: [...GEARBOXES] },
                { name: 'drive', type: 'select', label: 'Привід', required: true, options: [...DRIVES] },
                { name: 'bodyType', type: 'select', label: 'Кузов', required: true, index: true, options: [...BODY_TYPES] },
              ],
            },
            {
              name: 'vin',
              type: 'text',
              label: 'VIN',
              admin: { description: '17 символів, латиниця й цифри (без I, O, Q). Автоматично великими літерами.' },
              validate: (value: string | null | undefined) => {
                if (!value) return true
                return VIN_RE.test(value) || 'VIN: рівно 17 символів, латиниця й цифри, без літер I, O, Q'
              },
            },
            { name: 'description', type: 'richText', label: 'Опис' },
            {
              name: 'photos',
              type: 'array',
              label: 'Фото',
              labels: { singular: 'Фото', plural: 'Фото' },
              admin: { description: 'Перше фото — головне (показується в каталозі). Порядок можна змінювати перетягуванням.' },
              validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) => {
                const count = Array.isArray(value) ? value.length : 0
                // Для чернетки фото ще можуть бути не завантажені; для активного оголошення потрібне мінімум одне.
                if (siblingData?.status === 'active' && count < 1) return 'Додайте мінімум одне фото перед публікацією'
                return true
              },
              fields: [{ name: 'image', type: 'upload', relationTo: 'media', required: true }],
            },
          ],
        },
        {
          label: 'Власник і внутрішні дані',
          description: 'Ці поля бачить лише адміністратор. У публічне API (REST/GraphQL) вони не потрапляють.',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'ownerName', type: 'text', label: "Ім'я власника", access: privateAccess },
                { name: 'ownerPhone', type: 'text', label: 'Телефон власника', access: privateAccess },
                {
                  name: 'sourceType',
                  type: 'select',
                  label: 'Хто продає',
                  options: [
                    { label: 'Власник', value: 'owner' },
                    { label: 'Перекупник', value: 'dealer' },
                  ],
                  access: privateAccess,
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'minPriceUsd', type: 'number', label: 'Мінімальна ціна, $', min: 0, access: privateAccess },
                {
                  name: 'commission',
                  type: 'number',
                  label: 'Комісія',
                  min: 0,
                  admin: { description: 'Логіку розрахунку комісії ще уточнюємо з власником сайту.' },
                  access: privateAccess,
                },
                { name: 'acceptedAt', type: 'date', label: 'Дата прийому авто', access: privateAccess },
              ],
            },
            {
              name: 'autoRiaUrl',
              type: 'text',
              label: 'Посилання на AUTO.RIA',
              access: privateAccess,
              validate: (value: string | null | undefined) => {
                if (!value) return true
                return /^https?:\/\/\S+$/i.test(value) || 'Вкажіть повне посилання, що починається з https://'
              },
            },
            {
              name: 'internalNotes',
              type: 'textarea',
              label: 'Внутрішні нотатки',
              access: privateAccess,
            },
          ],
        },
      ],
    },
    // Службові поля (бічна панель адмінки). Заповнюються хуками, вручну не редагуються.
    {
      name: 'slug',
      type: 'text',
      label: 'Slug (для URL)',
      unique: true,
      index: true,
      admin: { position: 'sidebar', readOnly: true, description: 'Створюється автоматично, напр. audi-a6-2015-123.' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: 'Опубліковано',
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'deactivatedAt',
      type: 'date',
      label: 'Деактивовано',
      index: true,
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
}
