export type MemberRsvp = {
  confirmed: boolean | null
  shoe_size: string
  age_range: string
}

export type RsvpSaveBody = {
  guestId: string
  confirmed: boolean
  shoe_size: string | null
  age_range: string | null
}

/**
 * Payload posted to /api/rsvp. A selected size stays a stored code such as
 * BR35 or EU33. An empty selection is sent as null.
 */
export function buildRsvpSaveBody(guestId: string, data: MemberRsvp): RsvpSaveBody | null {
  if (data.confirmed === null) return null
  return {
    guestId,
    confirmed: data.confirmed,
    shoe_size: data.shoe_size || null,
    age_range: data.age_range || null,
  }
}

/**
 * RSVP auto-save used to fire overlapping POSTs. Confirming attendance queued a
 * write with shoe_size null; picking a size queued a second write. If the first
 * request finished last, it upserted shoe_size back to null. Saves for one guest
 * now run one after another so the later size write is the one that remains.
 */
export function createGuestSaveQueue() {
  const tails = new Map<string, Promise<void>>()

  return function enqueueGuestSave(guestId: string, task: () => Promise<void>) {
    const previous = tails.get(guestId) ?? Promise.resolve()
    const next = previous.catch(() => {}).then(task)
    tails.set(guestId, next.catch(() => {}))
    return next
  }
}
