import { s3Storage } from '@payloadcms/storage-s3'
import type { Plugin } from 'payload'

type Env = Record<string, string | undefined>

/**
 * Сховище фото Cloudflare R2 (S3-сумісне).
 *
 * Вмикається ЛИШЕ коли задані всі змінні R2_* — тоді фото йдуть у R2.
 * Без них (локальна розробка, тести) фото зберігаються у папці /media на диску.
 * Так розробка не вимагає акаунта Cloudflare.
 */
export function storagePlugins(env: Env = process.env): Plugin[] {
  const { R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL } = env
  if (!R2_ACCOUNT_ID || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return []

  return [
    s3Storage({
      collections: {
        media: {
          // Якщо задано публічну адресу бакета (r2.dev або свій домен), віддаємо фото напряму з неї,
          // не навантажуючи наш сервер. Інакше фото проходить через /api/media/file/....
          ...(R2_PUBLIC_URL
            ? {
                generateFileURL: ({ filename, prefix }: { filename: string; prefix?: string }) =>
                  [R2_PUBLIC_URL.replace(/\/+$/, ''), prefix, filename].filter(Boolean).join('/'),
              }
            : {}),
        },
      },
      bucket: R2_BUCKET,
      config: {
        endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        region: 'auto', // для R2 регіон завжди "auto"
        forcePathStyle: true,
        credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
      },
    }),
  ]
}
