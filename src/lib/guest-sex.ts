export type GuestSex = 'female' | 'male'

export function parseGuestSex(value: unknown): GuestSex | null {
  if (value === 'female' || value === 'male') return value
  return null
}

export function isGuestSexInput(value: unknown): value is GuestSex | null {
  return value === null || value === 'female' || value === 'male'
}
