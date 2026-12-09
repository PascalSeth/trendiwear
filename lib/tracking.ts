import { createHash } from 'node:crypto'
import { Prisma, UserAction, MovementTarget } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * Single source of truth for storefront tracking.
 *
 * Rules:
 *  - A "view" is one visitor looking at one target at most once per VIEW_WINDOW_MS.
 *  - Bots/crawlers and the owner's own visits are never counted.
 *  - Raw IPs are never stored (salted hash only).
 *  - Dwell / gallery / size-guide signals are ENGAGE_PRODUCT rows: they never inflate view counts.
 *  - Cart and wishlist counters are written by the cart/wishlist routes (authoritative), not the browser.
 */

export const VIEW_WINDOW_MS = 30 * 60 * 1000

const BOT_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http|java\//i

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true
  return BOT_PATTERN.test(userAgent)
}

export function hashValue(value: string): string {
  const salt = process.env.TRACKING_SALT || process.env.NEXTAUTH_SECRET || 'trendizip'
  return createHash('sha256').update(`${salt}:${value}`).digest('hex').slice(0, 32)
}

export function startOfUtcDay(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

const SOURCE_HOSTS: Array<[RegExp, string]> = [
  [/(^|\.)(instagram\.com|l\.instagram\.com)$/, 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|lm\.facebook\.com)$/, 'Facebook'],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, 'Twitter/X'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WhatsApp'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, 'Pinterest'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)(snapchat\.com)$/, 'Snapchat'],
  [/(^|\.)google\.[a-z.]+$/, 'Google Search'],
  [/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com)$/, 'Other Search'],
]

const UTM_ALIASES: Record<string, string> = {
  instagram: 'Instagram', ig: 'Instagram', facebook: 'Facebook', fb: 'Facebook',
  twitter: 'Twitter/X', x: 'Twitter/X', whatsapp: 'WhatsApp', wa: 'WhatsApp',
  tiktok: 'TikTok', pinterest: 'Pinterest', youtube: 'YouTube', snapchat: 'Snapchat',
  google: 'Google Search',
}

export function classifySource(input: {
  referrer?: string | null
  utmSource?: string | null
  internalNav?: boolean
  ownHost?: string | null
}): string {
  if (input.internalNav) return 'Internal'
  const utm = input.utmSource?.trim().toLowerCase()
  if (utm) return UTM_ALIASES[utm] || 'Other'
  if (!input.referrer) return 'Direct'

  let host = ''
  try {
    host = new URL(input.referrer).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return 'Direct'
  }

  const own = (input.ownHost || '').toLowerCase().replace(/^www\./, '').split(':')[0]
  if (host === own || host === 'localhost' || host.endsWith('trendizip.com')) return 'Internal'
  for (const [pattern, label] of SOURCE_HOSTS) if (pattern.test(host)) return label
  return 'Other'
}

export interface TrackingContext {
  userId: string | null
  /** Stable key used to de-duplicate: `u:<userId>` or anonymous browser id or IP/UA hash. */
  visitorKey: string
  sessionId: string | null
  ipHash: string
  userAgent: string
  source: string
}

const VISITOR_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/

export function buildTrackingContext(input: {
  userId: string | null
  visitorId?: unknown
  sessionId?: unknown
  ip: string
  userAgent: string
  referrer?: unknown
  utmSource?: unknown
  internalNav?: unknown
  ownHost?: string | null
}): TrackingContext {
  const anon =
    typeof input.visitorId === 'string' && VISITOR_ID_PATTERN.test(input.visitorId)
      ? `a:${input.visitorId}`
      : `h:${hashValue(`${input.ip}|${input.userAgent}`)}`

  return {
    userId: input.userId,
    visitorKey: input.userId ? `u:${input.userId}` : anon,
    sessionId:
      typeof input.sessionId === 'string' && input.sessionId.length <= 64 ? input.sessionId : null,
    ipHash: hashValue(input.ip),
    userAgent: input.userAgent.slice(0, 300),
    source: classifySource({
      referrer: typeof input.referrer === 'string' ? input.referrer.slice(0, 500) : null,
      utmSource: typeof input.utmSource === 'string' ? input.utmSource.slice(0, 60) : null,
      internalNav: input.internalNav === true,
      ownHost: input.ownHost,
    }),
  }
}

function movementData(
  ctx: TrackingContext,
  action: UserAction,
  targetType: MovementTarget,
  targetId: string,
  metadata?: Record<string, unknown>
): Prisma.UserMovementUncheckedCreateInput {
  return {
    userId: ctx.userId,
    action,
    targetType,
    targetId,
    visitorId: ctx.visitorKey,
    sessionId: ctx.sessionId,
    source: ctx.source,
    ipAddress: ctx.ipHash,
    userAgent: ctx.userAgent,
    metadata: metadata as Prisma.InputJsonValue | undefined,
  }
}

async function seenRecently(ctx: TrackingContext, action: UserAction, targetId: string) {
  const previous = await prisma.userMovement.findFirst({
    where: {
      action,
      targetId,
      visitorId: ctx.visitorKey,
      createdAt: { gte: new Date(Date.now() - VIEW_WINDOW_MS) },
    },
    select: { id: true },
  })
  return Boolean(previous)
}

