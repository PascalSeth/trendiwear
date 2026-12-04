import { addMonths } from './seller-allowances'
import prisma from './prisma'
import { lockPayment } from './payments/locking'
import { PaymentError } from './payments/core'
import { SubscriptionBillingCycle } from '@prisma/client'

/**
 * Activate or renew a subscription for a professional.
 * This can be called from both the redirect-based verify route 
 * and the Paystack webhook for redundancy.
 */
export async function activateSubscription(params: {
  professionalId: string
  tierId: string
  billingCycle: SubscriptionBillingCycle
  amount: number
  reference: string
  channel?: string
  paidAt?: Date
}) {
  const { professionalId, tierId, billingCycle, amount, reference, channel, paidAt } = params

  const now = paidAt || new Date()
  const renewalDays = billingCycle === 'WEEKLY' ? 7 : billingCycle === 'YEARLY' ? 365 : 30

  return await prisma.$transaction(async (tx) => {
    await lockPayment(tx, `subscription:${professionalId}`)
    const payment = await tx.subscriptionPayment.findUnique({ where: { paystackReference: reference } })
    if (!payment || payment.professionalId !== professionalId || payment.tierId !== tierId || payment.amount !== amount || payment.billingCycle !== billingCycle) throw new PaymentError('Subscription payment does not match')
    if (payment.status === 'PAID') return { success: true, subscriptionId: payment.subscriptionId, nextRenewalDate: payment.nextRenewal, aiCreditsAllocated: 0 }
    if (reference.startsWith('SUB-PHOTO-')) {
      if (amount !== 10) throw new PaymentError('Photo pack amount does not match')
      const wallet = { professionalId, period: 'wallet', kind: 'photos' }
      await tx.sellerAllowance.upsert({ where: { professionalId_period_kind: wallet },
        create: { ...wallet, used: 4 }, update: { used: { increment: 4 } } })
      await tx.subscriptionPayment.update({ where: { id: payment.id }, data: { status: 'PAID', paidAt: now, paystackChannel: channel } })
      return { success: true, subscriptionId: null, nextRenewalDate: null, aiCreditsAllocated: 4 }
    }
    // Fetch tier details to obtain credit limit
    const tier = await tx.subscriptionTier.findUnique({
      where: { id: tierId },
      select: { aiCreditsLimit: true }
    })
    const creditsToAllocate = tier?.aiCreditsLimit ?? 0

    // 1. Find or create the subscription
    const existingSubscription = await tx.subscription.findUnique({
      where: { professionalId },
    })

    let nextRenewalDate: Date

    // LOGIC: DATE STACKING
    // If user has an ACTIVE subscription that hasn't expired, append the new time
    if (existingSubscription && existingSubscription.status === 'ACTIVE' && existingSubscription.nextRenewalDate > now) {
      nextRenewalDate = new Date(existingSubscription.nextRenewalDate.getTime() + renewalDays * 24 * 60 * 60 * 1000)
    } else {
      nextRenewalDate = billingCycle === 'WEEKLY' ? new Date(now.getTime() + 7 * 86400000) : addMonths(now, billingCycle === 'YEARLY' ? 12 : 1)
    }

    // 2. Update the payment record if exists
    if (reference) {
      await tx.subscriptionPayment.updateMany({
        where: { paystackReference: reference },
        data: {
          status: 'PAID',
          paidAt: now,
          nextRenewal: nextRenewalDate,
          paystackChannel: channel,
        },
      })
    }

    let subscriptionId: string

    if (existingSubscription) {
      const updatedSub = await tx.subscription.update({
        where: { id: existingSubscription.id },
        data: {
          tierId,
          billingCycle,
          status: 'ACTIVE',
          cancelledAt: null,
          reason: null,
          autoRenew: false,
          startDate: now,
          currentAmount: amount,
          nextRenewalDate,
        },
      })
      subscriptionId = updatedSub.id
    } else {
      const newSub = await tx.subscription.create({
        data: {
          professionalId,
          tierId,
          billingCycle,
          status: 'ACTIVE',
          currentAmount: amount,
          startDate: now,
          autoRenew: false,
          nextRenewalDate,
        },
      })
      subscriptionId = newSub.id
    }

    // 3. Link payment record to subscription
    if (reference) {
      await tx.subscriptionPayment.updateMany({
        where: { paystackReference: reference },
        data: { subscriptionId },
      })
    }

    // 4. Link subscription to profile & refresh AI Credits balance
    await tx.professionalProfile.update({
      where: { id: professionalId },
      data: {
        subscriptionId,
        lastSubscriptionRenew: now,
        aiCreditsBalance: creditsToAllocate,
        aiCreditsUsedThisMonth: 0,
        lastCreditResetDate: now,
      },
    })

    // 5. TRIAL CLEANUP: Mark any existing trial as completed
    await tx.professionalTrial.updateMany({
      where: { 
        professionalId,
        completed: false 
      },
      data: { completed: true }
    })

    return {
      success: true,
      subscriptionId,
      nextRenewalDate,
      aiCreditsAllocated: creditsToAllocate,
    }
  }, { maxWait: 15000, timeout: 20000 })
}
