'use client'

import React, { useMemo, useState } from 'react'
import {
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Truck,
  Store,
  Lock,
  MapPin,
} from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import {
  useCartStore,
  selectCartItems,
  selectCartSummary,
  selectCartLoading,
  type CartItem,
} from '@/lib/stores'

export default function CartPage() {
  const cartItems = useCartStore(selectCartItems)
  const summary = useCartStore(selectCartSummary)
  const isLoading = useCartStore(selectCartLoading)
  const updateQuantity = useCartStore((state) => state.updateQuantity)
  const removeItem = useCartStore((state) => state.removeItem)

  const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set())
  const [isProcessing, setIsProcessing] = useState(false)
  const router = useRouter()

  const markUpdating = (itemId: string, active: boolean) => {
    setUpdatingItems((prev) => {
      const next = new Set(prev)
      if (active) next.add(itemId)
      else next.delete(itemId)
      return next
    })
  }

  const handleUpdateQuantity = async (itemId: string, newQuantity: number) => {
    if (updatingItems.has(itemId) || itemId.startsWith('temp-')) return
    markUpdating(itemId, true)
    try {
      if (newQuantity < 1) {
        const ok = await removeItem(itemId)
        if (ok) toast('Removed from bag', { duration: 1800 })
      } else {
        await updateQuantity(itemId, newQuantity)
      }
    } catch {
      toast.error('Failed to update quantity')
    } finally {
      markUpdating(itemId, false)
    }
  }

  const handleRemoveItem = async (itemId: string) => {
    if (updatingItems.has(itemId) || itemId.startsWith('temp-')) return
    markUpdating(itemId, true)
    try {
      const ok = await removeItem(itemId)
      if (ok) toast('Item removed from bag', { duration: 1800 })
    } catch {
      toast.error('Failed to remove item')
    } finally {
      markUpdating(itemId, false)
    }
  }

  // Group bag items by studio/seller for a cleaner, marketplace-grade review
  const groupedByStudio = useMemo(() => {
    const map = new Map<
      string,
      {
        studioName: string
        location: string | null
        allowDelivery: boolean
        allowPickup: boolean
        items: CartItem[]
      }
    >()

    for (const item of cartItems) {
      const prof = item.product?.professional
      const studioName =
        prof?.professionalProfile?.businessName ||
        `${prof?.firstName || ''} ${prof?.lastName || ''}`.trim() ||
        'TrendiZip Studio'
      const key = studioName.toLowerCase()
      const existing = map.get(key)
      if (existing) {
        existing.items.push(item)
        existing.allowDelivery = existing.allowDelivery || Boolean(item.product?.allowDelivery)
        existing.allowPickup = existing.allowPickup || Boolean(item.product?.allowPickup)
      } else {
        map.set(key, {
          studioName,
          location: prof?.professionalProfile?.location || null,
          allowDelivery: Boolean(item.product?.allowDelivery),
          allowPickup: Boolean(item.product?.allowPickup),
          items: [item],
        })
      }
    }
    return Array.from(map.values())
  }, [cartItems])

  const itemCount =
    summary?.itemCount ?? cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal =
    summary?.subtotal ??
    cartItems.reduce(
      (sum, item) =>
        sum + (item.product.effectivePrice || item.product.price) * item.quantity,
      0
    )
  const handlingFee = Math.round(subtotal * 0.03 * 100) / 100
  const estimatedTotal =
    summary?.estimatedTotal ?? Math.round((subtotal + handlingFee) * 100) / 100

  const handleCheckout = () => {
    setIsProcessing(true)
    router.push('/checkout')
  }

  // Loading Skeleton
  if (isLoading && cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-[#FDFBF8] pt-24 pb-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="h-10 w-56 rounded-xl bg-stone-200/70 animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="h-40 rounded-3xl bg-white border border-stone-200/60 animate-pulse" />
              ))}
            </div>
            <div className="lg:col-span-4 h-80 rounded-3xl bg-white border border-stone-200/60 animate-pulse" />
          </div>
        </div>
      </div>
    )
  }

  // Empty Bag State
  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-[#FDFBF8] pt-24 pb-20">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 py-16">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-stone-200/80 bg-white px-6 py-14 sm:px-12 text-center shadow-[0_14px_40px_-20px_rgba(28,25,23,0.12)]"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#6B1D2F]/10 text-[#6B1D2F]">
              <ShoppingBag className="h-7 w-7" strokeWidth={1.6} />
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-stone-950">
              Your bag is empty
            </h1>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-stone-500">
              Explore handcrafted collections, tailored pieces, and ready-to-wear drops from verified studios.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/shopping"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] hover:brightness-110 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_26px_-10px_rgba(107,29,47,0.55)] transition-all"
              >
                <span>Explore Collection</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/discover"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-stone-200 bg-stone-50 hover:bg-stone-100 px-6 py-3.5 text-sm font-semibold text-stone-800 transition-colors"
              >
                Discover Looks
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FDFBF8] pt-20 pb-28 lg:pb-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* ── TOP HEADER + STEP INDICATOR ── */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-stone-200/80">
          <div>
            <Link
              href="/shopping"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#6B1D2F] transition-colors mb-2.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Continue Shopping</span>
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-stone-950 leading-none">
              Your Shopping Bag
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-stone-500 tabular-nums">
              {itemCount} {itemCount === 1 ? 'piece' : 'pieces'} from {groupedByStudio.length}{' '}
              verified {groupedByStudio.length === 1 ? 'studio' : 'studios'}
            </p>
          </div>

          {/* 3-Step Checkout Progress Pill */}
          <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full border border-stone-200/80 bg-white px-3.5 py-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#6B1D2F]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#6B1D2F] text-[10px] font-bold text-white">
                1
              </span>
              Bag
            </span>
            <span className="h-px w-4 bg-stone-200" />
            <span className="inline-flex items-center gap-1.5 text-stone-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-[10px] font-bold text-stone-500">
                2
              </span>
              Delivery
            </span>
            <span className="h-px w-4 bg-stone-200" />
            <span className="inline-flex items-center gap-1.5 text-stone-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-[10px] font-bold text-stone-500">
                3
              </span>
              Payment
            </span>
          </div>
        </div>

        {/* ── MAIN 2-COLUMN LAYOUT ── */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT 8 COLS: STUDIO-GROUPED BAG ITEMS */}
          <div className="lg:col-span-8 space-y-5">
            {groupedByStudio.map((group) => (
              <div
                key={group.studioName}
                className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[0_6px_24px_-12px_rgba(28,25,23,0.08)]"
              >
                {/* Studio Header Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-[#FAF7F2] px-5 py-3.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#6B1D2F]/10 text-[#6B1D2F]">
                      <Store className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold uppercase tracking-[0.1em] text-stone-900">
                        {group.studioName}
                      </p>
                      {group.location && (
                        <p className="flex items-center gap-1 text-[11px] text-stone-400 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>{group.location}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {group.allowDelivery && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200/80 px-2.5 py-1 text-[10.5px] font-semibold text-stone-600">
                        <Truck className="h-3 w-3 text-[#6B1D2F]" />
                        Delivery
                      </span>
                    )}
                    {group.allowPickup && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200/80 px-2.5 py-1 text-[10.5px] font-semibold text-stone-600">
                        <Store className="h-3 w-3 text-[#6B1D2F]" />
                        Studio Pickup
                      </span>
                    )}
                  </div>
                </div>

                {/* Items inside this Studio */}
                <div className="divide-y divide-stone-100">
                  <AnimatePresence initial={false}>
                    {group.items.map((item) => {
                      const isBusy = updatingItems.has(item.id)
                      const unitPrice = item.product?.effectivePrice || item.product?.price || 0
                      const lineTotal = unitPrice * item.quantity
                      const isHexColor = Boolean(
                        item.color && /^#([0-9A-F]{3}|[0-9A-F]{6})$/i.test(item.color.trim())
                      )
                      const lowStock =
                        item.product?.stockQuantity > 0 && item.product.stockQuantity <= 3

                      return (
                        <motion.div
                          key={item.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                          transition={{ duration: 0.2 }}
                          className="p-4 sm:p-5"
                        >
                          <div className="flex gap-4 sm:gap-5">
                            {/* Portrait Product Photo */}
                            <Link
                              href={
                                item.product?.slug
                                  ? `/shopping/products/${item.product.slug}`
                                  : '/shopping'
                              }
                              className="relative h-28 w-[88px] sm:h-36 sm:w-28 shrink-0 overflow-hidden rounded-2xl bg-stone-100 border border-stone-200/70 group"
                            >
                              <Image
                                src={item.product?.images?.[0] || '/placeholder-product.jpg'}
                                alt={item.product?.name || 'Product'}
                                fill
                                sizes="(max-width: 640px) 88px, 112px"
                                className="object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              {item.product?.isDiscountActive && (
                                <span className="absolute left-1.5 top-1.5 rounded-full bg-[#6B1D2F] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                                  Sale
                                </span>
                              )}
                            </Link>

                            {/* Product Info & Controls */}
                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <Link
                                    href={
                                      item.product?.slug
                                        ? `/shopping/products/${item.product.slug}`
                                        : '/shopping'
                                    }
                                    className="font-serif text-base sm:text-lg font-semibold text-stone-950 hover:text-[#6B1D2F] transition-colors line-clamp-2 leading-snug"
                                  >
                                    {item.product?.name}
                                  </Link>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItem(item.id)}
                                    disabled={isBusy}
                                    aria-label={`Remove ${item.product?.name}`}
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-400 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-40"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>

                                {/* Size / Color / Stock Chips */}
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                  {item.size && (
                                    <span className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                                      Size {item.size}
                                    </span>
                                  )}
                                  {item.color && (
                                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                                      <span
                                        className="h-3 w-3 rounded-full border border-stone-300 shrink-0"
                                        style={{ backgroundColor: item.color }}
                                      />
                                      {!isHexColor && <span>{item.color}</span>}
                                    </span>
                                  )}
                                  {lowStock && (
                                    <span className="text-[11px] font-semibold text-amber-700">
                                      Only {item.product.stockQuantity} left
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Bottom Row: Stepper + Line Price */}
                              <div className="mt-4 flex items-end justify-between gap-3">
                                <div className="inline-flex items-center rounded-full border border-stone-200 bg-[#FAF8F5] p-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateQuantity(item.id, item.quantity - 1)
                                    }
                                    disabled={isBusy}
                                    aria-label={
                                      item.quantity <= 1 ? 'Remove item' : 'Decrease quantity'
                                    }
                                    className="flex h-8 w-8 items-center justify-center rounded-full text-stone-600 hover:bg-white hover:text-stone-950 disabled:opacity-40 transition-colors"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>

                                  <span className="min-w-[32px] text-center text-sm font-bold tabular-nums text-stone-950">
                                    {isBusy ? (
                                      <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin text-[#6B1D2F]" />
                                    ) : (
                                      item.quantity
                                    )}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateQuantity(item.id, item.quantity + 1)
                                    }
                                    disabled={
                                      isBusy ||
                                      (item.product?.stockQuantity > 0 &&
                                        item.quantity >= item.product.stockQuantity)
                                    }
                                    aria-label="Increase quantity"
                                    className="flex h-8 w-8 items-center justify-center rounded-full text-stone-600 hover:bg-white hover:text-stone-950 disabled:opacity-40 transition-colors"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <div className="text-right tabular-nums">
                                  <div className="flex items-baseline justify-end gap-2">
                                    {item.product?.isDiscountActive && (
                                      <span className="text-xs text-stone-400 line-through">
                                        GH₵{(item.product.price * item.quantity).toFixed(2)}
                                      </span>
                                    )}
                                    <p className="text-base sm:text-lg font-bold text-stone-950">
                                      GH₵{lineTotal.toFixed(2)}
                                    </p>
                                  </div>
                                  {item.quantity > 1 && (
                                    <p className="text-[11px] text-stone-400">
                                      GH₵{unitPrice.toFixed(2)} each
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                </div>
              </div>
            ))}
          </div>

          {/* RIGHT 4 COLS: VELVET WINE & IVORY ORDER SUMMARY */}
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[0_18px_45px_-20px_rgba(28,25,23,0.14)]">
              {/* Velvet Wine Accent Top Banner */}
              <div className="bg-gradient-to-br from-[#2C0913] via-[#581425] to-[#6B1D2F] px-6 py-5 text-white">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-rose-200/85">
                  Order Summary
                </p>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <span className="font-serif text-2xl font-semibold">Estimated Total</span>
                  <span className="text-2xl font-bold tabular-nums">
                    GH₵{estimatedTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Breakdown */}
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between text-stone-600">
                    <span>
                      Subtotal ({itemCount} {itemCount === 1 ? 'piece' : 'pieces'})
                    </span>
                    <span className="font-semibold text-stone-900 tabular-nums">
                      GH₵{subtotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Handling fee (3%)</span>
                    <span className="font-semibold text-stone-900 tabular-nums">
                      GH₵{handlingFee.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Delivery</span>
                    <span className="text-xs font-medium text-stone-500">
                      Calculated at checkout
                    </span>
                  </div>
                  <div className="border-t border-stone-100 pt-3 flex items-center justify-between text-base font-bold text-stone-950">
                    <span>Total</span>
                    <span className="tabular-nums">GH₵{estimatedTotal.toFixed(2)}</span>
                  </div>
                </div>

                {/* Primary Checkout CTA */}
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={isProcessing}
                  className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] hover:brightness-110 active:scale-[0.99] py-3.5 text-sm font-semibold text-white shadow-[0_14px_28px_-10px_rgba(107,29,47,0.55)] transition-all disabled:opacity-60"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Opening Checkout...</span>
                    </>
                  ) : (
                    <>
                      <span>Proceed to Checkout</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                {/* Honest Payment Methods & Buyer Protection */}
                <div className="space-y-3 pt-2 border-t border-stone-100">
                  <div className="flex items-start gap-2.5 text-xs text-stone-500 leading-relaxed">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-stone-800">Buyer Protection:</strong> Funds stay
                      protected while your studio prepares and delivers your order.
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {['MTN MoMo', 'Telecel Cash', 'Visa', 'Mastercard'].map((method) => (
                      <span
                        key={method}
                        className="rounded-md border border-stone-200/80 bg-stone-50 px-2 py-1 text-[10px] font-semibold text-stone-600"
                      >
                        {method}
                      </span>
                    ))}
                  </div>

                  <p className="flex items-center gap-1.5 text-[11px] text-stone-400">
                    <Lock className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>Encrypted payment powered by Paystack</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MOBILE STICKY CHECKOUT DOCK ── */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/80 bg-white/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-xl shadow-[0_-8px_24px_-12px_rgba(28,25,23,0.16)] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium text-stone-400">Estimated Total</p>
            <p className="text-lg font-bold text-stone-950 tabular-nums leading-tight">
              GH₵{estimatedTotal.toFixed(2)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCheckout}
            disabled={isProcessing}
            className="inline-flex h-11 flex-1 max-w-[210px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] px-5 text-sm font-semibold text-white shadow-md disabled:opacity-60"
          >
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
