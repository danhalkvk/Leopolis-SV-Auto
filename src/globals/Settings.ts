import type { GlobalConfig } from 'payload'

import { anyone, isLoggedIn } from '../access'

// Контакти й налаштування сайту, які власник змінює в адмінці без розробника.
// Телефони й месенджери — поки заглушки: реальні дані потрібно отримати від власника.
export const Settings: GlobalConfig = {
  slug: 'settings',
  label: 'Налаштування сайту',
  access: { read: anyone, update: isLoggedIn },
  fields: [
    {
      type: 'collapsible',
      label: 'Контакти',
      fields: [
        { name: 'phone', type: 'text', label: 'Телефон', defaultValue: '+380 00 000 00 00' },
        { name: 'viber', type: 'text', label: 'Viber (номер або посилання)' },
        { name: 'telegram', type: 'text', label: 'Telegram (@імʼя або посилання)' },
        { name: 'whatsapp', type: 'text', label: 'WhatsApp (номер або посилання)' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Адреса та карта',
      fields: [
        { name: 'address', type: 'text', label: 'Адреса', defaultValue: 'м. Львів' },
        {
          type: 'row',
          fields: [
            { name: 'latitude', type: 'number', label: 'Широта', defaultValue: 49.771944, min: -90, max: 90 },
            { name: 'longitude', type: 'number', label: 'Довгота', defaultValue: 24.0255, min: -180, max: 180 },
          ],
        },
      ],
    },
    {
      name: 'schedule',
      type: 'array',
      label: 'Графік роботи',
      labels: { singular: 'Рядок графіка', plural: 'Рядки графіка' },
      admin: { description: 'Наприклад: «Пн–Сб» — «09:00–18:00», «Нд» — «вихідний». Вихідні дні уточнюємо з власником.' },
      fields: [
        { name: 'days', type: 'text', label: 'Дні', required: true },
        { name: 'hours', type: 'text', label: 'Години', required: true },
      ],
    },
    {
      type: 'collapsible',
      label: 'Соцмережі',
      fields: [
        { name: 'instagram', type: 'text', label: 'Instagram (посилання)' },
        { name: 'facebook', type: 'text', label: 'Facebook (посилання)' },
        { name: 'youtube', type: 'text', label: 'YouTube (посилання)' },
      ],
    },
  ],
}
