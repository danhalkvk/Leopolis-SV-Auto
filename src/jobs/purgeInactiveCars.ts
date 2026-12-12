import type { Payload } from 'payload'

export const RETENTION_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

export type PurgeResult = { deletedCars: number; deletedMedia: number; failed: number }

const idOf = (ref: unknown): number | string | undefined =>
  ref && typeof ref === 'object' ? (ref as { id: number | string }).id : (ref as number | string | undefined)

/**
 * Назавжди видаляє авто, які неактивні довше за RETENTION_DAYS (7) днів, разом з їхніми фото.
 *
 * Правила (ТЗ §8):
 *  - чіпаємо лише status = inactive і deactivatedAt старіше 7 днів; відновлене авто (active) не чіпаємо;
 *  - фото видаляємо, лише якщо їх більше не використовує жодне інше авто чи сторінка «Про нас»
 *    (одне фото може бути прикріплене до кількох записів);
 *  - помилка на одному авто не зупиняє решту — вона логується й рахується в `failed`.
 *
 * `now` можна підставити в тестах, щоб «перемотати» час.
 */
export async function purgeInactiveCars(
  payload: Payload,
  { now = new Date(), retentionDays = RETENTION_DAYS }: { now?: Date; retentionDays?: number } = {},
): Promise<PurgeResult> {
  const cutoff = new Date(now.getTime() - retentionDays * DAY_MS).toISOString()
  const result: PurgeResult = { deletedCars: 0, deletedMedia: 0, failed: 0 }

  const expired = await payload.find({
    collection: 'cars',
    where: { and: [{ status: { equals: 'inactive' } }, { deactivatedAt: { less_than_equal: cutoff } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })

  const about = await payload.findGlobal({ slug: 'about', depth: 0, overrideAccess: true })
  const aboutPhotoId = idOf(about.photo)

  for (const car of expired.docs) {
    try {
      const mediaIds = [...new Set((car.photos ?? []).map((p) => idOf(p.image)).filter((v) => v != null))] as (
        | number
        | string
      )[]

      await payload.delete({ collection: 'cars', id: car.id, overrideAccess: true })
      result.deletedCars++

      for (const mediaId of mediaIds) {
        if (String(mediaId) === String(aboutPhotoId)) continue
        const stillUsed = await payload.count({
          collection: 'cars',
          where: { 'photos.image': { equals: mediaId } },
          overrideAccess: true,
        })
        if (stillUsed.totalDocs > 0) continue
        try {
          await payload.delete({ collection: 'media', id: mediaId, overrideAccess: true })
          result.deletedMedia++
        } catch (err) {
          result.failed++
          payload.logger.error({ err, mediaId }, 'purge-inactive-cars: не вдалося видалити фото')
        }
      }
    } catch (err) {
      result.failed++
      payload.logger.error({ err, carId: car.id }, 'purge-inactive-cars: не вдалося видалити авто')
    }
  }

  return result
}
