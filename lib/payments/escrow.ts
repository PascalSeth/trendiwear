import { prisma } from '@/lib/prisma'
import type { Prisma } from '@prisma/client'
import { minorUnits, PaymentError } from './core'
import { lockPayment } from './locking'

export async function releaseEscrow(tx: Prisma.TransactionClient, escrowId: string, commissionPercent = 0) {
  const escrow = await tx.paymentEscrow.findUniqueOrThrow({ where: { id: escrowId } })
  if (escrow.status === 'RELEASED') return 0
  if (escrow.status !== 'HELD') throw new PaymentError('Funds are not available for release')
  const claim = await tx.paymentEscrow.updateMany({ where: { id: escrowId, status: 'HELD' }, data: { status: 'RELEASED', releasedAt: new Date() } })
  if (!claim.count) return 0
  const amount = Math.round(minorUnits(escrow.amount) * (100 - commissionPercent) / 100) / 100
  const profile = await tx.professionalProfile.findUniqueOrThrow({ where: { userId: escrow.professionalId } })
  await lockPayment(tx, `wallet:${profile.id}`)
  const updated = await tx.professionalProfile.update({ where: { id: profile.id }, data: { accountBalance: { increment: amount } } })
  await tx.walletTransaction.create({ data: { professionalId: profile.id, amount, balanceBefore: updated.accountBalance - amount, balanceAfter: updated.accountBalance, type: 'ESCROW_RELEASE', referenceId: escrow.id, description: 'Customer-confirmed escrow release' } })
  await tx.notification.create({ data: { userId: escrow.professionalId, type: 'PAYMENT_RELEASED', title: 'Funds available to withdraw', message: `GHS ${amount.toFixed(2)} has been credited to your wallet.`, data: { escrowId } } })
  return amount
}

export async function confirmOrderReceipt(orderId: string, professionalId: string, customerId: string) {
  return prisma.$transaction(async tx => {
    await lockPayment(tx, `order:${orderId}`)
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } })
    if (order.customerId !== customerId) throw new PaymentError('Unauthorized', 403)
    if (order.paymentStatus !== 'PAID' || ['CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.status)) throw new PaymentError('Only paid, active orders can be confirmed')
    const profile = await tx.professionalProfile.findFirst({ where: { OR: [{ id: professionalId }, { userId: professionalId }] } })
    if (!profile || !order.items.some(item => item.professionalId === profile.userId)) throw new PaymentError('Seller does not belong to this order', 404)
    const sellerId = profile.userId
    if (await tx.shippingInvoice.count({ where: { orderId, professionalId: sellerId, status: 'PENDING' } })) throw new PaymentError('Resolve outstanding shipping invoices before confirming receipt')
    const confirmation = await tx.deliveryConfirmation.findUnique({ where: { orderId_professionalId: { orderId, professionalId: sellerId } } })
    if (confirmation?.status === 'DISPUTED') throw new PaymentError('Delivery is disputed')
    const escrow = await tx.paymentEscrow.findUnique({ where: { orderId_professionalId: { orderId, professionalId: sellerId } } })
    if (!escrow) throw new PaymentError('Verified held funds are missing. Contact support for reconciliation.')
    const amount = await releaseEscrow(tx, escrow.id)
    await tx.deliveryConfirmation.upsert({ where: { orderId_professionalId: { orderId, professionalId: sellerId } }, create: { orderId, professionalId: sellerId, customerId, status: 'CONFIRMED', customerConfirmed: true, confirmedAt: new Date(), confirmationDeadline: new Date() }, update: { status: 'CONFIRMED', customerConfirmed: true, confirmedAt: new Date() } })
    await tx.orderItem.updateMany({ where: { orderId, professionalId: sellerId }, data: { status: 'DELIVERED' } })
    if (!await tx.orderItem.count({ where: { orderId, status: { not: 'DELIVERED' } } })) await tx.order.update({ where: { id: orderId }, data: { status: 'DELIVERED', actualDelivery: new Date() } })
    return { amount, alreadyConfirmed: amount === 0, businessName: profile.businessName }
  })
}

export async function completeBooking(bookingId: string, actorId: string, isAdmin: boolean) {
  return prisma.$transaction(async tx => {
    await lockPayment(tx, `booking:${bookingId}`)
    const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { paymentEscrows: true } })
    if (booking.customerId !== actorId && !isAdmin) throw new PaymentError('The customer must confirm completion before funds are released', 403)
    if (booking.status === 'COMPLETED') return booking
    if (!['CONFIRMED', 'IN_PROGRESS'].includes(booking.status)) throw new PaymentError('Booking is not ready for completion')
    if (booking.paymentMethod === 'PLATFORM') {
      if (booking.paymentStatus !== 'PAID' || !booking.paymentEscrows.length) throw new PaymentError('Full verified payment is required before completion')
      if (booking.paymentEscrows.reduce((sum, row) => sum + minorUnits(row.amount), 0) !== minorUnits(booking.totalPrice || 0)) throw new PaymentError('Booking funds require reconciliation')
      for (const escrow of booking.paymentEscrows) await releaseEscrow(tx, escrow.id, 10)
    }
    return tx.booking.update({ where: { id: bookingId }, data: { status: 'COMPLETED', ...(booking.paymentMethod === 'IN_PERSON' && { paymentStatus: 'PAID' }) } })
  })
}
