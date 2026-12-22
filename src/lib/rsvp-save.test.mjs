import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildRsvpSaveBody, createGuestSaveQueue } from './rsvp-save.ts'

test('selected adult and kids size codes are posted as shoe_size', () => {
  assert.deepEqual(
    buildRsvpSaveBody('guest-1', { confirmed: true, shoe_size: 'BR35', age_range: '' }),
    { guestId: 'guest-1', confirmed: true, shoe_size: 'BR35', age_range: null },
  )
  assert.deepEqual(
    buildRsvpSaveBody('guest-2', { confirmed: true, shoe_size: 'EU33', age_range: '8-10' }),
    { guestId: 'guest-2', confirmed: true, shoe_size: 'EU33', age_range: '8-10' },
  )
  assert.deepEqual(
    buildRsvpSaveBody('guest-3', { confirmed: true, shoe_size: 'BR33', age_range: '' }),
    { guestId: 'guest-3', confirmed: true, shoe_size: 'BR33', age_range: null },
  )
})

test('confirming without a size still posts shoe_size null', () => {
  assert.deepEqual(
    buildRsvpSaveBody('guest-1', { confirmed: true, shoe_size: '', age_range: '' }),
    { guestId: 'guest-1', confirmed: true, shoe_size: null, age_range: null },
  )
})

test('pending RSVPs are not posted', () => {
  assert.equal(
    buildRsvpSaveBody('guest-1', { confirmed: null, shoe_size: 'BR35', age_range: '' }),
    null,
  )
})

test('a slower confirm save cannot overwrite a later shoe size', async () => {
  const store = { shoe_size: null }
  const enqueue = createGuestSaveQueue()

  const confirmSave = enqueue('guest-1', async () => {
    await new Promise((resolve) => setTimeout(resolve, 40))
    store.shoe_size = null
  })
  const sizeSave = enqueue('guest-1', async () => {
    await new Promise((resolve) => setTimeout(resolve, 5))
    store.shoe_size = 'BR35'
  })

  await Promise.all([confirmSave, sizeSave])
  assert.equal(store.shoe_size, 'BR35')
})
