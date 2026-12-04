import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { initializeTransaction } from '@/lib/paystack'
import { minorUnits, PaymentError } from '@/lib/payments/core'
import { lockPayment } from '@/lib/payments/locking'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth()
    const { id } = await params
    const invoice = await prisma.shippingInvoice.findUniqueOrThrow({ where: { id } })
    const data = await prisma.$transaction(async tx => {
      await lockPayment(tx, `order:${invoice.orderId}`)
      const current = await tx.shippingInvoice.findUniqueOrThrow({ where: { id }, include: { order: { include: { customer: true } } } })
      if (current.order.customerId !== user.id) throw new PaymentError('Unauthorized', 403)
      if (current.status !== 'PENDING' || current.expiresAt < new Date() || current.order.paymentStatus !== 'PAID' || current.order.status === 'CANCELLED') throw new PaymentError('Invoice is not payable')
      if (current.paystackAccessCode) return { authorization_url: `https://checkout.paystack.com/${current.paystackAccessCode}`, reference: current.paystackReference }
      if (current.paystackReference) throw new PaymentError('Existing invoice requires reconciliation')
      const reference = `sh_${randomUUID()}`
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL
      if (!baseUrl) throw new PaymentError('Application URL is not configured', 503)
      const response = await initializeTransaction({ reference, email: current.order.customer.email, amount: minorUnits(current.amount), callback_url: `${new URL(baseUrl).origin}/orders/${current.orderId}?payment=success`, metadata: { type: 'SHIPPING_INVOICE', invoiceId: id, orderId: current.orderId } })
      await tx.shippingInvoice.update({ where: { id }, data: { paystackReference: reference, paystackAccessCode: response.data.access_code } })
      return response.data
    }, { timeout: 20000 })
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
