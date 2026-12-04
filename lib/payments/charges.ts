import { prisma } from '@/lib/prisma'
import { verifyTransaction, TransactionVerifyResponse } from '@/lib/paystack'
import { fulfillOrder } from '@/lib/orders'
import { activateSubscription } from '@/lib/subscription-service'
import { assertCharge, PaymentError, UnfulfillablePaymentError } from './core'
import { refundUnavailableOrder, refundUnavailableBooking } from './refunds'
import { lockPayment } from './locking'

export async function processCharge(reference: string, verified?: TransactionVerifyResponse['data']) {
  const data = verified || (await verifyTransaction(reference)).data
  const order = await prisma.order.findUnique({ where: { paystackReference: reference } })
  if (order) {
    try { return await fulfillOrder(order.id, data) }
    catch (error) {
      if (!(error instanceof UnfulfillablePaymentError)) throw error
      return refundUnavailableOrder(order.id, data)
    }
  }
  const booking = await prisma.booking.findUnique({ where: { paystackReference: reference } })
  if (booking && ['CANCELLED', 'EXPIRED'].includes(booking.status)) return refundUnavailableBooking(booking.id, data)
  if (booking) return prisma.$transaction(async tx => {
    await lockPayment(tx, `booking:${booking.id}`)
    const current = await tx.booking.findUniqueOrThrow({ where: { id: booking.id } })
    const amount = current.depositAmount ?? current.totalPrice ?? 0
    assertCharge(data, reference, amount)
    if (current.paymentStatus !== 'UNPAID') return current
    if (['CANCELLED', 'EXPIRED', 'DISPUTED'].includes(current.status)) throw new PaymentError('Payment received for an unavailable booking; reconciliation required')
    // Competing payments for the same professional are serialized before securing a slot.
    await lockPayment(tx, `booking-calendar:${current.professionalId}`)
    const conflict = current.endTime && await tx.booking.findFirst({ where: { professionalId: current.professionalId, id: { not: current.id }, status: { in: ['CONFIRMED', 'IN_PROGRESS'] }, OR: [{ paymentStatus: { in: ['PAID', 'PARTIALLY_PAID'] } }, { paymentMethod: 'IN_PERSON' }], bookingDate: { lt: current.endTime }, endTime: { gt: current.bookingDate } } })
    await tx.paymentEscrow.create({ data: { id: `booking-payment:${reference}`, bookingId: booking.id, professionalId: current.professionalId, amount, status: conflict ? 'DISPUTED' : 'HELD', failureReason: conflict ? 'Booking slot conflict; reschedule or refund required' : null } })
    return tx.booking.update({ where: { id: booking.id }, data: { paymentStatus: current.balanceAmount && current.balanceAmount > 0 ? 'PARTIALLY_PAID' : 'PAID', status: conflict ? 'DISPUTED' : 'CONFIRMED', paystackPaidAt: new Date(data.paid_at), paystackFees: (data.fees || 0) / 100 } })
  })
  const invoice = await prisma.bookingInvoice.findUnique({ where: { paystackReference: reference } })
  if (invoice) {
    const parent = await prisma.booking.findUniqueOrThrow({ where: { id: invoice.bookingId } })
    if (['CANCELLED', 'EXPIRED'].includes(parent.status)) return refundUnavailableBooking(parent.id, data)
  }
  if (invoice) return prisma.$transaction(async tx => {
    await lockPayment(tx, `booking:${invoice.bookingId}`)
    const current = await tx.bookingInvoice.findUniqueOrThrow({ where: { id: invoice.id }, include: { booking: true } })
    assertCharge(data, reference, current.amount)
    if (current.status === 'PAID') return current
    if (current.status !== 'PENDING' || current.booking.paymentStatus !== 'PARTIALLY_PAID' || ['CANCELLED', 'DISPUTED'].includes(current.booking.status)) throw new PaymentError('Invoice requires payment reconciliation')
    await tx.paymentEscrow.create({ data: { id: `booking-payment:${reference}`, bookingId: current.bookingId, professionalId: current.professionalId, amount: current.amount } })
    await tx.booking.update({ where: { id: current.bookingId }, data: { paymentStatus: 'PAID' } })
    return tx.bookingInvoice.update({ where: { id: current.id }, data: { status: 'PAID' } })
  })
  const shipping = await prisma.shippingInvoice.findFirst({ where: { paystackReference: reference } })
  if (shipping) return prisma.$transaction(async tx => {
    await lockPayment(tx, `order:${shipping.orderId}`)
    const current = await tx.shippingInvoice.findUniqueOrThrow({ where: { id: shipping.id }, include: { order: true } })
    assertCharge(data, reference, current.amount)
    if (current.status === 'PAID') return current
    if (current.status !== 'PENDING' || current.order.status === 'CANCELLED') throw new PaymentError('Shipping invoice requires payment reconciliation')
    const escrow = await tx.paymentEscrow.findUnique({ where: { orderId_professionalId: { orderId: current.orderId, professionalId: current.professionalId } } })
    if (!escrow || escrow.status !== 'HELD') throw new PaymentError('Shipping funds require escrow reconciliation')
    await tx.paymentEscrow.update({ where: { id: escrow.id }, data: { amount: { increment: current.amount } } })
    await tx.orderItem.updateMany({ where: { orderId: current.orderId, professionalId: current.professionalId, isPreorder: true }, data: { status: 'CONFIRMED' } })
    return tx.shippingInvoice.update({ where: { id: current.id }, data: { status: 'PAID', paidAt: new Date(data.paid_at) } })
  })
  const delivery = await prisma.order.findUnique({ where: { deliveryPaystackReference: reference } })
  if (delivery) {
    assertCharge(data, reference, delivery.yangoQuotePrice || 0)
    await prisma.order.updateMany({ where: { id: delivery.id, OR: [{ yangoStatus: null }, { yangoStatus: { not: 'PAID' } }] }, data: { yangoStatus: 'PAID' } })
    // Courier dispatch is a separate operation; payment verification must never duplicate a claim.
    return prisma.order.findUniqueOrThrow({ where: { id: delivery.id } })
  }
  const subscription = await prisma.subscriptionPayment.findUnique({ where: { paystackReference: reference } })
  if (subscription) {
    assertCharge(data, reference, subscription.amount)
    if (!subscription.tierId) throw new PaymentError('Subscription tier is missing')
    return activateSubscription({ professionalId: subscription.professionalId, tierId: subscription.tierId, billingCycle: subscription.billingCycle, amount: subscription.amount, reference, channel: data.channel, paidAt: new Date(data.paid_at) })
  }
  // Do not acknowledge an unbound successful charge: a DB write may still be in flight.
  throw new PaymentError('Payment reference has no matching payable record', 503)
}
