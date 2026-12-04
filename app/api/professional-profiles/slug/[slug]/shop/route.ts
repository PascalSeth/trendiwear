import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

import { getProductPricing } from "@/lib/product-presentation"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params

    // Get profile using the same logic as the existing slug route
    const profileResponse = await fetch(`${request.nextUrl.origin}/api/professional-profiles/slug/${slug}`)
    if (!profileResponse.ok) {
      return NextResponse.json({ error: "Professional profile not found" }, { status: 404 })
    }
    const profile = await profileResponse.json()

    // Get products by professional ID
    const products = await prisma.product.findMany({
      where: {
        professionalId: profile.userId,
        isActive: true,

      },
      include: {
        categories: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        collections: {
          select: {
            name: true,
          },
        },
        professional: {
          select: {
            firstName: true,
            lastName: true,
            professionalProfile: {
              select: {
                businessName: true,
                businessImage: true,
                rating: true,
                totalReviews: true,
                isVerified: true,
              },
            },
          },
        },
        _count: {
          select: {
            wishlistItems: true,
            cartItems: true,
            orderItems: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // Calculate discount fields for each product
    const productsWithDiscount = products.map((product) => {
      const { effectivePrice, isDiscountActive, discountAmount } = getProductPricing(product)
      return {
        ...product,
        effectivePrice,
        isDiscountActive,
        discountAmount,
      }
    })

    // Get unique categories from all associated products
    interface CategoryItem {
      id: string;
      name: string;
      slug: string;
    }
    const catIdSet = new Set<string>();
    products.forEach(p => {
      p.categories.forEach((c: CategoryItem) => catIdSet.add(c.id));
    });

    const catIdList = Array.from(catIdSet);
    const dbCategories = await prisma.category.findMany({
      where: { id: { in: catIdList } },
      select: { id: true, name: true, slug: true, imageUrl: true }
    });

    const resolvedCategories = dbCategories.map(cat => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      imageUrl: cat.imageUrl || null,
      productCount: products.filter(p => p.categories.some((c: CategoryItem) => c.id === cat.id)).length,
    }));

    return NextResponse.json({
      profile,
      products: productsWithDiscount,
      categories: resolvedCategories,
      stats: {
        totalProducts: products.length,
        totalCategories: resolvedCategories.length,
      },
    })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred"
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}