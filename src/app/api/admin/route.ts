import { NextRequest, NextResponse } from 'next/server'
import { isGuestSexInput, parseGuestSex } from '@/lib/guest-sex'
import { supabaseAdmin } from '@/lib/supabase'

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function GET(request: NextRequest) {
  const password = request.nextUrl.searchParams.get('password')

  if (password !== ADMIN_PASSWORD) {
    return unauthorized()
  }

  const { data: families, error: familiesError } = await supabaseAdmin
    .from('families')
    .select('id, name')

  if (familiesError) {
    return NextResponse.json({ error: familiesError.message }, { status: 500 })
  }

  const { data: guests, error: guestsError } = await supabaseAdmin
    .from('guests')
    .select('id, name, phone, family_id, is_child, sex')
    .order('name')

  if (guestsError) {
    return NextResponse.json({ error: guestsError.message }, { status: 500 })
  }

  const { data: rsvps, error: rsvpsError } = await supabaseAdmin
    .from('rsvp')
    .select('guest_id, confirmed, shoe_size, age_range, updated_at')

  if (rsvpsError) {
    return NextResponse.json({ error: rsvpsError.message }, { status: 500 })
  }

  return NextResponse.json({
    guests: (guests || []).map((guest) => ({
      ...guest,
      is_child: Boolean(guest.is_child),
      sex: parseGuestSex(guest.sex),
    })),
    rsvps,
    families,
  })
}

export async function POST(request: NextRequest) {
  const { password, guestId, sex } = await request.json()

  if (password !== ADMIN_PASSWORD) {
    return unauthorized()
  }

  if (!guestId || !isGuestSexInput(sex)) {
    return NextResponse.json({ error: 'Invalid data' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('guests')
    .update({ sex })
    .eq('id', guestId)
    .select('id, sex')
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!data) {
    return NextResponse.json({ error: 'Guest not found' }, { status: 404 })
  }

  return NextResponse.json({ ok: true, guest: { id: data.id, sex: parseGuestSex(data.sex) } })
}
