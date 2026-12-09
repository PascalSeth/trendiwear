import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'

/**
 * GET /api/subscriptions/admin/trials
 * Fetch all professional trials (admin only) - shows active and completed
 */
export async function GET(request: Request) {
  try {
    await requireAdmin()
    const { searchParams } = new URL(request.url)
    const completed = searchParams.get('completed') // Optional filter: 'true', 'false', or null for all

    let where = {}
    if (completed !== null) {
      where = {
        completed: completed === 'true',
      }
    }

    const trials = await prisma.professionalTrial.findMany({
      where,
      include: {
        professional: {
          select: {
            id: true,
            businessName: true,
          },
        },
      },
      orderBy: {
        endDate: 'asc',
      },
    })

    return NextResponse.json({
      success: true,
      data: trials,
    })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'subscriptions.admin.trials.GET' })
    return NextResponse.json({ error: message }, { status })
  }
}
