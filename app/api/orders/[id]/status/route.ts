import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { OrderStatus } from '@prisma/client'
import { cancelAndRefundOrder } from '@/lib/orders'
import { lockPayment } from '@/lib/payments/locking'
import { PaymentError } from '@/lib/payments/core'

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth()
    const { id } = await params
    const body = await request.json()
    for (const field of ['notes', 'trackingNumber', 'riderName', 'riderPhone']) {
      if (body[field] !== undefined && (typeof body[field] !== 'string' || body[field].length > 2000)) throw new PaymentError(`Invalid ${field}`, 400)
    }
    if (body.sellerDeliveryFee !== undefined && (typeof body.sellerDeliveryFee !== 'number' || !Number.isFinite(body.sellerDeliveryFee) || body.sellerDeliveryFee < 0)) throw new PaymentError('Invalid delivery fee', 400)
    const status = body.status as OrderStatus
    if (!Object.values(OrderStatus).includes(status)) throw new PaymentError('Invalid order status', 400)
    const order = await prisma.order.findUniqueOrThrow({ where: { id }, include: { items: true } })
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(user.role)
    const isCustomer = order.customerId === user.id
    const sellerIds = [...new Set(order.items.map(item => item.professionalId))]
    const isSeller = sellerIds.includes(user.id)
    if (!isAdmin && !isCustomer && !isSeller) throw new PaymentError('Unauthorized', 403)
    if (status === 'CANCELLED') {
      if (isSeller && !isCustomer && !isAdmin && sellerIds.length > 1) throw new PaymentError('Support must handle cancellation of a multi-seller order')
      return NextResponse.json(await cancelAndRefundOrder(id, { bypassWindow: isAdmin || isSeller }))
    }
    if (isCustomer && !isAdmin && !isSeller) throw new PaymentError('Use Confirm receipt to release funds', 403)
    if (!['PROCESSING', 'CONFIRMED', 'READY_FOR_PICKUP', 'READY_FOR_DELIVERY', 'SHIPPED', 'DELIVERED'].includes(status)) throw new PaymentError('This status is controlled by payment processing', 400)
    const updated = await prisma.$transaction(async tx => {
      await lockPayment(tx, `order:${id}`)
      const current = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } })
      if (current.paymentStatus !== 'PAID' || ['CANCELLED', 'REFUNDED', 'DELIVERED'].includes(current.status)) throw new PaymentError('Order is not available for fulfillment')
      const targets = isAdmin ? sellerIds : [user.id]
      // Seller delivery reports await customer confirmation; they never release funds.
      const itemStatus = status === 'DELIVERED' ? 'SHIPPED' : status
      const rank: Partial<Record<OrderStatus, number>> = { PENDING: 0, CONFIRMED: 1, PROCESSING: 1, READY_FOR_PICKUP: 2, READY_FOR_DELIVERY: 2, SHIPPED: 3, DELIVERED: 4 }
      for (const item of current.items.filter(item => targets.includes(item.professionalId))) {
        if ((rank[itemStatus] || 0) < (rank[item.status] || 0)) throw new PaymentError('Order items cannot move backwards')
      }
      await tx.orderItem.updateMany({ where: { orderId: id, professionalId: { in: targets }, status: { not: 'DELIVERED' } }, data: { status: itemStatus, ...(body.sellerDeliveryFee !== undefined && { deliveryFee: body.sellerDeliveryFee }) } })
      if (['SHIPPED', 'DELIVERED', 'READY_FOR_PICKUP'].includes(status)) {
        for (const professionalId of targets) {
          await tx.deliveryConfirmation.upsert({
            where: { orderId_professionalId: { orderId: id, professionalId } },
            create: { orderId: id, professionalId, customerId: current.customerId, confirmationDeadline: new Date(Date.now() + 3 * 86400000), trackingNumber: body.trackingNumber, riderName: body.riderName, riderPhone: body.riderPhone },
            update: { trackingNumber: body.trackingNumber, riderName: body.riderName, riderPhone: body.riderPhone },
          })
        }
      }
      const items = await tx.orderItem.findMany({ where: { orderId: id } })
      const globalStatus = items.some(item => item.status === 'SHIPPED') ? 'SHIPPED' : items.some(item => item.status === 'READY_FOR_PICKUP') ? 'READY_FOR_PICKUP' : items.some(item => item.status === 'READY_FOR_DELIVERY') ? 'READY_FOR_DELIVERY' : 'PROCESSING'
      await tx.notification.create({ data: { userId: current.customerId, type: 'ORDER_UPDATE', title: 'Order updated', message: status === 'DELIVERED' ? 'The seller reported delivery. Confirm receipt in your order to release the held funds.' : `Your order is now ${globalStatus.toLowerCase().replaceAll('_', ' ')}.`, data: { orderId: id } } })
      return tx.order.update({ where: { id }, data: { status: globalStatus, ...(typeof body.notes === 'string' && { notes: body.notes }) }, include: { items: true } })
    })
    return NextResponse.json({ success: true, order: updated })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'order-status' })
    return NextResponse.json({ error: message }, { status })
  }
}
