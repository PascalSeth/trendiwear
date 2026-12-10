'use client'

import React, { useState } from 'react'
import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Truck,
  Store,
  X,
} from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { CartCountBadge } from '@/components/ui/cart-count-badge'
import { useCartStore, selectCartItems, selectCartSummary } from '@/lib/stores'

export function CartSheetTrigger() {
  const cartItems = useCartStore(selectCartItems)
  const summary = useCartStore(selectCartSummary)
  const open = useCartStore((state) => state.isDrawerOpen)
  const setOpen = useCartStore((state) => state.setDrawerOpen)
  const updateQuantity = useCartStore((state) => state.updateQuantity)
  const removeItem = useCartStore((state) => state.removeItem)

  const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set())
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
        await removeItem(itemId)
      } else {
        await updateQuantity(itemId, newQuantity)
      }
    } finally {
      markUpdating(itemId, false)
    }
  }

  const handleRemoveItem = async (itemId: string) => {
    if (updatingItems.has(itemId) || itemId.startsWith('temp-')) return
    markUpdating(itemId, true)
    try {
      await removeItem(itemId)
    } finally {
      markUpdating(itemId, false)
    }
  }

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

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open shopping bag"
          className="relative p-2 rounded-full hover:bg-stone-100 transition-colors duration-200 group"
        >
          <ShoppingBag
            className="h-5 w-5 text-stone-700 group-hover:text-stone-950 transition-colors"
            strokeWidth={1.75}
          />
          <div className="absolute -top-0.5 -right-0.5">
            <CartCountBadge />
          </div>
        </button>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-[420px] z-[10000] bg-[#FDFBF8] p-0 flex flex-col border-l border-stone-200/80 shadow-2xl [&>button:first-child]:hidden">
        {/* ── LUXURY EDITORIAL HEADER ── */}
        <SheetHeader className="px-5 py-4 bg-white border-b border-stone-200/70 flex-row items-center justify-between space-y-0">
          <SheetTitle className="flex items-center gap-3 text-left">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#6B1D2F] to-[#4A101E] text-white shadow-sm">
              <ShoppingBag className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <span className="flex flex-col">
              <span className="font-serif text-lg font-semibold leading-none tracking-tight text-stone-950">
                Your Bag
              </span>
              <span className="mt-1 text-[11px] font-medium text-stone-400 tabular-nums">
                {itemCount === 0
                  ? 'No items yet'
                  : `${itemCount} ${itemCount === 1 ? 'piece' : 'pieces'} selected`}
              </span>
            </span>
          </SheetTitle>

          <SheetClose asChild>
            <button
              type="button"
              aria-label="Close bag"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200/80 bg-stone-50 text-stone-500 hover:bg-stone-100 hover:text-stone-950 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </SheetClose>
        </SheetHeader>

        {/* ── ITEMS BODY ── */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-14 text-center px-4">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#6B1D2F]/10 text-[#6B1D2F]">
                <ShoppingBag className="h-7 w-7" strokeWidth={1.6} />
              </div>
              <h3 className="font-serif text-xl font-semibold text-stone-900">
                Your bag is empty
              </h3>
              <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-stone-500">
                Discover handcrafted pieces from verified studios and add your favourites here.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  router.push('/shopping')
                }}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] hover:opacity-95 px-6 py-3 text-xs font-semibold text-white shadow-md transition-all"
              >
                <span>Explore Collection</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {cartItems.map((item) => {
                  const isBusy = updatingItems.has(item.id)
                  const unitPrice = item.product.effectivePrice || item.product.price
                  const lineTotal = unitPrice * item.quantity
                  const sellerName =
                    item.product.professional?.professionalProfile?.businessName ||
                    `${item.product.professional?.firstName || ''} ${item.product.professional?.lastName || ''}`.trim()
                  const isHexColor = Boolean(
                    item.color && /^#([0-9A-F]{3}|[0-9A-F]{6})$/i.test(item.color.trim())
                  )

                  return (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: 'hidden' }}
                      transition={{ duration: 0.2 }}
                      className="rounded-2xl border border-stone-200/80 bg-white p-3 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.06)]"
                    >
                      <div className="flex gap-3.5">
                        {/* Portrait Thumbnail */}
                        <Link
                          href={item.product.slug ? `/shopping/products/${item.product.slug}` : '/cart'}
                          onClick={() => setOpen(false)}
                          className="relative h-[96px] w-[76px] shrink-0 overflow-hidden rounded-xl bg-stone-100 border border-stone-200/60"
                        >
                          <Image
                            src={item.product.images?.[0] || '/placeholder-product.jpg'}
                            alt={item.product.name}
                            fill
                            sizes="76px"
                            className="object-cover transition-transform duration-300 hover:scale-105"
                          />
                        </Link>

                        {/* Details */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                {sellerName && (
                                  <p className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B1D2F]/80">
                                    {sellerName}
                                  </p>
                                )}
                                <Link
                                  href={item.product.slug ? `/shopping/products/${item.product.slug}` : '/cart'}
                                  onClick={() => setOpen(false)}
                                  className="mt-0.5 block truncate text-[14px] font-semibold text-stone-900 hover:text-[#6B1D2F] transition-colors"
                                >
                                  {item.product.name}
                                </Link>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                disabled={isBusy}
                                aria-label={`Remove ${item.product.name}`}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-stone-400 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {/* Variant & Fulfillment Chips */}
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {item.size && (
                                <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                                  Size {item.size}
                                </span>
                              )}
                              {item.color && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full border border-stone-300 shrink-0"
                                    style={{ backgroundColor: item.color }}
                                  />
                                  {!isHexColor && <span>{item.color}</span>}
                                </span>
                              )}
                              {item.product.allowDelivery && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-400">
                                  <Truck className="h-3 w-3" />
                                  Delivery
                                </span>
                              )}
                              {!item.product.allowDelivery && item.product.allowPickup && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-400">
                                  <Store className="h-3 w-3" />
                                  Pickup
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Quantity Stepper + Price */}
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center rounded-full border border-stone-200 bg-[#FAF8F5] p-0.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                                disabled={isBusy}
                                aria-label={item.quantity <= 1 ? 'Remove item' : 'Decrease quantity'}
                                className="flex h-6 w-6 items-center justify-center rounded-full text-stone-600 hover:bg-white hover:text-stone-950 disabled:opacity-40 transition-colors"
                              >
                                <Minus className="h-3 w-3" />
                              </button>

                              <span className="min-w-[26px] text-center text-xs font-bold tabular-nums text-stone-900">
                                {isBusy ? (
                                  <Loader2 className="mx-auto h-3 w-3 animate-spin text-[#6B1D2F]" />
                                ) : (
                                  item.quantity
                                )}
                              </span>

                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                                disabled={isBusy || item.quantity >= item.product.stockQuantity}
                                aria-label="Increase quantity"
                                className="flex h-6 w-6 items-center justify-center rounded-full text-stone-600 hover:bg-white hover:text-stone-950 disabled:opacity-40 transition-colors"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>

                            <div className="text-right tabular-nums leading-tight">
                              <span className="text-[14px] font-bold text-stone-950">
                                GH₵{lineTotal.toFixed(2)}
                              </span>
                              {item.product.isDiscountActive && (
                                <span className="ml-1.5 text-[11px] text-stone-400 line-through">
                                  {(item.product.price * item.quantity).toFixed(2)}
                                </span>
                              )}
                              {item.quantity > 1 && (
                                <p className="text-[10px] text-stone-400">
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

              {/* Subtle Trust & Order Protection Strip */}
              <div className="rounded-2xl border border-stone-200/60 bg-white/70 px-3.5 py-3 flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed text-stone-500">
                  <span className="font-semibold text-stone-800">Buyer Protection included.</span>{' '}
                  Pay securely with Mobile Money or Card and track your order directly from the studio.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── VELVET WINE STICKY FOOTER ── */}
        {cartItems.length > 0 && (
          <div className="border-t border-stone-200/80 bg-white px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-[0_-10px_30px_-15px_rgba(28,25,23,0.08)] space-y-3.5">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-stone-500">
                <span>Subtotal</span>
                <span className="font-medium text-stone-800 tabular-nums">
                  GH₵{subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-stone-500">
                <span>Handling fee (3%)</span>
                <span className="font-medium text-stone-800 tabular-nums">
                  GH₵{handlingFee.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-[15px] font-bold text-stone-950">
                <span>Estimated Total</span>
                <span className="tabular-nums">GH₵{estimatedTotal.toFixed(2)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  router.push('/checkout')
                }}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] hover:brightness-110 active:scale-[0.99] text-sm font-semibold text-white shadow-[0_12px_26px_-10px_rgba(107,29,47,0.6)] transition-all"
              >
                <span>Checkout · GH₵{estimatedTotal.toFixed(2)}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="block w-full py-1.5 text-center text-xs font-semibold text-stone-500 hover:text-[#6B1D2F] transition-colors"
              >
                View full bag &amp; delivery options
              </Link>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
