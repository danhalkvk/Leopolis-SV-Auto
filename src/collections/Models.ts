import type { CollectionConfig } from 'payload'

import { anyone, isLoggedIn } from '../access'
import { slugify } from '../hooks/slugify'

export const Models: CollectionConfig = {
  slug: 'models',
  labels: { singular: 'Модель', plural: 'Моделі' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'brand', 'slug'],
    group: 'Каталог',
  },
  access: {
    read: anyone,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        if (!data) return data
        const name = data.name ?? originalDoc?.name
        const brandRef = data.brand ?? originalDoc?.brand
        if (name) data.name = String(name).trim()
        if (data.name && brandRef) {
          const brandId = typeof brandRef === 'object' ? brandRef.id : brandRef
          const brand = await req.payload.findByID({
            collection: 'brands',
            id: brandId,
            depth: 0,
            req,
          })
          // slug включає марку, тому "Audi A6" і "BMW A6" (умовно) не конфліктують.
          data.slug = slugify(`${brand.name} ${data.name}`)
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Назва', required: true },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Марка',
      required: true,
      index: true,
    },
    {
      name: 'slug',
      type: 'text',
      label: 'Slug (для URL)',
      unique: true,
      index: true,
      admin: { readOnly: true, description: 'Створюється автоматично з марки та назви.' },
    },
  ],
}
