import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { Prisma } from '@prisma/client'
import { completeBooking } from '@/lib/payments/escrow'
import { cancelBooking } from '@/lib/payments/refunds'
import { PaymentError, minorUnits } from '@/lib/payments/core'
import { lockPayment } from '@/lib/payments/locking'
import { initializeTransaction } from '@/lib/paystack'

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth()
    const { id } = await params
    const { status, quoteStatus, quotePrice, notes } = await request.json()
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id } })
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(user.role)
    if (user.id !== booking.customerId && user.id !== booking.professionalId && !isAdmin) throw new PaymentError('Forbidden', 403)
    if (status === 'COMPLETED') return NextResponse.json(await completeBooking(id, user.id, isAdmin))
    if (status === 'CANCELLED') return NextResponse.json(await cancelBooking(id))
    const updated = await prisma.$transaction(async tx => {
      await lockPayment(tx, `booking:${id}`)
      const current = await tx.booking.findUniqueOrThrow({ where: { id }, include: { customer: true } })
      if (['CANCELLED', 'COMPLETED', 'DISPUTED', 'EXPIRED', 'NO_SHOW'].includes(current.status)) throw new PaymentError('Booking requires support review')
      const isProfessional = user.id === current.professionalId
      const data: Prisma.BookingUpdateInput = {}
      if (typeof notes === 'string') data.notes = notes
      if (quoteStatus === 'QUOTE_PROVIDED') {
        if (!isProfessional || !current.isQuoteBased) throw new PaymentError('Forbidden', 403)
        if (current.paymentStatus !== 'UNPAID' || current.paystackReference) throw new PaymentError('A payable quote cannot be changed')
        const total = minorUnits(quotePrice)
        if (total <= 0) throw new PaymentError('Quote must be positive', 400)
        data.quoteStatus = 'QUOTE_PROVIDED'
        data.totalPrice = total / 100
        data.depositAmount = Math.floor(total / 2) / 100
        data.balanceAmount = (total - Math.floor(total / 2)) / 100
      }
      if (status === 'CONFIRMED') {
        if (!(isAdmin || (current.isQuoteBased ? user.id === current.customerId : isProfessional))) throw new PaymentError('Forbidden confirmation', 403)
        if (current.status !== 'PENDING' && current.status !== 'CONFIRMED') throw new PaymentError('Invalid booking transition')
        await lockPayment(tx, `booking-calendar:${current.professionalId}`)
        if (current.endTime && await tx.booking.findFirst({ where: { id: { not: id }, professionalId: current.professionalId, status: { in: ['CONFIRMED', 'IN_PROGRESS'] }, OR: [{ paymentStatus: { in: ['PAID', 'PARTIALLY_PAID'] } }, { paymentMethod: 'IN_PERSON' }], bookingDate: { lt: current.endTime }, endTime: { gt: current.bookingDate } } })) throw new PaymentError('This appointment is no longer available')
        data.status = 'CONFIRMED'
        if (current.paymentMethod === 'PLATFORM' && current.paymentStatus === 'UNPAID' && !current.paystackReference) {
          if (current.isQuoteBased && current.quoteStatus !== 'QUOTE_PROVIDED') throw new PaymentError('A quote must be provided first')
          const reference = `bk_${randomUUID()}`
          const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL
          if (!baseUrl) throw new PaymentError('Application URL is not configured', 503)
          const result = await initializeTransaction({ email: current.customer.email, amount: minorUnits(current.depositAmount ?? current.totalPrice ?? 0), reference,
            callback_url: `${new URL(baseUrl).origin}/bookings?reference=${reference}`, metadata: { type: 'BOOKING_DEPOSIT', bookingId: id } })
          data.paystackReference = reference
          data.paystackAccessCode = result.data.access_code
        } else if (current.paymentMethod === 'IN_PERSON') data.paymentStatus = 'PENDING_IN_PERSON'
      } else if (status === 'IN_PROGRESS') {
        if ((!isProfessional && !isAdmin) || current.status !== 'CONFIRMED' || (current.paymentMethod === 'PLATFORM' && !['PAID', 'PARTIALLY_PAID'].includes(current.paymentStatus))) throw new PaymentError('Booking cannot be started')
        data.status = 'IN_PROGRESS'
      } else if (status === 'NO_SHOW') {
        if ((!isProfessional && !isAdmin) || current.status !== 'CONFIRMED' || current.bookingDate > new Date()) throw new PaymentError('Booking cannot be marked as a no-show')
        data.status = 'NO_SHOW'
      } else if (status) throw new PaymentError('Unsupported booking transition', 400)
      if (status && status !== current.status) await tx.notification.create({ data: { userId: current.customerId, type: 'BOOKING_UPDATE', title: 'Booking updated', message: status === 'CONFIRMED' ? 'Your booking was accepted. Open your bookings to complete any outstanding payment.' : `Your booking is now ${status.toLowerCase().replaceAll('_', ' ')}.`, data: { bookingId: id, status } } })
      return tx.booking.update({ where: { id }, data, include: { customer: { select: { firstName: true, lastName: true, email: true } }, service: true } })
    }, { timeout: 20000 })
    return NextResponse.json(updated)
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'booking-update' })
    return NextResponse.json({ error: message }, { status })
  }
}
