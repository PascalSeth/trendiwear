import type React from 'react'
import type { ProductCard } from '@/components/common/ProductCard'

export interface Product {
   id: string
   name: string
   description: string
   price: number
   currency: string
   stockQuantity: number
   images: string[]
   videoUrl?: string
   sizes: string[]
   colors: string[]
   material?: string
   careInstructions?: string
   estimatedDelivery?: number
   isCustomizable: boolean
   isPreorder: boolean
   tags: string[]
   isActive: boolean
   isInStock: boolean
   viewCount: number
   soldCount: number
   createdAt: string
   categories: {
      id: string
      name: string
      slug: string
   }[]
   collections: {
      id: string
      name: string
      slug: string
   }[]
   professional: {
      id: string
      userId: string
      firstName: string
      lastName: string
      role: string
      professionalProfile?: {
         slug: string
         businessName: string
         businessImage: string
         rating: number
         totalReviews: number
         isVerified?: boolean
         bio?: string
         location?: string
      }
   }
   _count: {
      wishlistItems: number
      cartItems: number
      orderItems: number
      reviews: number
   }
   effectivePrice?: number
   isDiscountActive?: boolean
   discountAmount?: number
   discountPercentage?: number | null
   discountEndDate?: string | null
   isOnSale?: boolean
   allowPickup: boolean
   allowDelivery: boolean
}

export interface ReviewReply {
   id: string
   comment: string
   createdAt: string
   user: {
      id: string
      firstName: string
      lastName: string
      profileImage?: string
   }
}

export interface Review {
   id: string
   rating: number
   title?: string
   comment?: string
   images: string[]
   isVerified: boolean
   createdAt: string
   user: {
      firstName: string
      lastName: string
      profileImage?: string
   }
   replyText?: string
   repliedAt?: string
   replyUser?: {
      firstName: string
      lastName: string
      profileImage?: string
   }
   replies: ReviewReply[]
}

export interface ProductClientProps {
   initialProduct: Product;
   initialReviews: Review[];
   isLoggedIn: boolean;
   hasPurchased: boolean;
   hasReviewed: boolean;
   reviewSummary?: { average: number | null; total: number };
   relatedProducts?: React.ComponentProps<typeof ProductCard>['item'][];
}

