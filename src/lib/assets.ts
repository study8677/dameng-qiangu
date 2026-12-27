import { coverSchema } from './schemas'
import { defaultCover } from './creation'

export function coverUrl(path: string) {
  return import.meta.env.BASE_URL + (coverSchema.safeParse(path).data ?? defaultCover)
}
