import { prisma } from '@/lib/prisma'
import { TransactionVerifyResponse } from '@/lib/paystack'
import { allocatePrincipal, assertCharge, minorUnits, PaymentError, UnfulfillablePaymentError } from './payments/core'
import { lockPayment } from './payments/locking'
export { cancelAndRefundOrder } from './payments/refunds'

// The payment marker, inventory, escrow and notifications commit together.
export async function fulfillOrder(orderId: string, charge: TransactionVerifyResponse['data']) {
  return prisma.$transaction(async tx => {
    await lockPayment(tx, `order:${orderId}`)
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } })
    assertCharge(charge, order.paystackReference || '', order.totalPrice)
    if (order.status === 'CANCELLED') throw new UnfulfillablePaymentError('Payment arrived after cancellation')
    if (order.fulfilledAt || order.paymentStatus === 'PAID') return order
    if (!['PENDING', 'FAILED'].includes(order.paymentStatus)) throw new PaymentError('Payment received for a closed order; reconciliation is required')
    const sellerIds = [...new Set(order.items.map(item => item.professionalId))].sort()
    const totals = sellerIds.map(id => order.items.filter(item => item.professionalId === id).reduce((sum, item) => sum + minorUnits(item.price) * item.quantity, 0))
    const principal = minorUnits(order.totalPrice) - minorUnits(order.platformFee) - minorUnits(order.shippingCost) - minorUnits(order.tax)
    const allocations = allocatePrincipal(totals, principal)
    for (const productId of [...new Set(order.items.map(item => item.productId))].sort()) {
      const quantity = order.items.filter(item => item.productId === productId).reduce((sum, item) => sum + item.quantity, 0)
      await lockPayment(tx, `product:${productId}`)
      await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE`
      const product = await tx.product.findUniqueOrThrow({ where: { id: productId } })
      const available = product.stockQuantity + (product.isPreorder ? product.preorderLimit || 0 : 0)
      if (available < quantity) throw new UnfulfillablePaymentError('Stock is no longer available')
      await tx.product.update({ where: { id: productId }, data: { stockQuantity: { decrement: quantity }, soldCount: { increment: quantity } } })
    }
    for (let index = 0; index < sellerIds.length; index++) {
      const professionalId = sellerIds[index]
      const amount = allocations[index] / 100
      await tx.paymentEscrow.create({ data: { orderId, professionalId, amount } })
      await tx.professionalAnalytics.upsert({ where: { professionalId }, update: { totalOrders: { increment: 1 }, totalRevenue: { increment: amount } }, create: { professionalId, totalOrders: 1, totalRevenue: amount } })
      await tx.notification.create({ data: { userId: professionalId, type: 'ORDER_UPDATE', title: 'Order payment received', message: `Order #${orderId.slice(0, 8)} is paid. Funds are held until customer confirmation.`, data: { orderId } } })
    }
    await tx.orderItem.updateMany({ where: { orderId }, data: { status: 'PROCESSING' } })
    await tx.cartItem.deleteMany({ where: { userId: order.customerId, productId: { in: order.items.map(item => item.productId) } } })
    await tx.notification.create({ data: { userId: order.customerId, type: 'ORDER_UPDATE', title: 'Payment confirmed', message: 'Your order is paid. Your funds are held until you confirm receipt.', data: { orderId } } })
    return tx.order.update({ where: { id: orderId }, data: { paymentStatus: 'PAID', status: 'PROCESSING', fulfilledAt: new Date(), paystackPaidAt: new Date(charge.paid_at), paystackChannel: charge.channel, paystackFees: (charge.fees || 0) / 100 } })
  }, { timeout: 20000 })
}
