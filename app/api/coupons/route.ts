import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/auth"
import { mapErrorToResponse } from "@/lib/api-utils"
import type { CouponType, Prisma } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "SUPER_ADMIN"])
    const { searchParams } = new URL(request.url)
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10)
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10
    const active = searchParams.get("active")

    const where: Prisma.CouponWhereInput = {}
    if (active !== null) where.isActive = active === "true"

    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        include: {
          _count: {
            select: { orders: true },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.coupon.count({ where }),
    ])

    return NextResponse.json({
      coupons,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: "coupons.GET" })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "SUPER_ADMIN"])
    const body = await request.json()

    const {
      code,
      description,
      type,
      value,
      minOrderAmount,
      maxDiscount,
      usageLimit,
      validFrom,
      validUntil,
      applicableCategories,
      applicableProfessionals,
    }: {
      code: string
      description?: string
      type: CouponType
      value: number
      minOrderAmount?: number
      maxDiscount?: number
      usageLimit?: number
      validFrom: string
      validUntil: string
      applicableCategories?: string[]
      applicableProfessionals?: string[]
    } = body

    const trimmedCode = typeof code === "string" ? code.trim().toUpperCase() : ""
    if (!trimmedCode) {
      return NextResponse.json({ error: "Coupon code is required" }, { status: 400 })
    }
    if (type !== "PERCENTAGE" && type !== "FIXED_AMOUNT") {
      return NextResponse.json({ error: "Invalid coupon type" }, { status: 400 })
    }
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return NextResponse.json({ error: "Coupon value must be a positive number" }, { status: 400 })
    }
    if (type === "PERCENTAGE" && value > 100) {
      return NextResponse.json({ error: "Percentage discount cannot exceed 100" }, { status: 400 })
    }
    if (minOrderAmount !== undefined && (typeof minOrderAmount !== "number" || !Number.isFinite(minOrderAmount) || minOrderAmount < 0)) {
      return NextResponse.json({ error: "Invalid minOrderAmount" }, { status: 400 })
    }
    if (maxDiscount !== undefined && (typeof maxDiscount !== "number" || !Number.isFinite(maxDiscount) || maxDiscount < 0)) {
      return NextResponse.json({ error: "Invalid maxDiscount" }, { status: 400 })
    }
    if (usageLimit !== undefined && (typeof usageLimit !== "number" || !Number.isInteger(usageLimit) || usageLimit < 1)) {
      return NextResponse.json({ error: "usageLimit must be a positive integer" }, { status: 400 })
    }

    const fromDate = new Date(validFrom)
    const untilDate = new Date(validUntil)
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(untilDate.getTime()) || fromDate >= untilDate) {
      return NextResponse.json({ error: "validFrom must be before validUntil" }, { status: 400 })
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: trimmedCode,
        description,
        type,
        value,
        minOrderAmount,
        maxDiscount,
        usageLimit,
        validFrom: fromDate,
        validUntil: untilDate,
        applicableCategories: Array.isArray(applicableCategories) ? applicableCategories : [],
        applicableProfessionals: Array.isArray(applicableProfessionals) ? applicableProfessionals : [],
        createdBy: user.id,
      },
    })

    return NextResponse.json(coupon, { status: 201 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: "coupons.POST" })
    return NextResponse.json({ error: message }, { status })
  }
}
