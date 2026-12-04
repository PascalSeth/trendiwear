import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'

export async function POST() {
  try {
    const user = await requireAuth()
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    // Elapsed time alone is not evidence of delivery. Queue overdue confirmations for review.
    const pendingReview = await prisma.deliveryConfirmation.findMany({
      where: { status: 'PENDING', customerConfirmed: false, confirmationDeadline: { lt: new Date() }, order: { paymentStatus: 'PAID', status: { not: 'CANCELLED' } } },
      select: { id: true, orderId: true, professionalId: true, confirmationDeadline: true }, take: 100,
    })
    return NextResponse.json({ processed: 0, results: [], pendingReview, message: 'Customer confirmation is required before release.' })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error)
    return NextResponse.json({ error: message }, { status })
  }
}
