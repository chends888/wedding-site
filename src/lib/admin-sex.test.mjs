import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const adminPage = readFileSync(join(root, 'src/app/admin/page.tsx'), 'utf8')
const adminRoute = readFileSync(join(root, 'src/app/api/admin/route.ts'), 'utf8')
const sexSql = readFileSync(join(root, 'db/add-guests-sex.sql'), 'utf8')

test('admin guest list has no Sex dropdown or other sex control', () => {
  assert.doesNotMatch(adminPage, /<select/)
  assert.doesNotMatch(adminPage, /Sex for /)
  assert.doesNotMatch(adminPage, /updateSex/)
  assert.doesNotMatch(adminPage, /'sex'/)
  assert.match(adminPage, /sex: parseGuestSex\(g\.sex\)/)
  assert.match(adminPage, /sex: r\.sex/)
})

test('admin API reads guests.sex and has no write path for it', () => {
  assert.match(adminRoute, /select\('id, name, phone, family_id, is_child, sex'\)/)
  assert.match(adminRoute, /sex: parseGuestSex\(guest\.sex\)/)
  assert.doesNotMatch(adminRoute, /export async function POST/)
  assert.doesNotMatch(adminRoute, /\.update\(/)
  assert.doesNotMatch(adminRoute, /isGuestSexInput/)
})

test('guests.sex column SQL stays in the repo', () => {
  assert.match(sexSql, /ADD COLUMN IF NOT EXISTS sex text/)
  assert.doesNotMatch(sexSql, /DROP COLUMN/)
})
