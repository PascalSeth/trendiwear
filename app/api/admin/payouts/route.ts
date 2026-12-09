import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'
import { EscrowStatus } from '@prisma/client'

const VALID_ESCROW_STATUSES = new Set<string>(Object.values(EscrowStatus))

export async function GET(request: NextRequest) {
  try {
    await requireRole(['ADMIN', 'SUPER_ADMIN'])

    const { searchParams } = new URL(request.url)
    const statusParam = searchParams.get('status') || 'HELD'
    if (!VALID_ESCROW_STATUSES.has(statusParam)) {
      return NextResponse.json({ error: 'Invalid escrow status' }, { status: 400 })
    }

    const escrows = await prisma.paymentEscrow.findMany({
      where: {
        status: statusParam as EscrowStatus,
      },
      include: {
        professional: {
          select: {
            professionalProfile: {
              select: {
                businessName: true,
              },
            },
          },
        },
        order: {
          select: {
            id: true,
            status: true,
          },
        },
        booking: {
          select: {
            id: true,
            status: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 200,
    })

    return NextResponse.json({ escrows })
  } catch (error: unknown) {
    const { status, message } = mapErrorToResponse(error, { route: 'admin.payouts.GET' })
    return NextResponse.json({ error: message }, { status })
  }
}
