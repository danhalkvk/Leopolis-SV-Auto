import type { JobsConfig, TaskConfig } from 'payload'

import { purgeInactiveCars } from './purgeInactiveCars'

const purgeTask: TaskConfig<'purge-inactive-cars'> = {
  slug: 'purge-inactive-cars',
  label: 'Видалення неактивних авто (старших за 7 днів)',
  retries: 1,
  outputSchema: [
    { name: 'deletedCars', type: 'number' },
    { name: 'deletedMedia', type: 'number' },
    { name: 'failed', type: 'number' },
  ],
  // Щодня о 03:00 (за часом сервера) задача ставиться в чергу `daily`.
  schedule: [{ cron: '0 3 * * *', queue: 'daily' }],
  handler: async ({ req }) => {
    const output = await purgeInactiveCars(req.payload)
    req.payload.logger.info(output, 'purge-inactive-cars: готово')
    return { output }
  },
}

/**
 * Фонові задачі. Автозапуск (cron усередині процесу) вмикається лише на сервері з постійно
 * працюючим застосунком (Hetzner + Docker): NODE_ENV=production або JOBS_AUTORUN=true.
 * У розробці й тестах планувальник не стартує; задачу можна запустити вручну.
 */
export const jobs: JobsConfig = {
  tasks: [purgeTask],
  autoRun:
    process.env.JOBS_AUTORUN === 'true' || process.env.NODE_ENV === 'production'
      ? // Раз на 15 хвилин перевіряємо чергу `daily`; сама задача ставиться в чергу за розкладом о 03:00.
        [{ cron: '*/15 * * * *', queue: 'daily' }]
      : [],
}