type DailyField = 'views' | 'wishlists' | 'cartAdds'

async function bumpProductDaily(productId: string, professionalId: string, field: DailyField) {
  const date = startOfUtcDay()
  await prisma.productPerformance.upsert({
    where: { productId_date: { productId, date } },
    create: { productId, professionalId, date, [field]: 1 },
    update: { [field]: { increment: 1 } },
  })
}

export interface ProductRef {
  id: string
  professionalId: string
}

/** Counts a de-duplicated product view. Returns true when the view was counted. */
export async function recordProductView(ctx: TrackingContext, product: ProductRef): Promise<boolean> {
  if (ctx.userId && ctx.userId === product.professionalId) return false
  if (await seenRecently(ctx, 'VIEW_PRODUCT', product.id)) return false

  await prisma.userMovement.create({
    data: movementData(ctx, 'VIEW_PRODUCT', 'PRODUCT', product.id),
  })
  await Promise.all([
    prisma.product.update({ where: { id: product.id }, data: { viewCount: { increment: 1 } } }),
    prisma.productAnalytics.upsert({
      where: { productId: product.id },
      create: { productId: product.id, totalViews: 1 },
      update: { totalViews: { increment: 1 } },
    }),
    bumpProductDaily(product.id, product.professionalId, 'views'),
  ])
  return true
}

/** Counts a de-duplicated storefront (profile) visit for a professional's user id. */
export async function recordProfileView(ctx: TrackingContext, professionalId: string): Promise<boolean> {
  if (ctx.userId && ctx.userId === professionalId) return false
  if (await seenRecently(ctx, 'VIEW_PROFESSIONAL', professionalId)) return false

  await prisma.userMovement.create({
    data: movementData(ctx, 'VIEW_PROFESSIONAL', 'PROFESSIONAL', professionalId),
  })
  const date = startOfUtcDay()
  await Promise.all([
    prisma.profileDailyStat.upsert({
      where: { professionalId_date: { professionalId, date } },
      create: { professionalId, date, views: 1 },
      update: { views: { increment: 1 } },
    }),
    prisma.professionalAnalytics.upsert({
      where: { professionalId },
      create: { professionalId, profileViews: 1 },
      update: { profileViews: { increment: 1 } },
    }),
  ])
  return true
}

const MAX_DWELL_SECONDS = 30 * 60

/** Micro-interactions (dwell, gallery swipe, size guide...). Never counted as views. */
export async function recordProductEngagement(
  ctx: TrackingContext,
  product: ProductRef,
  kind: string,
  metadata: Record<string, unknown> = {}
) {
  if (ctx.userId && ctx.userId === product.professionalId) return
  const meta: Record<string, unknown> = { ...metadata, kind }
  if (typeof meta.dwellSeconds === 'number') {
    meta.dwellSeconds = Math.max(0, Math.min(Math.round(meta.dwellSeconds), MAX_DWELL_SECONDS))
  }
  await prisma.userMovement.create({
    data: movementData(ctx, 'ENGAGE_PRODUCT', 'PRODUCT', product.id, meta),
  })
}

export async function recordCheckoutAbandon(ctx: TrackingContext, metadata: Record<string, unknown>) {
  await prisma.userMovement.create({
    data: movementData(ctx, 'ABANDON_CHECKOUT', 'CART', 'checkout', metadata),
  })
}

function serverContext(userId: string, productSource = 'Internal'): TrackingContext {
  return {
    userId,
    visitorKey: `u:${userId}`,
    sessionId: null,
    ipHash: '',
    userAgent: 'server',
    source: productSource,
  }
}

/** Called by the cart route after a successful add. Authoritative cart-add counter. */
export async function recordCartAdd(userId: string, product: ProductRef) {
  await Promise.all([
    prisma.product.update({ where: { id: product.id }, data: { cartCount: { increment: 1 } } }),
    prisma.productAnalytics.upsert({
      where: { productId: product.id },
      create: { productId: product.id, totalCartAdds: 1 },
      update: { totalCartAdds: { increment: 1 } },
    }),
    bumpProductDaily(product.id, product.professionalId, 'cartAdds'),
    prisma.userMovement.create({
      data: movementData(serverContext(userId), 'ADD_TO_CART', 'PRODUCT', product.id),
    }),
  ])
}

/** Called by the wishlist route after a successful add (the route already bumps Product.wishlistCount). */
export async function recordWishlistAdd(userId: string, product: ProductRef) {
  await Promise.all([
    prisma.productAnalytics.upsert({
      where: { productId: product.id },
      create: { productId: product.id, totalWishlisted: 1 },
      update: { totalWishlisted: { increment: 1 } },
    }),
    bumpProductDaily(product.id, product.professionalId, 'wishlists'),
    prisma.userMovement.create({
      data: movementData(serverContext(userId), 'ADD_TO_WISHLIST', 'PRODUCT', product.id),
    }),
  ])
}
