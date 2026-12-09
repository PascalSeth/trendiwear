import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from "@/lib/api-utils"

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    const { reviewId, comment } = await request.json()

    if (typeof reviewId !== "string" || !reviewId.trim() || typeof comment !== "string" || !comment.trim()) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const review = await prisma.review.findUnique({
      where: { id: reviewId },
      select: {
        id: true,
        userId: true,
        targetId: true,
        targetType: true,
      },
    })

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 })
    }

    let canReply = ["ADMIN", "SUPER_ADMIN"].includes(user.role) || review.userId === user.id
    if (!canReply && review.targetType === "PROFESSIONAL") {
      canReply = review.targetId === user.id
    } else if (!canReply && review.targetType === "PRODUCT") {
      const product = await prisma.product.findUnique({
        where: { id: review.targetId },
        select: { professionalId: true },
      })
      canReply = product?.professionalId === user.id
    }

    if (!canReply) {
      return NextResponse.json({ error: "Forbidden: only the reviewed seller, reviewer, or an admin can reply" }, { status: 403 })
    }

    const reply = await prisma.reviewReply.create({
      data: {
        reviewId,
        userId: user.id,
        comment: comment.trim(),
      },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            image: true,
          },
        },
      },
    })

    return NextResponse.json(reply, { status: 201 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: "reviews.replies.POST" })
    return NextResponse.json({ error: message }, { status })
  }
}
