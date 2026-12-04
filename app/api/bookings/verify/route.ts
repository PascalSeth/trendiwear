import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { verifyTransaction } from '@/lib/paystack'
import { processCharge } from '@/lib/payments/charges'
import { mapErrorToResponse } from '@/lib/api-utils'

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()
    const reference = request.nextUrl.searchParams.get('reference')
    if (!reference) return NextResponse.json({ error: 'Reference is required' }, { status: 400 })
    const booking = await prisma.booking.findFirst({ where: { customerId: user.id, OR: [{ paystackReference: reference }, { bookingInvoices: { some: { paystackReference: reference } } }] } })
    if (!booking) return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
    const response = await verifyTransaction(reference)
    if (response.data.status !== 'success') return NextResponse.json({ success: false, status: response.data.status })
    await processCharge(reference, response.data)
    return NextResponse.json({ success: true })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
