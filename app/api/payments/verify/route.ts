import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { verifyTransaction } from '@/lib/paystack'
import { processCharge } from '@/lib/payments/charges'

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()
    const reference = request.nextUrl.searchParams.get('reference')
    if (!reference) return NextResponse.json({ error: 'Payment reference is required' }, { status: 400 })
    const order = await prisma.order.findFirst({ where: { OR: [{ paystackReference: reference }, { deliveryPaystackReference: reference }] } })
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    if (order.customerId !== user.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    const result = await verifyTransaction(reference)
    if (result.data.status !== 'success') return NextResponse.json({ success: false, status: result.data.status, message: 'Payment has not been confirmed' })
    await processCharge(reference, result.data)
    const updated = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    const refund = updated.status === 'CANCELLED' ? await prisma.paymentRefund.findUnique({ where: { paymentReference: reference } }) : null
    return NextResponse.json({ success: true, status: refund ? refund.status === 'PROCESSED' ? 'refunded' : 'refund_pending' : 'success', message: refund ? 'This order could not be fulfilled. Your payment is being refunded.' : 'Payment confirmed.', order: updated })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'payments.verify' })
    return NextResponse.json({ error: message }, { status })
  }
}
