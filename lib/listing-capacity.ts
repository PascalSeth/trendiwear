import type { Prisma } from '@prisma/client'
import { HttpError } from './errors'
import { lockPayment } from './payments/locking'

export async function checkListingCapacity(tx: Prisma.TransactionClient, userId: string) {
  await lockPayment(tx, 'listings:' + userId)
  const profile = await tx.professionalProfile.findUniqueOrThrow({
    where: { userId }, select: { subscription: { include: { tier: true } } }
  })
  const subscription = profile.subscription
  const limit = subscription?.status === 'ACTIVE' && subscription.nextRenewalDate > new Date()
    ? subscription.tier.monthlyListings : 15
  const products = await tx.product.count({ where: { professionalId: userId, isActive: true, isDeleted: false } })
  const services = await tx.professionalService.count({ where: { professionalId: userId, isActive: true } })
  if (products + services >= limit) throw new HttpError('Your shop has reached its limit of ' + limit + ' active listings. Archive a listing or choose a larger plan.', 403)
}
