import type { User } from '../auth/types'

export function curriculaText(user: User): string {
  return user.curricula.map((c) => c.name).join(', ')
}
