import { prisma } from '@/lib/prisma'
import { paystackRequest, refundTransaction, TransactionVerifyResponse } from '@/lib/paystack'
import { assertCharge, minorUnits, PaymentError } from './core'
import { lockPayment } from './locking'

export async function refundUnavailableOrder(orderId: string, charge: TransactionVerifyResponse['data']) {
  const refund = await prisma.$transaction(async tx => {
    await lockPayment(tx, `order:${orderId}`)
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } })
    assertCharge(charge, order.paystackReference || '', order.totalPrice)
    const existing = await tx.paymentRefund.findUnique({ where: { paymentReference: charge.reference } })
    if (existing) return existing
    // Fulfillment may have completed in another worker after the original stock check.
    if (order.fulfilledAt || order.paymentStatus === 'PAID') return null
    if (!['PENDING', 'FAILED'].includes(order.paymentStatus)) throw new PaymentError('Payment requires reconciliation')
    const request = await tx.paymentRefund.create({ data: { orderId, paymentReference: charge.reference, amount: order.totalPrice } })
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED', paymentStatus: 'PAID', paystackPaidAt: new Date(charge.paid_at) } })
    await tx.orderItem.updateMany({ where: { orderId }, data: { status: 'CANCELLED' } })
    await tx.notification.create({ data: { userId: order.customerId, type: 'ORDER_UPDATE', title: 'Refund requested', message: 'This order could not be fulfilled. Your payment is being refunded.', data: { orderId, refundId: request.id } } })
    return request
  })
  if (refund) await submitRefund(refund.id)
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } })
}

export async function refundUnavailableBooking(bookingId: string, charge: TransactionVerifyResponse['data']) {
  const refund = await prisma.$transaction(async tx => {
    await lockPayment(tx, `booking:${bookingId}`)
    const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { bookingInvoices: true } })
    const invoice = booking.bookingInvoices.find(row => row.paystackReference === charge.reference)
    const expected = booking.paystackReference === charge.reference ? booking.depositAmount ?? booking.totalPrice ?? 0 : invoice?.amount
    if (expected === undefined) throw new PaymentError('Booking payment reference does not match')
    assertCharge(charge, charge.reference, expected)
    if (!['CANCELLED', 'EXPIRED'].includes(booking.status)) throw new PaymentError('Booking is not closed')
    const existing = await tx.paymentRefund.findUnique({ where: { paymentReference: charge.reference } })
    if (existing) return existing
    const request = await tx.paymentRefund.create({ data: { bookingId, paymentReference: charge.reference, amount: expected } })
    await tx.booking.update({ where: { id: bookingId }, data: { status: 'CANCELLED', paymentStatus: 'PAID', paystackPaidAt: new Date(charge.paid_at) } })
    return request
  })
  await submitRefund(refund.id)
  return prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })
}

export async function submitRefund(id: string) {
  const claimed = await prisma.paymentRefund.updateMany({ where: { id, OR: [{ status: { in: ['PENDING', 'UNKNOWN'] } }, { status: 'SUBMITTING', updatedAt: { lt: new Date(Date.now() - 300000) } }] }, data: { status: 'SUBMITTING' } })
  if (!claimed.count) return
  const refund = await prisma.paymentRefund.findUniqueOrThrow({ where: { id } })
  try {
    const response = await refundTransaction(refund.paymentReference, minorUnits(refund.amount), `rf_${refund.id}`)
    await prisma.paymentRefund.updateMany({ where: { id, status: 'SUBMITTING' }, data: { gatewayId: String(response.data.id), status: 'PROCESSING' } })
    await reconcileRefund(String(response.data.id))
  } catch (error) {
    // A lost response is recovered using the same unique refund reference.
    await prisma.paymentRefund.updateMany({ where: { id, status: { in: ['SUBMITTING', 'PROCESSING'] } }, data: { status: 'UNKNOWN', failureReason: error instanceof Error ? error.message : 'Refund reconciliation required' } })
  }
}

export async function cancelAndRefundOrder(orderId: string, { bypassWindow = false }: { bypassWindow?: boolean } = {}) {
  const result = await prisma.$transaction(async tx => {
    await lockPayment(tx, `order:${orderId}`)
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, paymentEscrows: true, shippingInvoices: true } })
    if (order.status === 'CANCELLED') return tx.paymentRefund.findMany({ where: { orderId } })
    if (order.paymentEscrows.some(escrow => escrow.status !== 'HELD')) throw new PaymentError('Released or disputed funds require support review before a refund')
    if (!['PENDING', 'FAILED', 'PAID'].includes(order.paymentStatus)) throw new PaymentError('Payment requires support review')
    if (!bypassWindow && order.paystackPaidAt && order.paystackPaidAt.getTime() < Date.now() - 12 * 60 * 60 * 1000) throw new PaymentError('Refund window expired. Contact support.')
    const refunds = []
    if (order.paymentStatus === 'PAID') {
      if (!order.paystackReference || !order.fulfilledAt || !order.paymentEscrows.length) throw new PaymentError('Legacy payment requires reconciliation before refund')
      refunds.push(await tx.paymentRefund.create({ data: { orderId, paymentReference: order.paystackReference, amount: order.totalPrice } }))
      for (const invoice of order.shippingInvoices.filter(row => row.status === 'PAID' && row.paystackReference)) {
        refunds.push(await tx.paymentRefund.create({ data: { orderId, paymentReference: invoice.paystackReference!, amount: invoice.amount } }))
      }
      if (order.yangoStatus === 'PAID') throw new PaymentError('Paid courier service requires support review before cancellation')
      await tx.paymentEscrow.updateMany({ where: { orderId, status: 'HELD' }, data: { status: 'DISPUTED', failureReason: 'Refund pending' } })
    }
    if (order.fulfilledAt) {
      for (const item of [...order.items].sort((a, b) => a.productId.localeCompare(b.productId))) await tx.product.update({ where: { id: item.productId }, data: { stockQuantity: { increment: item.quantity }, soldCount: { decrement: item.quantity } } })
    }
    await tx.orderItem.updateMany({ where: { orderId }, data: { status: 'CANCELLED' } })
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED' } })
    return refunds
  })
  for (const refund of result) await submitRefund(refund.id)
  return { success: true, refundPending: result.some(refund => refund.status !== 'PROCESSED') }
}

