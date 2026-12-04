import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { confirmOrderReceipt } from '@/lib/payments/escrow'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth()
    const { id } = await params
    const { professionalId } = await request.json()
    if (typeof professionalId !== 'string') return NextResponse.json({ error: 'Seller ID is required' }, { status: 400 })
    const result = await confirmOrderReceipt(id, professionalId, user.id)
    return NextResponse.json({ success: true, message: result.alreadyConfirmed ? 'Receipt already confirmed.' : 'Receipt confirmed. Held funds were released to the seller wallet.', data: result })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'confirm-delivery' })
    return NextResponse.json({ error: message }, { status })
  }
}
