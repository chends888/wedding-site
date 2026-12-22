import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CHILDREN_SIZE_TABLE,
  SIZE_LABELS,
  SIZE_TABLE,
  brShoeSizeLabel,
  compareShoeSizeCounts,
  shoeSizeBucket,
  summarizeShoeSizes,
} from './shoe-sizes.ts'
import { isGuestSexInput, parseGuestSex } from './guest-sex.ts'

function guest(shoe_size, { is_child = false, sex = null } = {}) {
  return { shoe_size, is_child, sex }
}

test('EU33 is shown as Brazilian size BR 33', () => {
  assert.equal(SIZE_LABELS.EU33, 'BR 33')
  assert.equal(brShoeSizeLabel('EU33'), 'BR 33')
  assert.notEqual(brShoeSizeLabel('EU33'), 'EU33')
})

test('the RSVP form offers EU33 as Brazilian 33/34, not an EU label', () => {
  const kids = CHILDREN_SIZE_TABLE.find((size) => size.value === 'EU33')
  assert.ok(kids)
  assert.equal(kids.BR, '33/34')
  assert.doesNotMatch(kids.BR, /EU/)
})

test('every RSVP size code displays as a BR size', () => {
  const codes = [...SIZE_TABLE, ...CHILDREN_SIZE_TABLE].map((size) => size.value)
  assert.ok(codes.includes('EU33'))
  for (const code of codes) {
    const label = brShoeSizeLabel(code)
    assert.match(label, /^BR /)
    assert.doesNotMatch(label, /^(EU|US|CN|AU)/)
  }
})

test('existing admin labels stay the same', () => {
  assert.equal(brShoeSizeLabel('EU17'), 'BR 17')
  assert.equal(brShoeSizeLabel('EU32'), 'BR 32')
  assert.equal(brShoeSizeLabel('BR33'), 'BR 33')
  assert.equal(brShoeSizeLabel('BR45'), 'BR 45')
})

test('unmapped region codes are still forced to BR', () => {
  assert.equal(brShoeSizeLabel('EU34'), 'BR 34')
  assert.equal(brShoeSizeLabel('US10'), 'BR 10')
})

test('values that are not region size codes are left unchanged', () => {
  assert.equal(brShoeSizeLabel('custom'), 'custom')
})

test('only female, male, or empty are accepted as recorded sex', () => {
  assert.equal(parseGuestSex('female'), 'female')
  assert.equal(parseGuestSex('male'), 'male')
  assert.equal(parseGuestSex(null), null)
  assert.equal(parseGuestSex(''), null)
  assert.equal(parseGuestSex('Female'), null)
  assert.equal(parseGuestSex('woman'), null)
  assert.equal(isGuestSexInput(null), true)
  assert.equal(isGuestSexInput('female'), true)
  assert.equal(isGuestSexInput('male'), true)
  assert.equal(isGuestSexInput(''), false)
  assert.equal(isGuestSexInput('other'), false)
})

test('child guests stay in Child shoes even when sex is recorded', () => {
  assert.equal(shoeSizeBucket({ is_child: true, sex: null }), 'child')
  assert.equal(shoeSizeBucket({ is_child: true, sex: 'female' }), 'child')
  assert.equal(shoeSizeBucket({ is_child: true, sex: 'male' }), 'child')
})

test('adults count from recorded sex, not from the size chart', () => {
  assert.equal(shoeSizeBucket({ is_child: false, sex: 'female' }), 'female')
  assert.equal(shoeSizeBucket({ is_child: false, sex: 'male' }), 'male')
  assert.equal(shoeSizeBucket({ is_child: false, sex: null }), null)
})

