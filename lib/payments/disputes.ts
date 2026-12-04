import { prisma } from '@/lib/prisma'
import { lockPayment } from './locking'

export async function holdDisputedPayment(reference: string) {
  const order = await prisma.order.findFirst({ where: { OR: [{ paystackReference: reference }, { shippingInvoices: { some: { paystackReference: reference } } }] } })
  const booking = !order && await prisma.booking.findFirst({ where: { OR: [{ paystackReference: reference }, { bookingInvoices: { some: { paystackReference: reference } } }] } })
  if (!order && !booking) return
  await prisma.$transaction(async tx => {
    await lockPayment(tx, order ? `order:${order.id}` : `booking:${booking && booking.id}`)
    const where = order ? { orderId: order.id } : { bookingId: booking ? booking.id : '' }
    const escrows = await tx.paymentEscrow.findMany({ where })
    const profiles = await tx.professionalProfile.findMany({ where: { userId: { in: escrows.map(row => row.professionalId) } }, orderBy: { id: 'asc' } })
    for (const profile of profiles) await lockPayment(tx, `wallet:${profile.id}`)
    if (order) await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'DISPUTED' } })
    else if (booking) await tx.booking.update({ where: { id: booking.id }, data: { status: 'DISPUTED' } })
    await tx.paymentEscrow.updateMany({ where: { ...where, status: { in: ['HELD', 'RELEASED'] } }, data: { status: 'DISPUTED', failureReason: 'Paystack dispute' } })
  })
}
