import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { reconcilePayout, submitPayout } from '@/lib/payments/payouts'
import { recoverRefund } from '@/lib/payments/refunds'

export const runtime = 'nodejs'
export const maxDuration = 60
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const received = Buffer.from(request.headers.get('authorization') || '')
  const expected = Buffer.from(`Bearer ${secret}`)
  if (!secret || received.length !== expected.length || !timingSafeEqual(received, expected)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const cutoff = new Date(Date.now() - 300000)
  const [payouts, refunds] = await Promise.all([
    prisma.payoutRequest.findMany({ where: { transferReference: { not: null }, status: { in: ['PENDING', 'PROCESSING'] }, updatedAt: { lt: cutoff } }, take: 2, orderBy: { updatedAt: 'asc' } }),
    prisma.paymentRefund.findMany({ where: { status: { in: ['PENDING', 'SUBMITTING', 'UNKNOWN', 'PROCESSING'] }, updatedAt: { lt: cutoff } }, take: 2, orderBy: { updatedAt: 'asc' } }),
  ])
  const results = await Promise.allSettled([
    ...payouts.map(async payout => { if (payout.status === 'PENDING') await submitPayout(payout.id); else await reconcilePayout(payout.id, true) }),
    ...refunds.map(refund => recoverRefund(refund.id)),
  ])
  const failed = results.filter(result => result.status === 'rejected').length
  return NextResponse.json({ checked: results.length, failed }, { status: failed ? 503 : 200 })
}
