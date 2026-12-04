import type { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { requireAuth } from './auth'
import prisma from './prisma'
import { lockPayment } from './payments/locking'
import plans from './seller-plans.json'

type Kind = 'messages' | 'reports' | 'photos'
type Client = Prisma.TransactionClient

export function addMonths(start: Date, months: number) {
  const end = new Date(start)
  end.setUTCDate(1)
  end.setUTCMonth(end.getUTCMonth() + months + 1, 0)
  end.setUTCDate(Math.min(start.getUTCDate(), end.getUTCDate()))
  return end
}

async function account(tx: Client, userId: string) {
  const profile = await tx.professionalProfile.findUnique({ where: { userId }, select: { id: true } })
  if (!profile) throw new PlanError('Open a professional shop to use seller tools.', 403)
  await lockPayment(tx, 'subscription:' + profile.id)
  const seller = await tx.professionalProfile.findUniqueOrThrow({ where: { id: profile.id }, include: { subscription: { include: { tier: true } } } })
  const now = new Date()
  const sub = seller.subscription
  const active = sub?.status === 'ACTIVE' && sub.currentAmount > 0 && sub.nextRenewalDate > now ? sub : null
  const current = plans.find(p => p.name === active?.tier.name)
  // Paid legacy memberships keep their original tier and tools through renewal.
  const legacy = Boolean(active && active.currentAmount > 0 && !current)
  const plan = current ?? (legacy ? plans[2] : plans[0])
  const anchor = active?.startDate ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  let months = (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + now.getUTCMonth() - anchor.getUTCMonth()
  if (addMonths(anchor, months) > now) months--
  const period = addMonths(anchor, Math.max(0, months)).toISOString()
  let used = seller.aiCreditsUsedThisMonth
  let balance = seller.aiCreditsBalance
  const reset = seller.lastCreditResetDate
  if ((active && current && (!reset || reset < new Date(period))) ||
      (!active && sub && (!reset || reset < sub.nextRenewalDate))) {
    used = 0
    balance = active?.tier.aiCreditsLimit ?? 0
    await tx.professionalProfile.update({ where: { id: seller.id }, data: {
      aiCreditsBalance: balance, aiCreditsUsedThisMonth: 0, lastCreditResetDate: now
    } })
  }
  return { id: seller.id, plan, legacy, period, balance, used, active, reset: active ? period : 'free' }
}

function key(professionalId: string, period: string, kind: string) {
  return { professionalId_period_kind: { professionalId, period, kind } }
}
async function count(tx: Client, id: string, period: string, kind: string) {
  return (await tx.sellerAllowance.findUnique({ where: key(id, period, kind) }))?.used ?? 0
}
export async function sellerUsage(userId: string) {
  return prisma.$transaction(async tx => {
    const a = await account(tx, userId)
    const reportPeriod = a.active ? a.period : 'welcome'
    return {
      planName: a.active?.tier.name ?? 'Free', legacy: a.legacy,
      aiCreditsBalance: a.balance + await count(tx, a.id, 'wallet', 'photos'),
      aiCreditsUsedThisMonth: a.used,
      aiCreditsLimit: a.active?.tier.aiCreditsLimit ?? 0,
      messagesRemaining: Math.max(0, a.plan.messages - await count(tx, a.id, a.period, 'messages')),
      reportsRemaining: Math.max(0, a.plan.reports - await count(tx, a.id, reportPeriod, 'reports')),
    }
  }, { maxWait: 15000, timeout: 20000 })
}

export async function planAccess(user: { id: string; role: string }, required: 'paid' | 'Ultra') {
  if (['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return null
  const sub = await prisma.subscription.findFirst({ where: { currentAmount: { gt: 0 },
    professional: { userId: user.id }, status: 'ACTIVE', nextRenewalDate: { gt: new Date() }
  }, include: { tier: true } })
  const entitled = sub && sub.tier.name !== 'Free' && (required === 'paid' || sub.tier.name === 'Ultra' || !plans.some(p => p.name === sub.tier.name))
  return entitled ? null : NextResponse.json({ error: required === 'Ultra' ? 'This feature is included in Ultra.' : 'This feature is included in Plus and Ultra.' }, { status: 403 })
}

class PlanError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}
async function reserve(userId: string, kind: Kind, cost: number, required?: 'paid' | 'Ultra') {
  return prisma.$transaction(async tx => {
    const a = await account(tx, userId)
    if (kind === 'photos' && a.legacy && cost === 4) cost = 2
    if (!a.legacy && ((required === 'paid' && !a.active) || (required === 'Ultra' && a.plan.name !== 'Ultra'))) {
      throw new PlanError(required === 'Ultra' ? 'This tool is included in Ultra.' : 'This tool is included in Plus and Ultra.', 403)
    }
    const period = kind === 'reports' && !a.active ? 'welcome' : a.period
    let included = 0
    let extra = 0
    if (kind === 'photos') {
      included = Math.min(a.balance, cost)
      extra = cost - included
      if (extra > await count(tx, a.id, 'wallet', 'photos')) throw new PlanError('You need ' + cost + ' Fashion Studio credits for this edit. Visit Membership to add credits.', 402)
      if (extra) await tx.sellerAllowance.update({ where: key(a.id, 'wallet', 'photos'), data: { used: { decrement: extra } } })
      await tx.professionalProfile.update({ where: { id: a.id }, data: {
        aiCreditsBalance: { decrement: included }, aiCreditsUsedThisMonth: { increment: included }
      } })
    } else if (!a.legacy) {
      if (await count(tx, a.id, period, kind) + cost > a.plan[kind]) {
        throw new PlanError(kind === 'messages' ? 'You have used your monthly Trendibot AI messages.' : 'You have used your available market research reports.', 402)
      }
      await tx.sellerAllowance.upsert({ where: key(a.id, period, kind), create: { professionalId: a.id, period, kind, used: cost }, update: { used: { increment: cost } } })
    }
    return { userId, kind, cost, period, included, extra, id: a.id, reset: a.reset, legacy: a.legacy }
  }, { maxWait: 15000, timeout: 20000 })
}

async function refund(r: Awaited<ReturnType<typeof reserve>>) {
  await prisma.$transaction(async tx => {
    const a = await account(tx, r.userId)
    if (r.kind === 'photos') {
      if (r.extra) await tx.sellerAllowance.update({ where: key(r.id, 'wallet', 'photos'), data: { used: { increment: r.extra } } })
      if (r.included && a.reset === r.reset) await tx.professionalProfile.update({ where: { id: a.id }, data: {
        aiCreditsBalance: { increment: r.included }, aiCreditsUsedThisMonth: { decrement: r.included }
      } })
    } else if (!r.legacy) {
      await tx.sellerAllowance.update({ where: key(r.id, r.period, r.kind), data: { used: { decrement: r.cost } } })
    }
  }, { maxWait: 15000, timeout: 20000 })
}

export async function withAllowance(kind: Kind, run: () => Promise<Response>, cost = 1, required?: 'paid' | 'Ultra') {
  let reservation: Awaited<ReturnType<typeof reserve>> | undefined
  try {
    const user = await requireAuth()
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      reservation = await reserve(user.id, kind, cost, required)
    }
    const response = await run()
    if (!response.ok && reservation) {
      const failed = reservation
      reservation = undefined
      await refund(failed)
    }
    return response
  } catch (error) {
    if (reservation) await refund(reservation)
    const status = error instanceof PlanError ? error.status : Number((error as {status?: number}).status) || 500
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to process request.' }, { status })
  }
}
