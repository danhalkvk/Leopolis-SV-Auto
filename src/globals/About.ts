import type { GlobalConfig } from 'payload'

import { anyone, isLoggedIn } from '../access'

// Сторінка «Про нас»: заголовок, текст і одне фото.
export const About: GlobalConfig = {
  slug: 'about',
  label: 'Про нас',
  access: { read: anyone, update: isLoggedIn },
  fields: [
    { name: 'title', type: 'text', label: 'Заголовок', defaultValue: 'Про нас' },
    { name: 'content', type: 'richText', label: 'Текст' },
    { name: 'photo', type: 'upload', relationTo: 'media', label: 'Фото' },
  ],
}