test('EU33 and BR33 stay separate rows with different buckets', () => {
  const rows = summarizeShoeSizes([
    guest('EU33', { is_child: true }),
    guest('EU33', { is_child: true, sex: 'female' }),
    guest('BR33', { sex: 'female' }),
    guest('BR37', { sex: 'male' }),
    guest('BR43', { sex: 'male' }),
  ])
  const byCode = Object.fromEntries(rows.map((row) => [row.code, row]))

  assert.equal(brShoeSizeLabel('EU33'), 'BR 33')
  assert.equal(brShoeSizeLabel('BR33'), 'BR 33')
  assert.deepEqual(byCode.EU33, { code: 'EU33', child: 2, female: 0, male: 0, total: 2 })
  assert.deepEqual(byCode.BR33, { code: 'BR33', child: 0, female: 1, male: 0, total: 1 })
  assert.deepEqual(byCode.BR37, { code: 'BR37', child: 0, female: 0, male: 1, total: 1 })
  assert.deepEqual(byCode.BR43, { code: 'BR43', child: 0, female: 0, male: 1, total: 1 })
  assert.deepEqual(rows.map((row) => row.code), ['BR33', 'EU33', 'BR37', 'BR43'])
})

test('overlapping adult sizes split by recorded sex', () => {
  const rows = summarizeShoeSizes([
    guest('BR33', { sex: 'female' }),
    guest('BR35', { sex: 'female' }),
    guest('BR37', { sex: 'male' }),
    guest('BR37', { sex: 'female' }),
    guest('BR39', { sex: null }),
    guest('BR41', { sex: 'male' }),
    guest('BR43', { sex: 'male' }),
    guest('EU17', { is_child: true, sex: 'female' }),
  ])
  const byCode = Object.fromEntries(rows.map((row) => [row.code, row]))
  const totals = rows.reduce(
    (acc, row) => ({
      child: acc.child + row.child,
      female: acc.female + row.female,
      male: acc.male + row.male,
      total: acc.total + row.total,
    }),
    { child: 0, female: 0, male: 0, total: 0 },
  )

  assert.deepEqual(byCode.BR35, { code: 'BR35', child: 0, female: 1, male: 0, total: 1 })
  assert.deepEqual(byCode.BR37, { code: 'BR37', child: 0, female: 1, male: 1, total: 2 })
  assert.deepEqual(byCode.BR39, { code: 'BR39', child: 0, female: 0, male: 0, total: 1 })
  assert.deepEqual(byCode.BR33, { code: 'BR33', child: 0, female: 1, male: 0, total: 1 })
  assert.deepEqual(byCode.EU17, { code: 'EU17', child: 1, female: 0, male: 0, total: 1 })
  assert.deepEqual(totals, { child: 1, female: 3, male: 3, total: 8 })
  for (const row of rows) {
    const assigned = row.child + row.female + row.male
    assert.ok(assigned <= row.total)
  }
})

test('a women-only chart size still counts as Male when that sex is recorded', () => {
  const rows = summarizeShoeSizes([guest('BR33', { sex: 'male' })])
  assert.deepEqual(rows, [{ code: 'BR33', child: 0, female: 0, male: 1, total: 1 }])
})

test('size summary columns sort like the other admin columns', () => {
  const rows = summarizeShoeSizes([
    guest('EU17', { is_child: true }),
    guest('BR33', { sex: 'female' }),
    guest('BR37', { sex: 'female' }),
    guest('BR37', { sex: 'male' }),
    guest('BR43', { sex: 'male' }),
  ])

  const byMaleDesc = [...rows].sort((a, b) => compareShoeSizeCounts(a, b, 'male', 'desc'))
  assert.deepEqual(byMaleDesc.map((row) => row.code), ['BR37', 'BR43', 'EU17', 'BR33'])

  const byFemaleAsc = [...rows].sort((a, b) => compareShoeSizeCounts(a, b, 'female', 'asc'))
  assert.deepEqual(byFemaleAsc.map((row) => row.code), ['EU17', 'BR43', 'BR33', 'BR37'])

  const byTotalDesc = [...rows].sort((a, b) => compareShoeSizeCounts(a, b, 'total', 'desc'))
  assert.deepEqual(byTotalDesc.map((row) => row.code), ['BR37', 'EU17', 'BR33', 'BR43'])

  const byChildDesc = [...rows].sort((a, b) => compareShoeSizeCounts(a, b, 'child', 'desc'))
  assert.equal(byChildDesc[0].code, 'EU17')

  const bySizeDesc = [...rows].sort((a, b) => compareShoeSizeCounts(a, b, 'size', 'desc'))
  assert.deepEqual(bySizeDesc.map((row) => brShoeSizeLabel(row.code)), ['BR 43', 'BR 37', 'BR 33', 'BR 17'])
})
