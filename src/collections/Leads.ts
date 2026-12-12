import type { CollectionConfig } from 'payload'

import { isLoggedIn } from '../access'

// Заявки з форм сайту. Відвідувач створює їх лише через серверну дію сайту (з антиспам-перевірками),
// а не через публічне API: тут create дозволений тільки адміну. Читати й змінювати теж може лише адмін.
export const Leads: CollectionConfig = {
  slug: 'leads',
  labels: { singular: 'Заявка', plural: 'Заявки' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['createdAt', 'type', 'name', 'phone', 'status'],
    description: 'Заявки з форм на сайті. Нова заявка також приходить у Telegram.',
  },
  access: { create: isLoggedIn, read: isLoggedIn, update: isLoggedIn, delete: isLoggedIn },
  fields: [
    {
      name: 'type',
      type: 'select',
      label: 'Тип',
      required: true,
      defaultValue: 'question',
      options: [
        { label: 'Питання щодо авто', value: 'question' },
        { label: 'Продати авто', value: 'sell' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      label: 'Статус',
      required: true,
      defaultValue: 'new',
      index: true,
      options: [
        { label: 'Нова', value: 'new' },
        { label: 'В роботі', value: 'in_progress' },
        { label: 'Закрита', value: 'closed' },
      ],
    },
    { name: 'name', type: 'text', label: 'Імʼя', required: true, maxLength: 80 },
    { name: 'phone', type: 'text', label: 'Телефон', required: true, maxLength: 20 },
    { name: 'car', type: 'relationship', relationTo: 'cars', label: 'Авто (з сайту)' },
    { name: 'message', type: 'textarea', label: 'Повідомлення', maxLength: 2000 },
    {
      name: 'sell',
      type: 'group',
      label: 'Авто, яке хочуть продати',
      admin: { condition: (data) => data?.type === 'sell' },
      fields: [
        { type: 'row', fields: [
          { name: 'brand', type: 'text', label: 'Марка', maxLength: 60 },
          { name: 'model', type: 'text', label: 'Модель', maxLength: 60 },
        ] },
        { type: 'row', fields: [
          { name: 'year', type: 'number', label: 'Рік', min: 1980, max: 2100 },
          { name: 'mileageKm', type: 'number', label: 'Пробіг, км', min: 0 },
          { name: 'priceUsd', type: 'number', label: 'Бажана ціна, $', min: 0 },
        ] },
        { name: 'description', type: 'textarea', label: 'Опис від власника', maxLength: 2000 },
      ],
    },
    { name: 'notes', type: 'textarea', label: 'Нотатки менеджера (лише для себе)' },
  ],
}
