import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from '@/lib/api-utils'
import type { Prisma } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10)
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10
    const authorId = searchParams.get("authorId")
    const featured = searchParams.get("featured") === "true"
    const published = searchParams.get("published") !== "false"
    const dashboard = searchParams.get("dashboard") === "true"
    const search = searchParams.get("search")
    const tags = searchParams.get("tags")?.split(",")

    const where: Prisma.BlogWhereInput = {}
    let canViewUnpublished = false
    if (dashboard || !published) {
      const session = await getAuthSession()
      canViewUnpublished = ["ADMIN", "SUPER_ADMIN"].includes(session?.user?.role || "")
    }
    if (!canViewUnpublished) where.isPublished = true
    if (authorId) where.authorId = authorId
    if (featured) where.isFeatured = true

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { excerpt: { contains: search, mode: "insensitive" } },
        { content: { contains: search, mode: "insensitive" } },
      ]
    }

    if (tags && tags.length > 0) {
      where.tags = { hasSome: tags }
    }

    const [blogs, total] = await Promise.all([
      prisma.blog.findMany({
        where,
        include: {
          author: {
            select: {
              firstName: true,
              lastName: true,
              image: true,
              professionalProfile: {
                select: { businessName: true },
              },
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      }),
      prisma.blog.count({ where }),
    ])

    return NextResponse.json({
      blogs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'blogs.GET' })
    if (status === 401) return NextResponse.json({ error: message, toast: 'You must be logged in to continue.' }, { status })
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    const body = await request.json()

    if (user.role !== "PROFESSIONAL" && !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Only professionals and admins can create blogs" }, { status: 403 })
    }

    const { title, slug, content, excerpt, imageUrl, tags, category, isPublished, isFeatured } = body

    const blog = await prisma.blog.create({
      data: {
        title,
        slug,
        content,
        excerpt,
        imageUrl,
        tags: tags || [],
        authorId: user.id,
        category,
        isPublished: ["ADMIN", "SUPER_ADMIN"].includes(user.role) ? Boolean(isPublished) : false,
        isFeatured: ["ADMIN", "SUPER_ADMIN"].includes(user.role) ? Boolean(isFeatured) : false,
      },
      include: {
        author: {
          select: {
            firstName: true,
            lastName: true,
            professionalProfile: {
              select: { businessName: true },
            },
          },
        },
      },
    })

    return NextResponse.json(blog, { status: 201 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'blogs.POST' })
    if (status === 401) return NextResponse.json({ error: message, toast: 'You must be logged in to continue.' }, { status })
    return NextResponse.json({ error: message }, { status })
  }
}
