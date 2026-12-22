'use client'

import { useState, useRef } from 'react'
import { parseGuestSex, type GuestSex } from '@/lib/guest-sex'
import { brShoeSizeLabel, compareShoeSizeCounts, summarizeShoeSizes, type ShoeSizeSortColumn } from '@/lib/shoe-sizes'

type Guest = {
  id: string
  name: string
  phone: string | null
  family_id: string | null
  is_child: boolean
  sex: GuestSex | null
}

type Rsvp = {
  guest_id: string
  confirmed: boolean
  shoe_size: string | null
  age_range: string | null
  updated_at: string
}

type Row = {
  id: string
  name: string
  phone: string
  family: string
  confirmed: string
  sex: GuestSex | null
  is_child: boolean
  shoe_size: string | null
  age_range: string | null
  updated_at: string
}

export default function AdminPage() {
  const [password, setPassword] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [sexError, setSexError] = useState('')
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [savingSexId, setSavingSexId] = useState<string | null>(null)
  const [sortCol, setSortCol] = useState<keyof Row>('name')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [sizeSortCol, setSizeSortCol] = useState<ShoeSizeSortColumn>('size')
  const [sizeSortDir, setSizeSortDir] = useState<'asc' | 'desc'>('asc')
  const passwordRef = useRef<HTMLInputElement>(null)

  function toggleSort(col: keyof Row) {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortCol(col)
      setSortDir('asc')
    }
  }

  function toggleSizeSort(col: ShoeSizeSortColumn) {
    if (sizeSortCol === col) {
      setSizeSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSizeSortCol(col)
      setSizeSortDir('asc')
    }
  }

  const sortedRows = [...rows].sort((a, b) => {
    const valA = String(a[sortCol] ?? '').toLowerCase()
    const valB = String(b[sortCol] ?? '').toLowerCase()
    if (valA < valB) return sortDir === 'asc' ? -1 : 1
    if (valA > valB) return sortDir === 'asc' ? 1 : -1
    return 0
  })

  async function handleLoad() {
    setLoading(true)
    setError('')

    const actualPassword = passwordRef.current?.value || password
    const res = await fetch(`/api/admin?password=${encodeURIComponent(actualPassword)}`)
    const data = await res.json()

    if (!res.ok) {
      setError('Wrong password')
      setLoading(false)
      return
    }

    const guests: Guest[] = data.guests
    const rsvps: Rsvp[] = data.rsvps
    const families: { id: string; name: string }[] = data.families

    const familyMap: Record<string, string> = {}
    for (const f of families) {
      familyMap[f.id] = f.name
    }

    const processed: Row[] = guests.map((g: Guest) => {
      const rsvp = rsvps.find((r: Rsvp) => r.guest_id === g.id)
      return {
        id: g.id,
        name: g.name,
        phone: g.phone || '-',
        family: g.family_id ? (familyMap[g.family_id] || '-') : '-',
        confirmed: rsvp === undefined ? 'Pending' : rsvp.confirmed ? 'Yes' : 'No',
        sex: parseGuestSex(g.sex),
        is_child: Boolean(g.is_child),
        shoe_size: rsvp?.shoe_size || null,
        age_range: rsvp?.age_range || null,
        updated_at: rsvp?.updated_at ? new Date(rsvp.updated_at).toLocaleDateString() : '-',
      }
    })

    setAdminPassword(actualPassword)
    setRows(processed)
    setLoaded(true)
    setLoading(false)
  }

  async function updateSex(guestId: string, value: string) {
    const sex = value === '' ? null : parseGuestSex(value)
    if (value !== '' && sex === null) return

    setSavingSexId(guestId)
    setSexError('')
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPassword, guestId, sex }),
    })

    if (!res.ok) {
      setSexError('Could not save sex')
      setSavingSexId(null)
      return
    }

    setRows((prev) => prev.map((row) => (row.id === guestId ? { ...row, sex } : row)))
    setSavingSexId(null)
  }

  function exportCsv() {
    const headers = ['Name', 'Phone', 'Family', 'Confirmed', 'Sex', 'Shoe Size', 'Updated at']
    const csvRows = [headers, ...rows.map((r) => [r.name, r.phone, r.family, r.confirmed, r.sex || '-', r.shoe_size ? brShoeSizeLabel(r.shoe_size) : '-', r.updated_at])]
    const csv = csvRows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'rsvp.csv'
    a.click()
  }

  const confirmed = rows.filter((r) => r.confirmed === 'Yes').length
  const declined = rows.filter((r) => r.confirmed === 'No').length
  const pending = rows.filter((r) => r.confirmed === 'Pending').length
  const sizeRows = summarizeShoeSizes(
    rows
      .filter((r) => r.confirmed === 'Yes' && r.shoe_size)
      .map((r) => ({ shoe_size: r.shoe_size!, is_child: r.is_child, sex: r.sex })),
  )
  const sortedSizes = [...sizeRows].sort((a, b) =>
    compareShoeSizeCounts(a, b, sizeSortCol, sizeSortDir),
  )
  const sizeTotals = sortedSizes.reduce(
    (acc, row) => ({
      child: acc.child + row.child,
      female: acc.female + row.female,
      male: acc.male + row.male,
      total: acc.total + row.total,
    }),
    { child: 0, female: 0, male: 0, total: 0 },
  )

  const AGE_RANGE_LABELS: Record<string, string> = {
    '0-7': '7 or under',
    '8-10': '8–10',
    '11+': '11 or older',
  }

  const ageSummary = rows
    .filter((r) => r.confirmed === 'Yes' && r.age_range)
    .reduce((acc, r) => {
      acc[r.age_range!] = (acc[r.age_range!] || 0) + 1
      return acc
    }, {} as Record<string, number>)

  const sortedAges = ['0-7', '8-10', '11+'].filter((r) => ageSummary[r])

  return (
    <main className="min-h-screen p-6 max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold">Admin</h1>

      {!loaded ? (
        <div className="space-y-3 max-w-sm">
          <input
            ref={passwordRef}
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLoad()}
            autoFocus
            className="w-full border rounded-lg px-4 py-3"
          />
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            onClick={handleLoad}
            disabled={loading}
            className="w-full bg-black text-white rounded-lg px-4 py-3 disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Enter'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-6 text-sm">
            <span className="text-green-600 font-medium">✓ Confirmed: {confirmed}</span>
            <span className="text-red-500 font-medium">✗ Declined: {declined}</span>
            <span className="text-gray-500 font-medium">? Pending: {pending}</span>
          </div>

          <button
            onClick={exportCsv}
            className="border rounded-lg px-4 py-2 text-sm hover:bg-gray-50"
          >
            Export CSV
          </button>
          {sexError && <p className="text-red-500 text-sm">{sexError}</p>}
          {sortedSizes.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Flip-flop size summary (confirmed guests)</h2>
              <div className="overflow-x-auto">
                <table className="text-sm border-collapse">
                  <thead>
                    <tr className="border-b">
                      {([
                        ['size', 'Size'],
                        ['child', 'Child shoes'],
                        ['female', 'Female'],
                        ['male', 'Male'],
                        ['total', 'Total'],
                      ] as [ShoeSizeSortColumn, string][]).map(([col, label]) => (
                        <th
                          key={col}
                          className="text-left py-2 pr-8 cursor-pointer hover:text-gray-400 select-none whitespace-nowrap"
                          onClick={() => toggleSizeSort(col)}
                        >
                          {label}{' '}
                          <span className="inline-block w-3 text-xs">
                            {sizeSortCol === col ? (sizeSortDir === 'asc' ? '↑' : '↓') : ''}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSizes.map((row) => (
                      <tr key={row.code} className="border-b">
                        <td className="py-2 pr-8">{brShoeSizeLabel(row.code)}</td>
                        <td className="py-2 pr-8">{row.child}</td>
                        <td className="py-2 pr-8">{row.female}</td>
                        <td className="py-2 pr-8">{row.male}</td>
                        <td className="py-2">{row.total}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="py-2 pr-8">Total</td>
                      <td className="py-2 pr-8">{sizeTotals.child}</td>
                      <td className="py-2 pr-8">{sizeTotals.female}</td>
                      <td className="py-2 pr-8">{sizeTotals.male}</td>
                      <td className="py-2">{sizeTotals.total}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {sortedAges.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Children by age range (confirmed guests)</h2>
              <table className="text-sm border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 pr-8">Age range</th>
                    <th className="text-left py-2">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedAges.map((range) => (
                    <tr key={range} className="border-b">
                      <td className="py-2 pr-8">{AGE_RANGE_LABELS[range]}</td>
                      <td className="py-2">{ageSummary[range]}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td className="py-2 pr-8">Total</td>
                    <td className="py-2">{sortedAges.reduce((acc, r) => acc + ageSummary[r], 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b">
                  {(['name', 'phone', 'family', 'confirmed', 'sex', 'shoe_size', 'updated_at'] as (keyof Row)[]).map((col) => (
                    <th
                      key={col}
                      className="text-left py-2 pr-4 cursor-pointer hover:text-gray-400 select-none whitespace-nowrap"
                      onClick={() => toggleSort(col)}
                    >
                      {col.charAt(0).toUpperCase() + col.slice(1).replace('_', ' ')}{' '}
                      <span className="inline-block w-3 text-xs">
                        {sortCol === col ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((row) => (
                  <tr key={row.id} className="border-b hover:bg-gray-50">
                    <td className="py-2 pr-4">{row.name}</td>
                    <td className="py-2 pr-4">{row.phone}</td>
                    <td className="py-2 pr-4">{row.family}</td>
                    <td className="py-2 pr-4">
                      <span className={
                        row.confirmed === 'Yes' ? 'text-green-600' :
                        row.confirmed === 'No' ? 'text-red-500' :
                        'text-gray-400'
                      }>
                        {row.confirmed}
                      </span>
                    </td>
                    <td className="py-2 pr-4">
                      <select
                        aria-label={`Sex for ${row.name}`}
                        value={row.sex ?? ''}
                        disabled={savingSexId === row.id}
                        onChange={(e) => updateSex(row.id, e.target.value)}
                        className="border rounded px-2 py-1 bg-white"
                      >
                        <option value="">—</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                      </select>
                    </td>
                    <td className="py-2 pr-4">{row.shoe_size ? brShoeSizeLabel(row.shoe_size) : '-'}</td>
                    <td className="py-2">{row.updated_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  )
}
