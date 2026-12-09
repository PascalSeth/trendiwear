import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { checkBalance } from '@/lib/paystack'

export async function GET() {
  try {
    await requireRole(['ADMIN', 'SUPER_ADMIN'])

    const balanceData = await checkBalance()

    return NextResponse.json(balanceData)
  } catch (error: unknown) {
    const { status, message } = mapErrorToResponse(error, { route: 'admin.payouts.balance.GET' })
    return NextResponse.json({ error: message }, { status })
  }
}
