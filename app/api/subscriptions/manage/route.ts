import { sellerUsage } from '@/lib/seller-allowances'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import prisma from '@/lib/prisma'

/**
 * GET /api/subscriptions/current
 * Get current professional's subscription
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch user with role
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true }
    })

    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if super admins require subscription
    const requireSubscriptionSetting = await prisma.systemSetting.findUnique({
      where: { key: 'superAdminRequireSubscription' }
    })
    const isSuperAdmin = dbUser.role === 'SUPER_ADMIN'
    const superAdminRequiresSubscription = requireSubscriptionSetting?.value === 'true'

    // Super admins always have full access if not required to have subscription
    if (isSuperAdmin && !superAdminRequiresSubscription) {
      return NextResponse.json({
        success: true,
        data: {
          canAddProducts: true,
          canCreateServices: true,
          canViewAnalytics: true,
          canUploadVideo: true,
          isSuperAdmin: true,
          isTrialActive: false,
          daysRemaining: null,
        }
      })
    }

    // Safe sequential fetch to bypass Prisma P2022 join error
    const profile = await prisma.professionalProfile.findUnique({
      where: { userId: dbUser.id }
    })

    if (!profile) {
      return NextResponse.json({ error: 'Professional profile not found' }, { status: 404 })
    }

    const now = new Date()

    // Fetch related data independently
    const [trial, subscription] = await Promise.all([
      prisma.professionalTrial.findUnique({
        where: { professionalId: profile.id }
      }),
      prisma.subscription.findUnique({
        where: { professionalId: profile.id },
        include: {
          tier: true,
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
        }
      })
    ])

    // Check trial status from relation
    const calculatedDaysRemaining = trial
      ? Math.max(0, Math.ceil((trial.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : null

    if (trial && trial.daysRemaining !== calculatedDaysRemaining && calculatedDaysRemaining !== null) {
      await prisma.professionalTrial.update({
        where: { id: trial.id },
        data: { daysRemaining: calculatedDaysRemaining }
      })
    }

    const isTrialActive = trial && (calculatedDaysRemaining ?? 0) > 0 && !trial.completed
    const daysRemaining = calculatedDaysRemaining

    // Check if has active subscription
    const hasActiveSubscription = subscription
      && subscription.status === 'ACTIVE'
      && subscription.nextRenewalDate > now

    // Determine permissions
    const canAccess = true
    const analyticsAccess = subscription?.tier?.analyticsAccess ?? false

    const usage = await sellerUsage(profile.userId)
    return NextResponse.json({
      success: true,
      data: {
        ...profile,
        ...usage,
        trial,
        subscription,
        canAddProducts: canAccess,
        canCreateServices: canAccess,
        canViewAnalytics: isTrialActive || (hasActiveSubscription && analyticsAccess),
        canUploadVideo: canAccess,
        subscriptionStatus: usage.planName === 'Free' ? 'FREE' : 'ACTIVE',
        isTrialActive,
        daysRemaining,
        hasActiveSubscription,
      }
    })
  } catch (error) {
    console.error('Error fetching subscription status:', error)
    return NextResponse.json(
      { error: 'Failed to fetch subscription status' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/subscriptions/current
 * Create or upgrade professional's subscription
 */
export { POST } from '../pay/route'

/**
 * DELETE /api/subscriptions/current
 * Cancel professional's subscription
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const user = session.user

    const body = await request.json()
    const { reason } = body

    const profile = await prisma.professionalProfile.findUnique({
      where: { userId: user.id },
      include: { subscription: true },
    })

    if (!profile || !profile.subscription) {
      return NextResponse.json(
        { error: 'No active subscription found' },
        { status: 404 }
      )
    }

    // Cancel subscription
    const cancelled = await prisma.subscription.update({
      where: { id: profile.subscription.id },
      data: {
        cancelledAt: new Date(),
        reason: reason || 'User requested cancellation',
        autoRenew: false,
      },
      include: { tier: true },
    })

    return NextResponse.json({
      success: true,
      message: 'Renewal cancelled. Your benefits continue through the paid period.',
      data: cancelled,
    })
  } catch (error) {
    console.error('Error cancelling subscription:', error)
    return NextResponse.json(
      { error: 'Failed to cancel subscription' },
      { status: 500 }
    )
  }
}
