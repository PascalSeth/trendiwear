import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAuth } from "@/lib/auth"
import { mapErrorToResponse } from '@/lib/api-utils'
import { recordWishlistAdd } from '@/lib/tracking'

export async function GET() {
  try {
    const user = await requireAuth()

    const wishlistItems = await prisma.wishlistItem.findMany({
      where: { userId: user.id },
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
                    rating: true,
                  },
                },
              },
            },
            _count: {
              select: {
                wishlistItems: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ items: wishlistItems })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'wishlist.GET' })
    if (status === 401) {
      return NextResponse.json({ error: message, toast: 'You must be logged in to view your wishlist.' }, { status })
    }
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth()
    const body = await request.json()
    const { productId } = body

    console.log(`User ${user.id} attempting to add product ${productId} to wishlist`)

    // Validate product exists and is active
    const product = await prisma.product.findUnique({
      where: { id: productId },
    })

    if (!product) {
      console.log(`Product ${productId} not found`)
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (!product.isActive) {
      console.log(`Product ${productId} is not active`)
      return NextResponse.json({ error: "Product is not available" }, { status: 400 })
    }

    // Check if item already exists in user's wishlist
    const existingItem = await prisma.wishlistItem.findUnique({
      where: {
        userId_productId: {
          userId: user.id,
          productId,
        },
      },
    })

    if (existingItem) {
      console.log(`Product ${productId} already in user ${user.id}'s wishlist`)
      return NextResponse.json({
        error: "Product already in wishlist",
        item: existingItem
      }, { status: 409 }) // 409 Conflict is more appropriate
    }

    console.log(`Creating wishlist item for user ${user.id} and product ${productId}`)

    // Use a transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
      // Create the wishlist item
      const wishlistItem = await tx.wishlistItem.create({
        data: {
          userId: user.id,
          productId,
        },
        include: {
          product: {
            include: {
              professional: {
                select: {
                  firstName: true,
                  lastName: true,
                  professionalProfile: {
                    select: { businessName: true },
                  },
                },
              },
            },
          },
        },
      })

      // Increment the product's wishlist count
      await tx.product.update({
        where: { id: productId },
        data: { wishlistCount: { increment: 1 } },
      })

      // Create notification for user
      await tx.notification.create({
        data: {
          userId: user.id,
          type: 'WISHLIST_SALE',
          title: 'Added to Wishlist',
          message: `"${product.name}" has been added to your wishlist. We'll notify you of any price drops!`,
          data: JSON.stringify({ productId, productName: product.name }),
        },
      })

      return wishlistItem
    })

    console.log(`Successfully added product ${productId} to user ${user.id}'s wishlist`)
    recordWishlistAdd(user.id, { id: productId, professionalId: product.professionalId }).catch(() => {})

    return NextResponse.json({ item: result }, { status: 201 })
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: 'wishlist.POST' })
    if (status === 401) {
      return NextResponse.json({ error: message, toast: 'You must be logged in to add items to your wishlist.' }, { status })
    }
    return NextResponse.json({ error: message }, { status })
  }
}
