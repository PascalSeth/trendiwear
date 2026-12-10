'use client'

import React, { useMemo, useRef, useState } from 'react'
import { ShoppingBag, Check, Loader2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import { useSession } from 'next-auth/react'
import { useRouter, usePathname } from 'next/navigation'
import { useCartStore } from '@/lib/stores'
import { cn } from '@/lib/utils'

interface AddToCartButtonProps {
  productId: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'overlay' | 'inline' | 'primary' | 'card'
  showText?: boolean
  addLabel?: string
  onCartChange?: (isInCart: boolean) => void
  quantity?: number
  selectedSize?: string
  selectedColor?: string
  isOutOfStock?: boolean
  onShowSelection?: () => void
  hasVariations?: boolean
}

function norm(v?: string | null): string {
  return (v || '').trim()
}

export function AddToCartButton({
  productId,
  className = '',
  size = 'md',
  variant = 'default',
  showText,
  addLabel,
  onCartChange,
  quantity = 1,
  selectedSize,
  selectedColor,
  isOutOfStock = false,
  onShowSelection,
  hasVariations = false,
}: AddToCartButtonProps) {
  const { status } = useSession()
  const router = useRouter()
  const pathname = usePathname()

  const items = useCartStore((state) => state.items)
  const addToCart = useCartStore((state) => state.addToCart)
  const setDrawerOpen = useCartStore((state) => state.setDrawerOpen)

  const pendingRef = useRef(false)
  const [isPending, setIsPending] = useState(false)

  const productInCart = useMemo(() => {
    const hasFilter = selectedSize !== undefined || selectedColor !== undefined
    if (hasFilter) {
      return items.some(
        (item) =>
          item.productId === productId &&
          norm(item.size) === norm(selectedSize) &&
          norm(item.color) === norm(selectedColor)
      )
    }
    return items.some((item) => item.productId === productId)
  }, [items, productId, selectedSize, selectedColor])

  const handleCartAction = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    // Already in bag -> open the Your Bag drawer cleanly
    if (productInCart) {
      setDrawerOpen(true)
      return
    }

    // Let guests browse sizes/colors first before requiring sign-in
    if (!isOutOfStock && hasVariations && !selectedSize && !selectedColor && onShowSelection) {
      onShowSelection()
      return
    }

    if (status === 'unauthenticated') {
      const callbackUrl = encodeURIComponent(pathname || '/')
      toast('Sign in to add items to your bag', {
        description: 'Save items to your bag and check out faster.',
        duration: 4000,
        action: {
          label: 'Sign In',
          onClick: () => router.push(`/auth/signin?callbackUrl=${callbackUrl}`),
        },
      })
      return
    }

    if (pendingRef.current) return
    if (isOutOfStock) {
      toast.error('This item is currently sold out')
      return
    }

    pendingRef.current = true
    setIsPending(true)

    try {
      const success = await addToCart(productId, quantity, selectedSize, selectedColor)
      if (success) {
        onCartChange?.(true)
        toast.success('Added to your bag', {
          duration: 2400,
          action: {
            label: 'View Bag',
            onClick: () => setDrawerOpen(true),
          },
        })
      }
    } finally {
      pendingRef.current = false
      setIsPending(false)
    }
  }

  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  }

  const buttonSizeClasses = {
    sm: 'p-2',
    md: 'p-2.5',
    lg: 'p-3',
  }

  const variantClasses = {
    default: `${buttonSizeClasses[size]} bg-stone-900 text-white rounded-full shadow-md hover:bg-black hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-200`,
    overlay: `${buttonSizeClasses[size]} bg-black/80 backdrop-blur-md text-white rounded-full shadow-2xl hover:bg-black hover:scale-110 active:scale-95 transition-all duration-300 ring-2 ring-white/20`,
    inline: 'text-stone-600 hover:text-black transition-colors duration-200',
    primary:
      'w-full bg-stone-950 hover:bg-stone-800 text-white py-3.5 px-6 rounded-full font-semibold tracking-wide flex items-center justify-center gap-2.5 shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200',
    card: 'pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/40 bg-[#FFFAEF] text-[#29271F] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/60 motion-reduce:transition-none',
  }

  const inCartClasses = {
    default: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    overlay: 'bg-emerald-600 hover:bg-emerald-700 text-white ring-emerald-300/60',
    inline: 'text-emerald-600',
    primary: '!bg-emerald-600 hover:!bg-emerald-700 !text-white',
    card: '!bg-[#EAF0E4] !text-[#2E4C24] hover:!bg-[#DDE7D4]',
  }

  const shouldShowText = showText ?? variant === 'primary'
  const actionLabel = isOutOfStock ? 'Sold Out' : addLabel || 'Add to Bag'

  return (
    <motion.button
      type="button"
      onClick={handleCartAction}
      whileTap={{ scale: 0.94 }}
      className={cn(
        'relative overflow-hidden',
        variantClasses[variant],
        className,
        productInCart && inCartClasses[variant]
      )}
      disabled={(isOutOfStock && !productInCart) || isPending}
      aria-label={productInCart ? 'In your bag — open bag' : actionLabel}
      title={productInCart ? 'In your bag — tap to view' : actionLabel}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isPending ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.14 }}
            className={shouldShowText ? 'flex items-center justify-center gap-2' : 'flex items-center justify-center'}
          >
            <Loader2 className={cn(sizeClasses[size], 'animate-spin')} />
            {shouldShowText && <span>Adding...</span>}
          </motion.span>
        ) : productInCart ? (
          <motion.span
            key="in-cart"
            initial={{ opacity: 0, scale: 0.75 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.15 }}
            className={shouldShowText ? 'flex items-center justify-center gap-2' : 'flex items-center justify-center'}
          >
            <Check className={sizeClasses[size]} strokeWidth={2.5} />
            {shouldShowText && <span>In Bag</span>}
          </motion.span>
        ) : (
          <motion.span
            key="add"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.15 }}
            className={shouldShowText ? 'flex items-center justify-center gap-2' : 'flex items-center justify-center'}
          >
            <ShoppingBag className={sizeClasses[size]} strokeWidth={2} />
            {shouldShowText && <span>{actionLabel}</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}
