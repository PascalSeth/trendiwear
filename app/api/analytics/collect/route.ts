// app/api/analytics/collect/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getAuthSession } from '@/lib/auth'
import {
  buildTrackingContext,
  isBotUserAgent,
  recordCheckoutAbandon,
  recordProductEngagement,
  recordProductView,
  recordProfileView,
} from '@/lib/tracking'

interface IncomingEvent {
  type?: string
  productId?: string
  professionalId?: string
  metadata?: Record<string, unknown>
}

const MAX_EVENTS = 30
const ENGAGEMENT_KINDS: Record<string, string> = {
  DWELL: 'dwell',
  GALLERY_SWIPE: 'gallery_swipe',
  SIZE_GUIDE_OPENED: 'size_guide',
  BESPOKE_TOGGLED: 'bespoke_toggle',
}

function cleanMetadata(meta: unknown): Record<string, unknown> {
  if (!meta || typeof meta !== 'object') return {}
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(meta as Record<string, unknown>).slice(0, 10)) {
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value
    else if (typeof value === 'boolean') out[key] = value
    else if (typeof value === 'string') out[key] = value.slice(0, 120)
  }
  return out
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null)
    if (!body || !Array.isArray(body.events) || body.events.length === 0) {
      return NextResponse.json({ success: true, counted: 0 })
    }

    const userAgent = req.headers.get('user-agent') || ''
    if (isBotUserAgent(userAgent)) return NextResponse.json({ success: true, counted: 0 })

    let userId: string | null = null
    try {
      const session = await getAuthSession()
      if (session?.user && 'id' in session.user) userId = (session.user as { id: string }).id
    } catch {
      // guest shopper
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown'
    const ctx = buildTrackingContext({
      userId,
      visitorId: body.visitorId,
      sessionId: body.sessionId,
      ip,
      userAgent,
      referrer: body.referrer,
      utmSource: body.utmSource,
      internalNav: body.internalNav,
      ownHost: req.headers.get('host'),
    })

    const events: IncomingEvent[] = body.events.slice(0, MAX_EVENTS)

    // Resolve real products / professionals in one shot so unknown ids are ignored.
    const productIds = [...new Set(events.map((e) => e.productId).filter((v): v is string => typeof v === 'string'))]
    const profileIds = [
      ...new Set(
        events.filter((e) => e.type === 'PROFILE_VIEW').map((e) => e.professionalId).filter((v): v is string => typeof v === 'string')
      ),
    ]
    const [products, profiles] = await Promise.all([
      productIds.length
        ? prisma.product.findMany({ where: { id: { in: productIds }, isActive: true }, select: { id: true, professionalId: true } })
        : [],
      profileIds.length
        ? prisma.professionalProfile.findMany({ where: { userId: { in: profileIds } }, select: { userId: true } })
        : [],
    ])
    const productMap = new Map(products.map((p) => [p.id, p]))
    const profileSet = new Set(profiles.map((p) => p.userId))

    let counted = 0
    for (const evt of events) {
      const type = evt.type || ''
      if (type === 'IMPRESSION') {
        const product = evt.productId ? productMap.get(evt.productId) : undefined
        if (product && (await recordProductView(ctx, product))) counted++
      } else if (type === 'PROFILE_VIEW') {
        if (evt.professionalId && profileSet.has(evt.professionalId) && (await recordProfileView(ctx, evt.professionalId))) counted++
      } else if (ENGAGEMENT_KINDS[type]) {
        const product = evt.productId ? productMap.get(evt.productId) : undefined
        if (!product) continue
        const meta = cleanMetadata(evt.metadata)
        if (type === 'DWELL') {
          const seconds = Number(meta.dwellSeconds)
          if (!Number.isFinite(seconds) || seconds < 2) continue
        }
        await recordProductEngagement(ctx, product, ENGAGEMENT_KINDS[type], {
          ...meta,
          ...(type === 'SIZE_GUIDE_OPENED' ? { isSizeGuideOpened: true } : {}),
          ...(type === 'BESPOKE_TOGGLED' ? { isBespokeToggled: true } : {}),
        })
        counted++
      } else if (type === 'CHECKOUT_DROP') {
        await recordCheckoutAbandon(ctx, cleanMetadata(evt.metadata))
        counted++
      }
      // ADD_TO_CART is intentionally ignored: the cart API is the only writer for cart counters.
    }

    return NextResponse.json({ success: true, counted })
  } catch (err) {
    console.error('Telemetry collection error:', err)
    return NextResponse.json({ success: false, error: 'Ingestion failed' }, { status: 500 })
  }
}
