import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from "@/lib/api-utils"
import type { Prisma } from "@prisma/client"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const session = await getAuthSession()

    const profile = await prisma.professionalProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            image: true,
            email: true,
            phone: true,
          },
        },
        socialMedia: true,
        documents: true,
        deliveryZones: true,
      },
    })

    if (!profile || profile.isDeleted) {
      return NextResponse.json({ error: "Professional profile not found" }, { status: 404 })
    }

    const isOwnerOrAdmin =
      session?.user?.id === profile.userId ||
      ["ADMIN", "SUPER_ADMIN"].includes(session?.user?.role || "")

    if (!isOwnerOrAdmin) {
      const {
        documents: _docs,
        accountBalance: _bal,
        momoNumber: _momo,
        momoProvider: _provider,
        paystackRecipientCode: _rec,
        paymentSetupComplete: _paySetup,
        creditScore: _credit,
        user: { email: _email, phone: _phone, ...publicUser },
        ...publicProfile
      } = profile
      void _docs
      void _bal
      void _momo
      void _provider
      void _rec
      void _paySetup
      void _credit
      void _email
      void _phone

      return NextResponse.json({
        ...publicProfile,
        user: publicUser,
      })
    }

    return NextResponse.json(profile)
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'professional-profiles.[id].GET' })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireAuth()
    const body = await request.json()

    const existingProfile = await prisma.professionalProfile.findUnique({
      where: { id },
    })

    if (!existingProfile || existingProfile.isDeleted) {
      return NextResponse.json({ error: "Professional profile not found" }, { status: 404 })
    }

    const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(user.role)
    if (existingProfile.userId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Explicitly whitelist editable fields to prevent mass assignment
    const updateData: Prisma.ProfessionalProfileUpdateInput = {}
    if (typeof body.businessName === "string") updateData.businessName = body.businessName.trim()
    if (typeof body.slug === "string" && body.slug.trim()) {
      const cleanSlug = body.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/(^-|-$)/g, "")
      if (cleanSlug && cleanSlug !== existingProfile.slug) {
        const taken = await prisma.professionalProfile.findFirst({
          where: { slug: cleanSlug, id: { not: id } },
          select: { id: true },
        })
        if (taken) {
          return NextResponse.json({ error: "That studio URL is already taken." }, { status: 409 })
        }
        updateData.slug = cleanSlug
      }
    }
    if (body.coverImage === null || typeof body.coverImage === "string") updateData.coverImage = body.coverImage
    if (body.bio === null || typeof body.bio === "string") updateData.bio = body.bio
    if (body.location === null || typeof body.location === "string") updateData.location = body.location
    if (body.workingHours === null || typeof body.workingHours === "string") updateData.workingHours = body.workingHours
    if (Array.isArray(body.interiorImages)) {
      updateData.interiorImages = body.interiorImages.filter((u: unknown): u is string => typeof u === "string")
    }
    if (typeof body.experience === "number" && Number.isFinite(body.experience) && body.experience >= 0) {
      updateData.experience = Math.floor(body.experience)
    }
    if (Array.isArray(body.galleryImages)) {
      updateData.galleryImages = body.galleryImages.filter((u: unknown): u is string => typeof u === "string")
    }
    if (typeof body.latitude === "number" && Number.isFinite(body.latitude)) updateData.latitude = body.latitude
    if (typeof body.longitude === "number" && Number.isFinite(body.longitude)) updateData.longitude = body.longitude
    if (body.availability !== undefined) updateData.availability = body.availability
    if (typeof body.isActive === "boolean") updateData.isActive = body.isActive
    if (typeof body.specializationId === "string" && body.specializationId.trim()) {
      updateData.specialization = { connect: { id: body.specializationId } }
    }

    if (Array.isArray(body.socialMedia)) {
      const validSocials = body.socialMedia
        .filter(
          (s: unknown): s is { platform: string; url: string } =>
            typeof s === "object" &&
            s !== null &&
            typeof (s as { platform?: unknown }).platform === "string" &&
            typeof (s as { url?: unknown }).url === "string" &&
            (s as { platform: string }).platform.trim().length > 0 &&
            (s as { url: string }).url.trim().length > 0
        )
        .map((s: { platform: string; url: string }) => ({
          platform: s.platform.trim(),
          url: s.url.trim(),
        }))
      updateData.socialMedia = {
        deleteMany: {},
        create: validSocials,
      }
    }

    if (isAdmin) {
      if (typeof body.isVerified === "boolean") updateData.isVerified = body.isVerified
    }

    const unifiedPhoto = body.image !== undefined ? body.image : body.businessImage
    if (unifiedPhoto === null || typeof unifiedPhoto === "string") {
      await prisma.user.update({
        where: { id: existingProfile.userId },
        data: { image: unifiedPhoto },
      })
    }

    const profile = await prisma.professionalProfile.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: { firstName: true, lastName: true, image: true },
        },
        socialMedia: true,
        deliveryZones: true,
      },
    })

    return NextResponse.json(profile)
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'professional-profiles.[id].PUT' })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireAuth()

    const existingProfile = await prisma.professionalProfile.findUnique({
      where: { id },
    })

    if (!existingProfile || existingProfile.isDeleted) {
      return NextResponse.json({ error: "Professional profile not found" }, { status: 404 })
    }

    if (existingProfile.userId !== user.id && !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.professionalProfile.update({
      where: { id },
      data: { isDeleted: true },
    })

    return NextResponse.json({ message: "Professional profile deleted successfully" })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'professional-profiles.[id].DELETE' })
    return NextResponse.json({ error: message }, { status })
  }
}
