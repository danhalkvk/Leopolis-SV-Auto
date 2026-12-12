import type { CollectionConfig } from 'payload'

import { anyone, isLoggedIn } from '../access'

// Усі фото конвертуються у WebP (менший розмір → швидший сайт).
// Розміри: thumb — мініатюри, card — картки каталогу, full — повна сторінка авто.
// withoutEnlargement: маленьке фото не розтягується (інакше було б розмите).
const webp = { format: 'webp', options: { quality: 80 } } as const

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Фото', plural: 'Фото й файли' },
  admin: { group: 'Каталог' },
  access: {
    read: anyone,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Опис фото (alt)',
      required: true,
      admin: { description: 'Короткий опис того, що на фото, напр. «Audi A6 2015, вигляд спереду».' },
    },
  ],
  upload: {
    mimeTypes: ['image/*'],
    adminThumbnail: 'thumb',
    // Оригінал теж зберігаємо у WebP, але не більше 1920 px за довшою стороною.
    formatOptions: webp,
    resizeOptions: { width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true },
    imageSizes: [
      { name: 'thumb', width: 400, withoutEnlargement: true, formatOptions: webp },
      { name: 'card', width: 800, withoutEnlargement: true, formatOptions: webp },
      { name: 'full', width: 1920, withoutEnlargement: true, formatOptions: webp },
    ],
  },
}
