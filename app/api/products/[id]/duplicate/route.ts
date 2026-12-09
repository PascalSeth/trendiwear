import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { mapErrorToResponse } from "@/lib/api-utils";
import { checkListingCapacity } from "@/lib/listing-capacity";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await params;
    const user = await requireRole(["PROFESSIONAL", "ADMIN", "SUPER_ADMIN"]);

    // Fetch the original product
    const originalProduct = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        categories: true,
        collections: true,
      },
    });

    if (!originalProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Check if the user owns the product (if they are a professional)
    if (user.role === "PROFESSIONAL" && originalProduct.professionalId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const duplicatedProduct = await prisma.$transaction(async (tx) => {
      if (user.role === "PROFESSIONAL") {
        await checkListingCapacity(tx, user.id);
      }
      return tx.product.create({
      data: {
        name: `Copy of ${originalProduct.name}`,
        description: originalProduct.description,
        price: originalProduct.price,
        currency: originalProduct.currency,
        stockQuantity: originalProduct.stockQuantity,
        images: originalProduct.images,
        videoUrl: originalProduct.videoUrl,
        categoryId: originalProduct.categoryId,
        categories: { connect: originalProduct.categories.map((c: { id: string }) => ({ id: c.id })) },
        collections: { connect: originalProduct.collections.map((c: { id: string }) => ({ id: c.id })) },
        professionalId: originalProduct.professionalId,
        sizes: originalProduct.sizes,
        colors: originalProduct.colors,
        material: originalProduct.material,
        careInstructions: originalProduct.careInstructions,
        estimatedDelivery: originalProduct.estimatedDelivery,
        isCustomizable: originalProduct.isCustomizable,
        isUnisex: originalProduct.isUnisex,
        isActive: false, // Start as inactive to allow review of the copy
        isInStock: originalProduct.isInStock,
        allowPickup: originalProduct.allowPickup,
        allowDelivery: originalProduct.allowDelivery,
        tags: originalProduct.tags,
        // Reset metrics
        viewCount: 0,
        wishlistCount: 0,
        cartCount: 0,
        soldCount: 0,
        submittedForShowcase: false,
        isShowcaseApproved: false,
      },
      include: {
        categories: {
            select: { name: true }
        },
        collections: {
            select: { name: true }
        },
        professional: {
            select: {
                firstName: true,
                lastName: true,
                professionalProfile: {
                    select: { businessName: true }
                }
            }
        },
        _count: {
          select: {
            wishlistItems: true,
            cartItems: true,
            orderItems: true,
          },
        },
      },
      });
    });
    return NextResponse.json(duplicatedProduct, { status: 201 });
  } catch (error: unknown) {
    const { status, message } = mapErrorToResponse(error, { route: "products.[id].duplicate.POST" });
    return NextResponse.json({ error: message }, { status });
  }
}
