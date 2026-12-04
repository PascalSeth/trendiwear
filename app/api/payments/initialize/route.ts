import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { initializeTransaction, toPesewas } from '@/lib/paystack'
import { lockPayment } from '@/lib/payments/locking'
import { PaymentError } from '@/lib/payments/core'

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    const { orderId } = await request.json()
    if (typeof orderId !== 'string') throw new PaymentError('Order ID is required', 400)
    const result = await prisma.$transaction(async tx => {
      await lockPayment(tx, `order:${orderId}`)
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { customer: true } })
      if (order.customerId !== user.id) throw new PaymentError('Unauthorized', 403)
      if (!['PENDING', 'FAILED'].includes(order.paymentStatus) || order.status === 'CANCELLED') throw new PaymentError('Order is not payable')
      if (order.paystackReference && order.paystackAccessCode) return { authorization_url: `https://checkout.paystack.com/${order.paystackAccessCode}`, reference: order.paystackReference, access_code: order.paystackAccessCode }
      const reference = order.paystackReference || `tz_${randomUUID()}`
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL
      if (!baseUrl) throw new PaymentError('Application URL is not configured', 503)
      const response = await initializeTransaction({ email: order.customer.email, amount: toPesewas(order.totalPrice), reference,
        callback_url: `${new URL(baseUrl).origin}/orders/${order.id}/payment-complete`, metadata: { orderId: order.id, customerId: user.id }, channels: ['card', 'mobile_money'] })
      await tx.order.update({ where: { id: orderId }, data: { paystackReference: reference, paystackAccessCode: response.data.access_code, paymentMethod: 'paystack' } })
      return response.data
    }, { timeout: 20000 })
    return NextResponse.json({ success: true, authorizationUrl: result.authorization_url, reference: result.reference, accessCode: result.access_code })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'payments.initialize' })
    return NextResponse.json({ error: message }, { status })
  }
}
