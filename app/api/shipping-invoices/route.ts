import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from "@/lib/api-utils"
import { lockPayment } from "@/lib/payments/locking"

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()

    // Ensure only Professionals or Admins can issue invoices
    if (!["PROFESSIONAL", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { orderId, amount } = body

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 })
    }

    // Amount can be 0 only if the user selected PICKUP
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: "valid amount is required" }, { status: 400 })
    }

    // Verify order exists and seller owns at least one item in it
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        customer: true,
      }
    })

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    if (order.paymentStatus !== 'PAID') {
      return NextResponse.json({ error: "Cannot issue shipping invoice for an unpaid order" }, { status: 400 })
    }

    if (['CANCELLED', 'REFUNDED'].includes(order.status)) {
      return NextResponse.json({ error: `Cannot issue shipping invoice for a ${order.status} order` }, { status: 400 })
    }

    // Check if seller owns items in this order
    const hasItems = order.items.some(item => item.professionalId === user.id)
    if (!hasItems && !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden: You don't own items in this order" }, { status: 403 })
    }

    // Ensure customer didn't select pickup if charging a shipping fee
    const isPickup = order.deliveryMethod === 'PICKUP'
    if (isPickup && amount > 0) {
      return NextResponse.json(
        { error: "Customer selected PICKUP for this order. Shipping amount must be 0." },
        { status: 400 }
      )
    }
    if (!isPickup && amount === 0) {
      return NextResponse.json(
        { error: "Shipping amount must be greater than 0 for delivery orders." },
        { status: 400 }
      )
    }

    // Prevent duplicate active invoices atomically
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)
    const initialStatus = amount === 0 && isPickup ? 'PAID' : 'PENDING'

    const invoice = await prisma.$transaction(async (tx) => {
      await lockPayment(tx, `shipping-invoice:${orderId}:${user.id}`)

      const existingActive = await tx.shippingInvoice.findFirst({
        where: {
          orderId,
          professionalId: user.id,
          status: 'PENDING',
        }
      })

      if (existingActive) {
        throw Object.assign(new Error("Active invoice already exists for this order"), { status: 409 })
      }

      return tx.shippingInvoice.create({
        data: {
          orderId,
          professionalId: user.id,
          amount,
          status: initialStatus,
          expiresAt,
          pickupReady: isPickup,
        }
      })
    })

    // Note: The logic for handling pre-order completion (notifying buyer) goes here.
    // E.g. Send email "Your pre-order has arrived! Pay shipping or come pick it up."
    await prisma.notification.create({
      data: {
        userId: order.customerId,
        type: 'ORDER_UPDATE',
        title: isPickup ? 'Pre-order Ready for Pickup' : 'Shipping Invoice Issued',
        message: isPickup 
          ? `Your pre-order for Order #${order.id.slice(0, 8)} has arrived and is ready for pickup!`
          : `Your pre-order for Order #${order.id.slice(0, 8)} has arrived. Please pay the shipping balance of GHS ${amount.toFixed(2)} within 7 days.`,
        data: JSON.stringify({ invoiceId: invoice.id, orderId }),
      }
    })

    return NextResponse.json({
      success: true,
      message: isPickup ? "Pickup notification sent" : "Shipping invoice issued successfully",
      invoice
    })

  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'shipping-invoices.POST' })
    return NextResponse.json({ error: message }, { status })
  }
}
