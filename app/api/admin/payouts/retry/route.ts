import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { reconcilePayout, submitPayout } from '@/lib/payments/payouts'

export async function GET() {
  try {
    const user = await requireAuth()
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    const payouts = await prisma.payoutRequest.findMany({ where: { status: { in: ['FAILED', 'PROCESSING', 'PENDING'] } },
      include: { professional: { select: { id: true, businessName: true, user: { select: { id: true, email: true, name: true } } } } },
      orderBy: { createdAt: 'desc' }, take: 100 })
    return NextResponse.json({ payouts })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    const { payoutId, action } = await request.json()
    if (typeof payoutId !== 'string' || !['RECONCILE', 'RETRY', 'MARK_PAID', 'REFUND_WALLET'].includes(action)) return NextResponse.json({ error: 'Valid payoutId and action are required' }, { status: 400 })
    // Legacy UI actions now verify the provider; neither can invent a paid status or wallet credit.
    if (action === 'RETRY') await submitPayout(payoutId)
    const payout = await reconcilePayout(payoutId, action === 'RETRY')
    return NextResponse.json({ success: true, payout, message: `Paystack status reconciled: ${payout.status}` })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'admin-payout-reconcile' })
    return NextResponse.json({ error: message }, { status })
  }
}