export async function cancelBooking(bookingId: string) {
  const refunds = await prisma.$transaction(async tx => {
    await lockPayment(tx, `booking:${bookingId}`)
    const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { paymentEscrows: true, bookingInvoices: true } })
    if (booking.status === 'CANCELLED') return tx.paymentRefund.findMany({ where: { bookingId } })
    if (booking.status === 'COMPLETED' || booking.paymentEscrows.some(row => row.status !== 'HELD' && !(row.status === 'DISPUTED' && row.failureReason?.startsWith('Booking slot conflict')))) throw new PaymentError('Completed or disputed bookings require support review')
    const requests = []
    if (booking.paymentMethod === 'PLATFORM' && ['PAID', 'PARTIALLY_PAID'].includes(booking.paymentStatus)) {
      if (!booking.paystackReference || !booking.paymentEscrows.length) throw new PaymentError('Booking payment requires reconciliation')
      requests.push(await tx.paymentRefund.create({ data: { bookingId, paymentReference: booking.paystackReference, amount: booking.depositAmount ?? booking.totalPrice ?? 0 } }))
      for (const invoice of booking.bookingInvoices.filter(row => row.status === 'PAID')) {
        if (!invoice.paystackReference) throw new PaymentError('Invoice payment reference is missing')
        requests.push(await tx.paymentRefund.create({ data: { bookingId, paymentReference: invoice.paystackReference, amount: invoice.amount } }))
      }
      await tx.paymentEscrow.updateMany({ where: { bookingId, status: { in: ['HELD', 'DISPUTED'] } }, data: { status: 'DISPUTED', failureReason: 'Refund pending' } })
    }
    await tx.booking.update({ where: { id: bookingId }, data: { status: 'CANCELLED' } })
    return requests
  })
  for (const refund of refunds) await submitRefund(refund.id)
  return prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })
}

export async function reconcileRefund(gatewayId: string) {
  const response = await paystackRequest<{ data: { id: number; status: string; amount: number; transaction: number | { reference: string }; currency: string; domain: string } }>(`/refund/${encodeURIComponent(gatewayId)}`)
  const data = response.data
  const reference = typeof data.transaction === 'number'
    ? (await paystackRequest<{ data: { reference: string } }>(`/transaction/${data.transaction}`)).data.reference
    : data.transaction.reference
  const refund = await prisma.paymentRefund.findUnique({ where: { paymentReference: reference } })
  if (!refund) return
  if (data.amount !== minorUnits(refund.amount) || data.currency !== 'GHS' || data.domain !== (process.env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_') ? 'live' : 'test')) throw new PaymentError('Refund does not match the reserved amount or environment')
  await prisma.$transaction(async tx => {
    await lockPayment(tx, refund.orderId ? `order:${refund.orderId}` : `booking:${refund.bookingId}`)
    const current = await tx.paymentRefund.findUniqueOrThrow({ where: { id: refund.id } })
    if (current.status === 'PROCESSED') return
    const status = data.status === 'processed' ? 'PROCESSED' : data.status === 'failed' ? 'FAILED' : data.status === 'needs-attention' ? 'NEEDS_ATTENTION' : 'PROCESSING'
    await tx.paymentRefund.update({ where: { id: refund.id }, data: { gatewayId: String(data.id), status } })
    if (status !== 'PROCESSED') return
    if (refund.orderId && !await tx.paymentRefund.count({ where: { orderId: refund.orderId, status: { not: 'PROCESSED' } } })) {
      await tx.order.update({ where: { id: refund.orderId }, data: { paymentStatus: 'REFUNDED' } })
      await tx.paymentEscrow.updateMany({ where: { orderId: refund.orderId, status: 'DISPUTED', failureReason: 'Refund pending' }, data: { status: 'REFUNDED' } })
    } else if (refund.bookingId && !await tx.paymentRefund.count({ where: { bookingId: refund.bookingId, status: { not: 'PROCESSED' } } })) {
      await tx.booking.update({ where: { id: refund.bookingId }, data: { paymentStatus: 'REFUNDED' } })
      await tx.paymentEscrow.updateMany({ where: { bookingId: refund.bookingId, status: 'DISPUTED', failureReason: 'Refund pending' }, data: { status: 'REFUNDED' } })
    }
  })
}

export async function recoverRefund(id: string) {
  const refund = await prisma.paymentRefund.findUniqueOrThrow({ where: { id } })
  if (refund.gatewayId) return reconcileRefund(refund.gatewayId)
  const result = await paystackRequest<{ data: Array<{ id: number }> }>(`/refund?reference=${encodeURIComponent(`rf_${id}`)}`)
  if (result.data.length) return reconcileRefund(String(result.data[0].id))
  await submitRefund(id)
}
