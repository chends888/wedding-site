export type GuestSex = 'female' | 'male'

export function parseGuestSex(value: unknown): GuestSex | null {
  if (value === 'female' || value === 'male') return value
  return null
}
