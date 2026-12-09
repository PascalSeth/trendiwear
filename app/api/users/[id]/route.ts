import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth, requireRole } from "@/lib/auth"
import { mapErrorToResponse } from '@/lib/api-utils'
import type { Prisma } from "@prisma/client"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const currentUser = await requireAuth()

    if (currentUser.id !== id && !["ADMIN", "SUPER_ADMIN"].includes(currentUser.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        professionalProfile: {
          include: {
            socialMedia: true,
            documents: true,
            deliveryZones: true,
          },
        },
        measurements: true,
        addresses: true,
        _count: {
          select: {
            orders: true,
            products: true,
            reviews: true,
            wishlist: true,
          },
        },
      },
    })

    if (!user || user.isDeleted) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const { password: _password, ...safeUser } = user
    void _password
    return NextResponse.json(safeUser)
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'users.[id].GET' })
    if (status === 401) return NextResponse.json({ error: message, toast: 'You must be logged in to continue.' }, { status })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const currentUser = await requireAuth()
    const body = await request.json()

    if (currentUser.id !== id && !["ADMIN", "SUPER_ADMIN"].includes(currentUser.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { firstName, lastName, phone, image, profileImage, isActive, role } = body
    const resolvedImage = image !== undefined ? image : profileImage
    const updateData: Prisma.UserUpdateInput = {
      firstName,
      lastName,
      phone,
      ...(resolvedImage !== undefined && { image: resolvedImage }),
    }

    if (["ADMIN", "SUPER_ADMIN"].includes(currentUser.role)) {
      if (isActive !== undefined) updateData.isActive = isActive
      if (role !== undefined) updateData.role = role
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      include: {
        professionalProfile: true,
        measurements: true,
      },
    })

    const { password: _password, ...safeUser } = user
    void _password
    return NextResponse.json(safeUser)
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'users.[id].PUT' })
    if (status === 401) return NextResponse.json({ error: message, toast: 'You must be logged in to continue.' }, { status })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await requireRole(["ADMIN", "SUPER_ADMIN"])

    await prisma.user.update({ 
      where: { id },
      data: { isDeleted: true, isActive: false }
    })
    return NextResponse.json({ message: "User marked as deleted successfully" })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'users.[id].DELETE' })
    if (status === 401) return NextResponse.json({ error: message, toast: 'You must be logged in to continue.' }, { status })
    return NextResponse.json({ error: message }, { status })
  }
}
