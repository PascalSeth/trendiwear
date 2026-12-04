import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from '@/lib/api-utils'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireAuth()

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        address: true,
        items: {
          include: {
            product: {
              include: {
                professional: {
                  select: {
                    firstName: true,
                    lastName: true,
                    professionalProfile: {
                      select: { 
                        businessName: true,
                        location: true,
                        latitude: true,
                        longitude: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        deliveryConfirmations: true,
        paymentEscrows: user.role === "PROFESSIONAL" ? { where: { professionalId: user.id } } : true,
        coupons: {
          include: { coupon: true },
        },
      },
    })

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    const canView =
      order.customerId === user.id ||
      order.items.some((item) => item.professionalId === user.id) ||
      ["ADMIN", "SUPER_ADMIN"].includes(user.role)

    if (!canView) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (user.role === "PROFESSIONAL") {
      const professionalTotal = order.items
        .filter(item => item.professionalId === user.id)
        .reduce((sum, item) => sum + (item.price * item.quantity), 0);
      
      const responseOrder = {
        ...order,
        subtotal: professionalTotal,
        totalPrice: professionalTotal,
        platformFee: 0,
        tax: 0,
        shippingCost: 0,
        items: order.items.filter(item => item.professionalId === user.id),
      };
      return NextResponse.json(responseOrder)
    }

    return NextResponse.json(order)
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'orders.[id].GET' })
    if (status === 401) return NextResponse.json({ error: message, toast: 'You must be logged in to continue.' }, { status })
    return NextResponse.json({ error: message }, { status })
  }
}

export { PUT } from './status/route'
