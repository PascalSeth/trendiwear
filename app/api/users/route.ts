import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/auth"
import { mapErrorToResponse } from "@/lib/api-utils"
import { Role, type Prisma } from "@prisma/client"

const VALID_ROLES = new Set<string>(Object.values(Role))

export async function GET(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "SUPER_ADMIN"])

    const { searchParams } = new URL(request.url)
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10)
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10
    const role = searchParams.get("role") as Role | null
    const search = searchParams.get("search")

    const where: Prisma.UserWhereInput = {}
    if (role && VALID_ROLES.has(role)) where.role = role
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ]
    }

    const [rawUsers, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          professionalProfile: true,
          _count: {
            select: {
              orders: true,
              products: true,
              reviews: true,
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count({ where }),
    ])

    const users = rawUsers.map(({ password: _p, ...safeUser }) => {
      void _p
      return safeUser
    })

    return NextResponse.json({
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'users.GET' })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["ADMIN", "SUPER_ADMIN"])

    const body = await request.json()
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : ""
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : ""
    const role: Role = typeof body.role === "string" && VALID_ROLES.has(body.role)
      ? (body.role as Role)
      : "CUSTOMER"

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 })
    }
    if (!firstName || !lastName) {
      return NextResponse.json({ error: "firstName and lastName are required" }, { status: 400 })
    }

    const user = await prisma.user.create({
      data: { email, firstName, lastName, role },
    })

    const { password: _p, ...safeUser } = user
    void _p
    return NextResponse.json(safeUser, { status: 201 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'users.POST' })
    return NextResponse.json({ error: message }, { status })
  }
}
