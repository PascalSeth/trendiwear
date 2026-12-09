import { addMonths } from '@/lib/seller-allowances'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import prisma from '@/lib/prisma'
import { initializeTransaction, toPesewas } from '@/lib/paystack'

/**
 * POST /api/subscriptions/pay
 * Initialize subscription payment via Paystack
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const user = session.user

    const body = await request.json()
    const { tierId, billingCycle, callbackUrl } = body
    const photoPack = body.purchase === 'photos'

    if (!tierId || !billingCycle) {
      return NextResponse.json(
        { error: 'tierId and billingCycle are required' },
        { status: 400 }
      )
    }

    // Get tier
    const tier = await prisma.subscriptionTier.findUnique({
      where: { id: tierId },
    })

    if (!tier) {
      return NextResponse.json(
        { error: 'Subscription tier not found' },
        { status: 404 }
      )
    }

    // Get professional profile
    const profile = await prisma.professionalProfile.findUnique({
      where: { userId: user.id },
      include: {
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!profile) {
      return NextResponse.json(
        { error: 'Professional profile not found' },
        { status: 404 }
      )
    }

    if (!tier.isActive || !(photoPack ? tier.name === 'Free' : ['Plus', 'Ultra'].includes(tier.name)) || !['MONTHLY', 'YEARLY'].includes(billingCycle)) {
      return NextResponse.json({ error: 'Choose an available monthly or annual plan.' }, { status: 400 })
    }
    const active = await prisma.subscription.findUnique({ where: { professionalId: profile.id } })
    if (!photoPack && active?.status === 'ACTIVE' && active.nextRenewalDate > new Date()) {
      return NextResponse.json({ error: 'Your paid plan runs until ' + active.nextRenewalDate.toISOString().slice(0, 10) + '. Choose your next plan at renewal.' }, { status: 409 })
    }
    const cycle: 'MONTHLY' | 'YEARLY' = billingCycle
    const amount = photoPack ? 10 : cycle === 'MONTHLY' ? tier.monthlyPrice : tier.yearlyPrice

    // Generate reference
    const reference = `SUB-${photoPack ? 'PHOTO-' : ''}${crypto.randomUUID()}`

    // Convert amount to smallest currency unit (pesewas for GHS)
    // Round amount for precision
    const round = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100
    const finalAmount = round(amount)
    const amountInPesewas = toPesewas(finalAmount)

    try {
      const defaultCallback = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/subscription/payment-complete`
      let safeCallbackUrl = defaultCallback
      if (typeof callbackUrl === 'string' && callbackUrl.trim()) {
        try {
          const appOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').origin
          const parsed = new URL(callbackUrl, appOrigin)
          if (parsed.origin === appOrigin) {
            safeCallbackUrl = parsed.toString()
          }
        } catch {
          safeCallbackUrl = defaultCallback
        }
      }

      // Initialize Paystack transaction first so failures do not leave orphaned PENDING records
      const paystackResponse = await initializeTransaction({
        email: profile.user.email,
        amount: amountInPesewas,
        reference,
        callback_url: safeCallbackUrl,
        metadata: {
          tierId,
          billingCycle: cycle,
          professionalId: profile.id,
          type: 'SUBSCRIPTION_PAYMENT',
        },
      })

      const now = new Date()
      const nextRenewal = addMonths(now, cycle === 'MONTHLY' ? 1 : 12)

      await prisma.subscriptionPayment.create({
        data: {
          // subscriptionId is intentionally omitted — it will be set by verify route
          professionalId: profile.id,
          tierId,
          amount: finalAmount,
          billingCycle: cycle,
          status: 'PENDING',
          paystackReference: reference,
          nextRenewal,
        },
      })

      return NextResponse.json({
        success: true,
        data: {
          authorizationUrl: paystackResponse.data.authorization_url,
          accessCode: paystackResponse.data.access_code,
          reference,
        },
      })
    } catch (paystackError) {
      console.error('Paystack error:', paystackError)
      return NextResponse.json(
        {
          error: paystackError instanceof Error ? paystackError.message : 'Failed to initialize payment',
        },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Error initiating subscription payment:', error)
    return NextResponse.json(
      { error: 'Failed to initiate payment' },
      { status: 500 }
    )
  }
}
