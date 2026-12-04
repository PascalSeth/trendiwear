import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { validWebhook } from '@/lib/payments/signature'
import { holdDisputedPayment } from '@/lib/payments/disputes'
import { processCharge } from '@/lib/payments/charges'
import { reconcilePayout } from '@/lib/payments/payouts'
import { reconcileRefund, recoverRefund } from '@/lib/payments/refunds'

export const runtime = 'nodejs'
export async function POST(request: NextRequest) {
  try {
    const raw = Buffer.from(await request.arrayBuffer())
    if (!validWebhook(raw, request.headers)) return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    const event = JSON.parse(raw.toString('utf8'))
    if (typeof event.event !== 'string' || !event.data) return NextResponse.json({ error: 'Invalid event' }, { status: 400 })
    if (event.event === 'charge.success') {
      await processCharge(event.data.reference)
    } else if (['transfer.success', 'transfer.failed', 'transfer.reversed'].includes(event.event)) {
      const payout = await prisma.payoutRequest.findUnique({ where: { transferReference: event.data.reference } })
      if (payout) await reconcilePayout(payout.id)
    } else if (event.event.startsWith('refund.')) {
      if (event.data.id) await reconcileRefund(String(event.data.id))
      else if (typeof event.data.transaction_reference === 'string') {
        const refund = await prisma.paymentRefund.findUnique({ where: { paymentReference: event.data.transaction_reference } })
        if (refund) await recoverRefund(refund.id)
      }
    } else if (event.event === 'charge.dispute.create') {
      const reference = event.data.transaction?.reference
      if (typeof reference === 'string') await holdDisputedPayment(reference)
    }
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('[paystack-webhook]', error instanceof Error ? error.message : 'Processing failed')
    return NextResponse.json({ error: 'Processing failed; retry required' }, { status: 500 })
  }
}
