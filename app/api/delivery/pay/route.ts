import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { initializeTransaction } from '@/lib/paystack'
import { minorUnits, PaymentError } from '@/lib/payments/core'
import { lockPayment } from '@/lib/payments/locking'

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    const { orderId } = await request.json()
    if (typeof orderId !== 'string') throw new PaymentError('Order ID is required', 400)
    const data = await prisma.$transaction(async tx => {
      await lockPayment(tx, `order:${orderId}`)
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } })
      if (order.customerId !== user.id) throw new PaymentError('Unauthorized', 403)
      if (order.paymentStatus !== 'PAID' || order.status !== 'AWAITING_DELIVERY_PAYMENT' || !order.yangoQuotePrice) throw new PaymentError('No payable delivery quote')
      if (order.deliveryPaystackAccessCode) return { authorization_url: `https://checkout.paystack.com/${order.deliveryPaystackAccessCode}`, reference: order.deliveryPaystackReference }
      if (order.deliveryPaystackReference) throw new PaymentError('Existing delivery payment requires reconciliation')
      const reference = `dl_${randomUUID()}`
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL
      if (!baseUrl) throw new PaymentError('Application URL is not configured', 503)
      const response = await initializeTransaction({ email: user.email, amount: minorUnits(order.yangoQuotePrice), reference, callback_url: `${new URL(baseUrl).origin}/orders/${orderId}/payment-complete`, metadata: { orderId, type: 'DELIVERY_FEE' } })
      await tx.order.update({ where: { id: orderId }, data: { deliveryPaystackReference: reference, deliveryPaystackAccessCode: response.data.access_code } })
      return response.data
    }, { timeout: 20000 })
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
