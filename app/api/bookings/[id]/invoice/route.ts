import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { initializeTransaction } from '@/lib/paystack'
import { PaymentError, minorUnits } from '@/lib/payments/core'
import { lockPayment } from '@/lib/payments/locking'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth()
    const { id } = await params
    const result = await prisma.$transaction(async tx => {
      await lockPayment(tx, `booking:${id}`)
      const booking = await tx.booking.findUniqueOrThrow({ where: { id }, include: { customer: true } })
      if (booking.professionalId !== user.id) throw new PaymentError('Forbidden', 403)
      if (booking.paymentStatus !== 'PARTIALLY_PAID' || !booking.balanceAmount || !['CONFIRMED', 'IN_PROGRESS'].includes(booking.status)) throw new PaymentError('No payable booking balance')
      const existing = await tx.bookingInvoice.findFirst({ where: { bookingId: id, status: 'PENDING' } })
      if (existing?.paystackAccessCode) return { invoiceId: existing.id, paymentUrl: `https://checkout.paystack.com/${existing.paystackAccessCode}` }
      if (existing) throw new PaymentError('Existing invoice requires reconciliation')
      const invoiceId = randomUUID()
      const reference = `bi_${randomUUID()}`
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL
      if (!baseUrl) throw new PaymentError('Application URL is not configured', 503)
      const response = await initializeTransaction({ reference, email: booking.customer.email, amount: minorUnits(booking.balanceAmount),
        callback_url: `${new URL(baseUrl).origin}/bookings`,
        metadata: { type: 'BOOKING_BALANCE', bookingId: id, bookingInvoiceId: invoiceId } })
      await tx.bookingInvoice.create({ data: { id: invoiceId, bookingId: id, professionalId: booking.professionalId, amount: booking.balanceAmount,
        paystackReference: reference, paystackAccessCode: response.data.access_code, expiresAt: new Date(Date.now() + 7 * 86400000) } })
      return { invoiceId, paymentUrl: response.data.authorization_url }
    }, { timeout: 20000 })
    return NextResponse.json({ message: 'Invoice ready', ...result })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
