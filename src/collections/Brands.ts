import type { CollectionConfig } from 'payload'

import { anyone, isLoggedIn } from '../access'
import { slugify } from '../hooks/slugify'

export const Brands: CollectionConfig = {
  slug: 'brands',
  labels: { singular: 'Марка', plural: 'Марки' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug'],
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
      ({ data }) => {
        if (data?.name) {
          data.name = String(data.name).trim()
          data.slug = slugify(data.name)
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Назва', required: true, unique: true },
    {
      name: 'slug',
      type: 'text',
      label: 'Slug (для URL)',
      unique: true,
      index: true,
      admin: { readOnly: true, description: 'Створюється автоматично з назви.' },
    },
  ],
}
