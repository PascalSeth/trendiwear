import { createHash, randomUUID } from 'crypto'
import { prisma } from '@/lib/prisma'
import { createTransferRecipient, initiateTransfer, verifyTransfer, validateGhanaPhone, PaystackError, TransferResponse } from '@/lib/paystack'
import type { Prisma } from '@prisma/client'
import { minorUnits, PaymentError } from './core'
import { lockPayment } from './locking'

const providers: Record<string, string> = { MTN: 'MTN', TELECEL: 'VOD', VODAFONE: 'VOD', VOD: 'VOD', AIRTELTIGO: 'ATL', AT: 'ATL', ATL: 'ATL' }

export async function payoutLimits(tx: Prisma.TransactionClient, professionalId: string) {
  const now = new Date()
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000)

  const [subscription, recentPayouts] = await Promise.all([
    tx.subscription.findUnique({ where: { professionalId }, include: { tier: true } }),
    tx.payoutRequest.findMany({
      where: {
        professionalId,
        createdAt: { gte: sevenDaysAgo },
        status: { in: ['PENDING', 'PROCESSING', 'PAID'] },
      },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
  ])

  const activePaidTier =
    subscription?.status === 'ACTIVE' &&
    subscription.currentAmount > 0 &&
    subscription.nextRenewalDate > now
      ? subscription.tier?.name || ''
      : ''

  const normalized = activePaidTier.trim().toLowerCase()
  const isUltra = normalized === 'ultra' || /legend/i.test(normalized)
  const isPlus = normalized === 'plus' || /ohene|royal/i.test(normalized)

  const tierName = activePaidTier || 'Free'
  const minThreshold = isUltra ? 20 : isPlus ? 30 : 50
  const standardFee = 1
  const recentCountThisWeek = recentPayouts.length
  const isFreePayout = isUltra || recentCountThisWeek === 0
  const payoutFee = isFreePayout ? 0 : standardFee

  // When all 7-day free slots are used, next free slot opens 7 days after the most recent payout in the window
  const nextFreePayoutAt =
    !isUltra && recentPayouts.length > 0
      ? new Date(recentPayouts[recentPayouts.length - 1].createdAt.getTime() + 7 * 86400000).toISOString()
      : null

  return {
    tierName,
    minThreshold,
    isFreePayout,
    payoutFee,
    standardFee,
    isUnlimitedFree: isUltra,
    recentCountThisWeek,
    nextFreePayoutAt,
  }
}

export async function requestPayout(userId: string, input: { amount: number; accountNumber: string; accountName: string; provider: string }, key: string) {
  if (!key || !/^[a-zA-Z0-9_-]{16,100}$/.test(key)) throw new PaymentError('A valid Idempotency-Key is required', 400)
  const amountMinor = minorUnits(input.amount)
  if (amountMinor < 1000 || amountMinor > 5000000 || Math.abs(input.amount * 100 - amountMinor) > 0.000001) throw new PaymentError('Enter an amount between GHS 10 and GHS 50,000 with at most two decimals', 400)
  const provider = typeof input.provider === 'string' ? providers[input.provider.toUpperCase()] : undefined
  const phone = typeof input.accountNumber === 'string' ? validateGhanaPhone(input.accountNumber) : { valid: false, formatted: '' }
  if (!provider || !phone.valid || typeof input.accountName !== 'string' || !input.accountName.trim() || input.accountName.length > 100) throw new PaymentError('Valid Ghana mobile money recipient details are required', 400)
  const idempotencyKey = createHash('sha256').update(`${userId}:${key}`).digest('hex')
  const profile = await prisma.professionalProfile.findUniqueOrThrow({ where: { userId } })
  const previous = await prisma.payoutRequest.findUnique({ where: { idempotencyKey } })
  // Validate the destination before reserving money. Recipient creation cannot move funds.
  const recipientCode = previous?.recipientCode || (await createTransferRecipient({ type: 'mobile_money', name: input.accountName.trim(), account_number: phone.formatted, bank_code: provider, currency: 'GHS' })).data.recipient_code
  const reserved = await prisma.$transaction(async tx => {
    await lockPayment(tx, `wallet:${profile.id}`)
    const existing = await tx.payoutRequest.findUnique({ where: { idempotencyKey } })
    if (existing) {
      if (existing.amount !== input.amount || existing.accountNumber !== phone.formatted || existing.provider !== provider || existing.accountName !== input.accountName.trim()) throw new PaymentError('Idempotency key was already used with different payout details')
      return existing
    }
    if (await tx.paymentEscrow.count({ where: { professionalId: userId, status: 'DISPUTED', failureReason: 'Paystack dispute' } })) throw new PaymentError('Payouts are paused while a payment dispute is reviewed')
    if (await tx.payoutRequest.count({ where: { professionalId: profile.id, status: { in: ['PENDING', 'PROCESSING'] } } })) throw new PaymentError('A payout is already being processed. Wait for its final status.')
    const limits = await payoutLimits(tx, profile.id)
    if (input.amount < limits.minThreshold) throw new PaymentError(`Minimum withdrawal is GHS ${limits.minThreshold.toFixed(2)}`, 400)
    const total = (amountMinor + minorUnits(limits.payoutFee)) / 100
    const debit = await tx.professionalProfile.updateMany({ where: { id: profile.id, accountBalance: { gte: total } }, data: { accountBalance: { decrement: total } } })
    if (!debit.count) throw new PaymentError('Insufficient available wallet balance', 400)
    const updated = await tx.professionalProfile.findUniqueOrThrow({ where: { id: profile.id } })
    const payout = await tx.payoutRequest.create({ data: { professionalId: profile.id, amount: input.amount, accountNumber: phone.formatted, accountName: input.accountName.trim(), provider, fee: limits.payoutFee, idempotencyKey, recipientCode, transferReference: `tz_${randomUUID()}` } })
    await tx.walletTransaction.create({ data: { professionalId: profile.id, amount: -input.amount, balanceBefore: updated.accountBalance + total, balanceAfter: updated.accountBalance + limits.payoutFee, type: 'PAYOUT_WITHDRAWAL', referenceId: payout.id, description: 'Funds reserved for mobile money payout' } })
    if (limits.payoutFee) await tx.walletTransaction.create({ data: { professionalId: profile.id, amount: -limits.payoutFee, balanceBefore: updated.accountBalance + limits.payoutFee, balanceAfter: updated.accountBalance, type: 'PAYOUT_FEE', referenceId: payout.id, description: 'Payout fee' } })
    return payout
  })
  if (reserved.status === 'PENDING') await submitPayout(reserved.id)
  return prisma.payoutRequest.findUniqueOrThrow({ where: { id: reserved.id } })
}

export async function submitPayout(id: string) {
  const claim = await prisma.payoutRequest.updateMany({ where: { id, status: 'PENDING', submittedAt: null }, data: { status: 'PROCESSING', submittedAt: new Date() } })
  if (!claim.count) return
  const payout = await prisma.payoutRequest.findUniqueOrThrow({ where: { id } })
  try {
    if (!payout.transferReference) throw new PaymentError('Legacy payout requires manual reconciliation')
    // Create against the requested destination; never reuse a cached code for a different account.
    const recipientCode = payout.recipientCode || (await createTransferRecipient({ type: 'mobile_money', name: payout.accountName, account_number: payout.accountNumber, bank_code: payout.provider, currency: 'GHS' })).data.recipient_code
    await prisma.payoutRequest.update({ where: { id }, data: { recipientCode } })
    const response = await initiateTransfer({ source: 'balance', amount: minorUnits(payout.amount), recipient: recipientCode, currency: 'GHS', reference: payout.transferReference, reason: `TrendiZip payout ${id.slice(0, 8)}` })
    await applyTransfer(response.data)
  } catch (error) {
    // Even HTTP errors can follow an accepted request. Keep the reservation until verification.
    await prisma.payoutRequest.updateMany({ where: { id, status: 'PROCESSING' }, data: { failureReason: error instanceof Error ? error.message : 'Transfer status requires reconciliation' } })
  }
}

export async function applyTransfer(data: TransferResponse['data']) {
  const payout = await prisma.payoutRequest.findUnique({ where: { transferReference: data.reference } })
  if (!payout) return
  if (data.amount !== minorUnits(payout.amount) || data.currency !== 'GHS' || data.domain !== (process.env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_') ? 'live' : 'test')) throw new PaymentError('Transfer does not match payout')
  if (typeof data.recipient === 'object' && data.recipient.recipient_code !== payout.recipientCode) throw new PaymentError('Transfer recipient does not match payout')
  await prisma.$transaction(async tx => {
    await lockPayment(tx, `wallet:${payout.professionalId}`)
    const current = await tx.payoutRequest.findUniqueOrThrow({ where: { id: payout.id } })
    if (['FAILED', 'REJECTED'].includes(current.status)) return
    if (data.status === 'success') {
      if (current.status === 'PAID') return
      await tx.payoutRequest.update({ where: { id: payout.id }, data: { status: 'PAID', paystackTransferCode: data.transfer_code, processedAt: new Date(), failureReason: null } })
    } else if (['failed', 'reversed'].includes(data.status)) {
      if (current.status === 'PAID' && data.status !== 'reversed') return
      const amount = (minorUnits(current.amount) + minorUnits(current.fee)) / 100
      const profile = await tx.professionalProfile.update({ where: { id: payout.professionalId }, data: { accountBalance: { increment: amount } } })
      await tx.walletTransaction.create({ data: { professionalId: payout.professionalId, amount, balanceBefore: profile.accountBalance - amount, balanceAfter: profile.accountBalance, type: 'ADMIN_ADJUSTMENT', referenceId: payout.id, description: `Verified ${data.status} payout: reservation and fee restored` } })
      await tx.payoutRequest.update({ where: { id: payout.id }, data: { status: 'FAILED', paystackTransferCode: data.transfer_code, processedAt: new Date(), failureReason: `Paystack confirmed ${data.status}; wallet restored` } })
    } else if (current.status !== 'PAID') {
      await tx.payoutRequest.update({ where: { id: payout.id }, data: { status: 'PROCESSING', paystackTransferCode: data.transfer_code, failureReason: data.status === 'otp' ? 'Transfer approval required in Paystack Dashboard' : null } })
    }
  })
}

export async function reconcilePayout(id: string, retry = false) {
  const payout = await prisma.payoutRequest.findUniqueOrThrow({ where: { id } })
  if (!payout.transferReference) throw new PaymentError('Legacy payout has no durable transfer reference; reconcile it in Paystack before changing the wallet')
  try { await applyTransfer((await verifyTransfer(payout.transferReference)).data) }
  catch (error) {
    if (!(error instanceof PaystackError) || ![400, 404].includes(error.httpStatus) || !retry || payout.status !== 'PROCESSING') throw error
    // A retry always uses the original amount, recipient and reference, even after a timeout.
    if (!payout.recipientCode) {
      const recipient = await createTransferRecipient({ type: 'mobile_money', name: payout.accountName, account_number: payout.accountNumber, bank_code: payout.provider, currency: 'GHS' })
      await prisma.payoutRequest.update({ where: { id }, data: { recipientCode: recipient.data.recipient_code } })
      payout.recipientCode = recipient.data.recipient_code
    }
    await applyTransfer((await initiateTransfer({ source: 'balance', amount: minorUnits(payout.amount), recipient: payout.recipientCode, reference: payout.transferReference, currency: 'GHS' })).data)
  }
  return prisma.payoutRequest.findUniqueOrThrow({ where: { id } })
}
