import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from '@/lib/api-utils'
import type { NotificationType } from "@prisma/client"
import type { Prisma } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth()
    const { searchParams } = new URL(request.url)
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10)
    const rawLimit = Number.parseInt(searchParams.get("limit") || "20", 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20
    const unreadOnly = searchParams.get("unreadOnly") === "true"
    const minimal = searchParams.get("minimal") === "true"

    const where: Prisma.NotificationWhereInput = { userId: user.id }
    if (unreadOnly) where.isRead = false

    const context = searchParams.get("context")
    if (context === "business") {
      // Filter for professional/business related notifications
      where.type = {
        in: [
          "ORDER_UPDATE", 
          "BOOKING_CONFIRMATION", 
          "PAYMENT_RECEIVED", 
          "REVIEW_RECEIVED", 
          "STOCK_ALERT", 
          "DELIVERY_CONFIRMATION_REQUEST", 
          "PAYMENT_RELEASED",
          "MESSAGE_RECEIVED"
        ] as NotificationType[]
      }
    } else if (context === "personal") {
      // Filter for customer/personal related notifications
      where.type = {
        in: [
          "MESSAGE_RECEIVED",
          "ORDER_UPDATE",
          "SHIPPING_UPDATE", 
          "DELIVERY_ARRIVAL", 
          "WISHLIST_SALE", 
          "PROMOTION",
          "NEW_INSPIRATION",
          "SYSTEM_UPDATE"
        ] as NotificationType[]
      }
    }

    const unreadWhere: Prisma.NotificationWhereInput = { userId: user.id, isRead: false }
    if (where.type) {
      unreadWhere.type = where.type
    }

    // OPTIMIZATION: Only count total if NOT in 'minimal' mode (typically for the bell dropdown)
    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      !minimal ? prisma.notification.count({ where }) : Promise.resolve(0),
      prisma.notification.count({ where: unreadWhere }),
    ])

    return NextResponse.json({
      notifications,
      unreadCount,
      pagination: !minimal ? { page, limit, total, pages: Math.ceil(total / limit) } : null,
    })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'notifications.GET' })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireAuth()
    const body = await request.json()
    const {
      userId,
      type,
      title,
      message,
      data,
    }: {
      userId?: string
      type: NotificationType
      title: string
      message: string
      data?: string
    } = body

    const targetUserId = userId || currentUser.id
    if (targetUserId !== currentUser.id && !["ADMIN", "SUPER_ADMIN"].includes(currentUser.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (!type || typeof title !== "string" || !title.trim() || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "type, title, and message are required" }, { status: 400 })
    }

    const notification = await prisma.notification.create({
      data: {
        userId: targetUserId,
        type,
        title: title.trim(),
        message: message.trim(),
        data,
      },
    })

    return NextResponse.json(notification, { status: 201 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'notifications.POST' })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireAuth()
    const body = await request.json()
    const { markAllAsRead, types, context } = body

    if (markAllAsRead) {
      const updateWhere: Prisma.NotificationWhereInput = { userId: user.id, isRead: false }
      
      if (context === "business") {
        updateWhere.type = {
          in: [
            "ORDER_UPDATE", 
            "BOOKING_CONFIRMATION", 
            "PAYMENT_RECEIVED", 
            "REVIEW_RECEIVED", 
            "STOCK_ALERT", 
            "DELIVERY_CONFIRMATION_REQUEST", 
            "PAYMENT_RELEASED",
            "MESSAGE_RECEIVED"
          ] as NotificationType[]
        }
      } else if (context === "personal") {
        updateWhere.type = {
          in: [
            "MESSAGE_RECEIVED",
            "ORDER_UPDATE",
            "SHIPPING_UPDATE", 
            "DELIVERY_ARRIVAL", 
            "WISHLIST_SALE", 
            "PROMOTION",
            "NEW_INSPIRATION",
            "SYSTEM_UPDATE"
          ] as NotificationType[]
        }
      }

      await prisma.notification.updateMany({
        where: updateWhere,
        data: { isRead: true },
      })

      return NextResponse.json({ message: "All notifications marked as read" })
    }

    if (types && Array.isArray(types)) {
      await prisma.notification.updateMany({
        where: { 
          userId: user.id, 
          isRead: false,
          type: { in: types }
        },
        data: { isRead: true },
      })

      return NextResponse.json({ message: `Notifications for ${types.join(', ')} marked as read` })
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'notifications.PUT' })
    return NextResponse.json({ error: message }, { status })
  }
}
