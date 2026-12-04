import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { processCharge } from '@/lib/payments/charges'
import { recoverRefund } from '@/lib/payments/refunds'
import { mapErrorToResponse } from '@/lib/api-utils'

export async function GET() {
  try {
    const user = await requireAuth()
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const [refunds, missingEscrow, disputed] = await Promise.all([
      prisma.paymentRefund.findMany({ where: { status: { not: 'PROCESSED' } }, take: 100, orderBy: { createdAt: 'asc' } }),
      prisma.order.findMany({ where: { paymentStatus: 'PAID', paymentEscrows: { none: {} } }, select: { id: true, paystackReference: true, totalPrice: true }, take: 100 }),
      prisma.paymentEscrow.findMany({ where: { status: 'DISPUTED' }, take: 100 }),
    ])
    return NextResponse.json({ refunds, missingEscrow, disputed })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const { reference, refundId } = await request.json()
    if (typeof refundId === 'string') await recoverRefund(refundId)
    else if (typeof reference === 'string') await processCharge(reference)
    else return NextResponse.json({ error: 'reference or refundId is required' }, { status: 400 })
    return NextResponse.json({ success: true })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
