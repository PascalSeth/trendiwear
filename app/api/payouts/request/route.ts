import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { requestPayout, payoutLimits } from '@/lib/payments/payouts'

export const dynamic = 'force-dynamic'
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    const payout = await requestPayout(user.id, await request.json(), request.headers.get('idempotency-key') || '')
    const profile = await prisma.professionalProfile.findUniqueOrThrow({ where: { userId: user.id } })
    return NextResponse.json({ success: true, instantPayout: payout.status === 'PAID', payoutId: payout.id, status: payout.status,
      message: payout.status === 'PAID' ? 'Payout confirmed by Paystack.' : payout.status === 'FAILED' ? 'Payout failed. Reserved funds and fees were restored.' : 'Payout is processing. Funds remain reserved until Paystack confirms the result.',
      newAccountBalance: profile.accountBalance })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'payout-request' })
    return NextResponse.json({ error: message }, { status })
  }
}
export async function GET() {
  try {
    const user = await requireAuth()
    const profile = await prisma.professionalProfile.findUniqueOrThrow({ where: { userId: user.id } })
    const [limits, payoutHistory, paid, held, pending, earned] = await Promise.all([
      payoutLimits(prisma, profile.id),
      prisma.payoutRequest.findMany({ where: { professionalId: profile.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.payoutRequest.aggregate({ where: { professionalId: profile.id, status: 'PAID' }, _sum: { amount: true } }),
      prisma.paymentEscrow.aggregate({ where: { professionalId: user.id, status: 'HELD' }, _sum: { amount: true } }),
      prisma.payoutRequest.aggregate({ where: { professionalId: profile.id, status: { in: ['PENDING', 'PROCESSING'] } }, _sum: { amount: true, fee: true } }),
      prisma.walletTransaction.aggregate({ where: { professionalId: profile.id, type: { in: ['ORDER_CREDIT', 'ESCROW_RELEASE'] } }, _sum: { amount: true } }),
    ])
    return NextResponse.json({ accountBalance: profile.accountBalance, totalPaidOut: paid._sum.amount || 0, totalEscrowHeld: held._sum.amount || 0,
      totalPayoutPending: (pending._sum.amount || 0) + (pending._sum.fee || 0), totalLifetimeEarnings: earned._sum.amount || 0,
      momoNumber: profile.momoNumber || '', momoProvider: profile.momoProvider || 'MTN', payoutHistory, limits })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'payout-get' })
    return NextResponse.json({ error: message }, { status })
  }
}
