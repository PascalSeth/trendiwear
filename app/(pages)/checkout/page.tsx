'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  MapPin,
  Check,
  Plus,
  ShieldCheck,
  Info,
  Pencil,
  X,
  Truck,
  Store,
  Loader2,
  Lock,
  ChevronDown,
  ChevronUp,
  Home,
  Briefcase,
  ArrowRight,
} from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useCartStore, selectCartItems, selectCartSummary } from '@/lib/stores'
import AddressAutocomplete, { AddressResult } from '@/app/components/AddressAutocomplete'
import dynamic from 'next/dynamic'
import { calculateDistance } from '@/lib/utils/geo'

const PickupMap = dynamic(() => import('@/app/components/checkout/PickupMap'), { ssr: false })

interface Address {
  id: string
  type: string
  firstName: string
  lastName: string
  street: string
  city: string
  state: string
  zipCode: string
  country: string
  latitude: number | null
  longitude: number | null
  isDefault: boolean
  isDeleted: boolean
}

const EMPTY_FORM = {
  type: 'HOME',
  firstName: '',
  lastName: '',
  street: '',
  city: '',
  state: '',
  zipCode: '',
  country: 'Ghana',
  latitude: 0,
  longitude: 0,
  isDefault: false,
}

export default function CheckoutPage() {
  const router = useRouter()
  const cartItems = useCartStore(selectCartItems)
  const summary = useCartStore(selectCartSummary)

  const [addresses, setAddresses] = useState<Address[]>([])
  const [loadingAddresses, setLoadingAddresses] = useState(true)
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)

  const [isProcessing, setIsProcessing] = useState(false)
  const [savingAddress, setSavingAddress] = useState(false)
  const [formMode, setFormMode] = useState<'none' | 'new' | 'edit'>('none')
  const [editingAddress, setEditingAddress] = useState<Address | null>(null)
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const allAllowPickup = cartItems.every((i) => i.product.allowPickup)
  const allAllowDelivery = cartItems.every((i) => i.product.allowDelivery)
  const [deliveryMethod, setDeliveryMethod] = useState<'DELIVERY' | 'PICKUP'>(
    allAllowDelivery ? 'DELIVERY' : 'PICKUP'
  )

  useEffect(() => {
    if (!allAllowDelivery && allAllowPickup) {
      setDeliveryMethod('PICKUP')
    }
  }, [allAllowDelivery, allAllowPickup])

  // Unique sellers for pickup map & distance list
  const pickupSellers = useMemo(() => {
    const sellersMap = new Map<
      string,
      {
        name: string
        lat: number | null
        lng: number | null
        address: string | null
        fullName: string
      }
    >()
    cartItems.forEach((item) => {
      const prof = item.product.professional
      if (prof && prof.professionalProfile) {
        sellersMap.set(prof.professionalProfile.businessName, {
          name: prof.professionalProfile.businessName,
          lat: prof.professionalProfile.latitude,
          lng: prof.professionalProfile.longitude,
          address: prof.professionalProfile.location,
          fullName: `${prof.firstName} ${prof.lastName}`,
        })
      }
    })
    return Array.from(sellersMap.values())
  }, [cartItems])

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId)

  useEffect(() => {
    if (cartItems.length === 0) router.push('/cart')
  }, [cartItems, router])

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [addrRes, meRes] = await Promise.all([fetch('/api/addresses'), fetch('/api/me')])
        if (addrRes.ok) {
          const data = await addrRes.json()
          const list: Address[] = data.addresses || []
          setAddresses(list)
          if (list.length > 0) {
            const defaultAddr = list.find((a) => a.isDefault) || list[0]
            setSelectedAddressId(defaultAddr.id)
          } else {
            setFormMode('new')
          }
        }
        if (meRes.ok) {
          await meRes.json()
        }
      } catch (err) {
        console.error('Error fetching checkout data', err)
      } finally {
        setLoadingAddresses(false)
      }
    }
    fetchData()
  }, [])

  const openEdit = (addr: Address) => {
    setEditingAddress(addr)
    setForm({
      type: addr.type,
      firstName: addr.firstName,
      lastName: addr.lastName,
      street: addr.street,
      city: addr.city,
      state: addr.state,
      zipCode: addr.zipCode,
      country: addr.country,
      latitude: addr.latitude || 0,
      longitude: addr.longitude || 0,
      isDefault: addr.isDefault,
    })
    setFormMode('edit')
  }

  const openNew = () => {
    setEditingAddress(null)
    setForm(EMPTY_FORM)
    setFormMode('new')
  }

  const closeForm = () => {
    setFormMode('none')
    setEditingAddress(null)
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingAddress(true)
    try {
      const isEditing = formMode === 'edit' && editingAddress
      const url = isEditing ? `/api/addresses/${editingAddress.id}` : '/api/addresses'
      const method = isEditing ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      if (res.ok) {
        const saved = await res.json()
        if (isEditing) {
          setAddresses((prev) => prev.map((a) => (a.id === saved.id ? saved : a)))
          toast.success('Address updated')
        } else {
          setAddresses((prev) => [saved, ...prev])
          setSelectedAddressId(saved.id)
          toast.success('Address saved')
        }
        closeForm()
      } else {
        toast.error('Failed to save address')
      }
    } catch {
      toast.error('Could not save address')
    } finally {
      setSavingAddress(false)
    }
  }

  const handlePayNow = async () => {
    if (!selectedAddressId) {
      toast.error('Please select or save a delivery address')
      return
    }
    if (formMode !== 'none') {
      toast.error('Please finish saving your address first')
      return
    }
    setIsProcessing(true)

    try {
      // Step 1: Create the order (PENDING payment status)
      toast.loading('Preparing your order…', { id: 'checkout-toast' })

      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addressId: selectedAddressId,
          items: cartItems.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            size: i.size,
            color: i.color,
          })),
          deliveryMethod,
        }),
      })

      const orderData = await orderRes.json()
      if (!orderRes.ok) throw new Error(orderData.error || 'Failed to create order')

      const orderId: string = orderData.id
      toast.dismiss('checkout-toast')

      // Step 2: Initialize payment with server-built per-seller splits
      const initRes = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          callbackUrl: `${window.location.origin}/orders/${orderId}/payment-complete`,
        }),
      })

      const initData = await initRes.json()
      if (!initRes.ok) throw new Error(initData.error || 'Failed to initialize payment')

      const { accessCode, reference } = initData

      // Step 3: Open Paystack inline widget using server-generated access code
      setTimeout(async () => {
        const PaystackPop = (await import('@paystack/inline-js')).default
        const popup = new PaystackPop()

        popup.resumeTransaction(accessCode, {
          onSuccess: async (transaction: { reference: string }) => {
            try {
              toast.loading('Verifying payment…', { id: 'verify-toast' })

              const verifyRes = await fetch(
                `/api/payments/verify?reference=${encodeURIComponent(
                  transaction.reference || reference
                )}`
              )
              const verifyData = await verifyRes.json()

              if (!verifyRes.ok || !verifyData.success) {
                throw new Error(verifyData.error || 'Verification failed')
              }

              if (verifyData.status === 'refund_pending' || verifyData.status === 'refunded') {
                toast.dismiss('verify-toast')
                toast.info(verifyData.message)
                router.push(
                  `/orders/${orderId}/payment-complete?reference=${encodeURIComponent(
                    transaction.reference || reference
                  )}`
                )
                return
              }

              toast.dismiss('verify-toast')
              toast.success('Payment successful! Order placed.')
              useCartStore.getState().clearCart()
              router.push(
                `/orders/${orderId}/payment-complete?reference=${transaction.reference || reference}`
              )
            } catch (err) {
              toast.dismiss('verify-toast')
              console.error('Verification error:', err)
              toast.error('Payment received but verification failed. Please contact support.')
              router.push(`/orders/${orderId}`)
            }
          },
          onCancel: () => {
            toast('Payment cancelled. Your order is saved — you can retry from your orders page.')
            router.push(`/orders/${orderId}`)
          },
        })
      }, 50)
    } catch (err) {
      toast.dismiss('checkout-toast')
      console.error('Checkout error:', err)
      toast.error(err instanceof Error ? err.message : 'Checkout failed')
    } finally {
      setIsProcessing(false)
    }
  }

  if (cartItems.length === 0) return null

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

  const canPay = !isProcessing && Boolean(selectedAddressId) && formMode === 'none'

  return (
    <div className="min-h-screen bg-[#FDFBF8] text-stone-900 pt-20 pb-28 lg:pb-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* ── EDITORIAL HEADER + 3-STEP PROGRESS ── */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-stone-200/80">
          <div>
            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#6B1D2F] transition-colors mb-2.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Bag</span>
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-stone-950 leading-none">
              Secure Checkout
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-stone-500">
              Choose how you&apos;d like to receive your order and complete payment securely.
            </p>
          </div>

          {/* 3-Step Checkout Progress */}
          <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full border border-stone-200/80 bg-white px-3.5 py-2 text-[11px] font-semibold">
            <Link href="/cart" className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-3 w-3" strokeWidth={2.5} />
              </span>
              Bag
            </Link>
            <span className="h-px w-4 bg-emerald-200" />
            <span className="inline-flex items-center gap-1.5 text-[#6B1D2F]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#6B1D2F] text-[10px] font-bold text-white">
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

        {/* ── MOBILE COLLAPSIBLE ORDER SUMMARY ACCORDION ── */}
        <div className="mt-5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSummaryOpen((o) => !o)}
            className="flex w-full items-center justify-between rounded-2xl border border-stone-200/80 bg-white px-4 py-3.5 text-left shadow-xs"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-800">
              <span>
                Order Summary ({itemCount} {itemCount === 1 ? 'piece' : 'pieces'})
              </span>
              {mobileSummaryOpen ? (
                <ChevronUp className="h-4 w-4 text-stone-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-stone-400" />
              )}
            </div>
            <span className="text-sm font-bold text-[#6B1D2F] tabular-nums">
              GH₵{estimatedTotal.toFixed(2)}
            </span>
          </button>

          <AnimatePresence>
            {mobileSummaryOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-2 rounded-2xl border border-stone-200/80 bg-white p-4 space-y-3">
                  {cartItems.map((item) => (
                    <div key={`m-${item.id}`} className="flex items-center gap-3">
                      <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-100 border border-stone-200/60">
                        <Image
                          src={item.product.images?.[0] || '/placeholder-product.jpg'}
                          alt={item.product.name}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                        <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-stone-900 px-1 text-[9px] font-bold text-white">
                          {item.quantity}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-stone-900">
                          {item.product.name}
                        </p>
                        {(item.size || item.color) && (
                          <p className="text-[11px] text-stone-400">
                            {[item.size && `Size ${item.size}`, item.color]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-bold text-stone-900 tabular-nums">
                        GH₵{((item.product.effectivePrice || item.product.price) * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t border-stone-100 pt-2.5 space-y-1 text-xs">
                    <div className="flex justify-between text-stone-500">
                      <span>Subtotal</span>
                      <span className="tabular-nums">GH₵{subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-stone-500">
                      <span>Handling fee (3%)</span>
                      <span className="tabular-nums">GH₵{handlingFee.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-stone-500">
                      <span>Delivery</span>
                      <span>
                        {deliveryMethod === 'PICKUP' ? 'Free (Pickup)' : 'Carrier quote'}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── MAIN 2-COLUMN CHECKOUT GRID ── */}
        <div className="mt-6 lg:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT 7 COLS: FULFILLMENT + ADDRESSES + PICKUP MAP */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Fulfillment Method */}
            {(allAllowDelivery || allAllowPickup) && (
              <section className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(28,25,23,0.06)] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-stone-950">
                      1. Fulfillment Method
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Choose door-to-door delivery or collect directly from the studio
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {allAllowDelivery && (
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('DELIVERY')}
                      className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                        deliveryMethod === 'DELIVERY'
                          ? 'border-[#6B1D2F] bg-[#6B1D2F]/[0.04] ring-2 ring-[#6B1D2F]/15'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          deliveryMethod === 'DELIVERY'
                            ? 'bg-[#6B1D2F] text-white'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        <Truck className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-stone-950">Standard Delivery</p>
                        <p className="text-xs text-stone-500">Delivered to your door</p>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          deliveryMethod === 'DELIVERY'
                            ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white'
                            : 'border-stone-300'
                        }`}
                      >
                        {deliveryMethod === 'DELIVERY' && <Check className="h-3 w-3" strokeWidth={2.6} />}
                      </span>
                    </button>
                  )}

                  {allAllowPickup && (
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('PICKUP')}
                      className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                        deliveryMethod === 'PICKUP'
                          ? 'border-[#6B1D2F] bg-[#6B1D2F]/[0.04] ring-2 ring-[#6B1D2F]/15'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          deliveryMethod === 'PICKUP'
                            ? 'bg-[#6B1D2F] text-white'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        <Store className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-stone-950">Studio Pickup</p>
                        <p className="text-xs text-stone-500">Collect in person · Free</p>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          deliveryMethod === 'PICKUP'
                            ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white'
                            : 'border-stone-300'
                        }`}
                      >
                        {deliveryMethod === 'PICKUP' && <Check className="h-3 w-3" strokeWidth={2.6} />}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Step 2: Delivery / Contact Address */}
            <section className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(28,25,23,0.06)] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-stone-950">
                    2. {deliveryMethod === 'PICKUP' ? 'Your Contact Address' : 'Delivery Address'}
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {deliveryMethod === 'PICKUP'
                      ? 'Used for distance estimates and studio order confirmation'
                      : 'Select where your order should be delivered'}
                  </p>
                </div>

                {formMode === 'none' && addresses.length > 0 && (
                  <button
                    type="button"
                    onClick={openNew}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 hover:border-[#6B1D2F]/40 hover:bg-[#6B1D2F]/5 hover:text-[#6B1D2F] px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add New</span>
                  </button>
                )}
              </div>

              {loadingAddresses ? (
                <div className="space-y-3 py-2">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-24 rounded-2xl bg-stone-100 animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout">
                    {formMode !== 'new' &&
                      addresses.map((addr) => {
                        const isSelected = selectedAddressId === addr.id
                        return (
                          <motion.div
                            key={addr.id}
                            layout
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                          >
                            {formMode === 'edit' && editingAddress?.id === addr.id ? (
                              <AddressForm
                                form={form}
                                setForm={setForm}
                                formMode="edit"
                                addresses={addresses}
                                savingAddress={savingAddress}
                                handleSaveAddress={handleSaveAddress}
                                closeForm={closeForm}
                              />
                            ) : (
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => setSelectedAddressId(addr.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    setSelectedAddressId(addr.id)
                                  }
                                }}
                                className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                                  isSelected
                                    ? 'border-[#6B1D2F] bg-[#6B1D2F]/[0.03] ring-2 ring-[#6B1D2F]/15'
                                    : 'border-stone-200/90 bg-[#FAF8F5]/60 hover:border-stone-300 hover:bg-white'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-stone-700">
                                      {addr.type === 'WORK' ? (
                                        <Briefcase className="h-3 w-3 text-[#6B1D2F]" />
                                      ) : (
                                        <Home className="h-3 w-3 text-[#6B1D2F]" />
                                      )}
                                      {addr.type}
                                    </span>
                                    {addr.isDefault && (
                                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                        Default
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        openEdit(addr)
                                      }}
                                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-stone-500 hover:bg-stone-100 hover:text-[#6B1D2F] transition-colors"
                                    >
                                      <Pencil className="h-3 w-3" />
                                      <span>Edit</span>
                                    </button>

                                    <span
                                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                        isSelected
                                          ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white'
                                          : 'border-stone-300 bg-white'
                                      }`}
                                    >
                                      {isSelected && <Check className="h-3 w-3" strokeWidth={2.6} />}
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-2.5">
                                  <h3 className="text-sm font-bold text-stone-950">
                                    {addr.firstName} {addr.lastName}
                                  </h3>
                                  <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                                    {addr.street} · {addr.city}, {addr.state}{' '}
                                    {addr.zipCode && `${addr.zipCode} · `}
                                    {addr.country}
                                  </p>
                                </div>
                              </div>
                            )}
                          </motion.div>
                        )
                      })}

                    {formMode === 'new' && (
                      <motion.div
                        key="new-form"
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        <AddressForm
                          form={form}
                          setForm={setForm}
                          formMode="new"
                          addresses={addresses}
                          savingAddress={savingAddress}
                          handleSaveAddress={handleSaveAddress}
                          closeForm={closeForm}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </section>

            {/* Studio Pickup Map & Distance List */}
            {deliveryMethod === 'PICKUP' && pickupSellers.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(28,25,23,0.06)] space-y-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-stone-950">
                      Studio Collection Points
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Pick up your order directly from the studio once notified
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6B1D2F]/10 text-[#6B1D2F]">
                    <MapPin className="h-4 w-4" />
                  </span>
                </div>

                <div className="h-[300px] sm:h-[340px] w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                  <PickupMap userAddress={selectedAddress} sellers={pickupSellers} />
                </div>

                <div className="space-y-2.5">
                  {pickupSellers.map((seller, idx) => {
                    const dist =
                      selectedAddress?.latitude &&
                      selectedAddress?.longitude &&
                      seller.lat &&
                      seller.lng
                        ? calculateDistance(
                            selectedAddress.latitude,
                            selectedAddress.longitude,
                            seller.lat,
                            seller.lng
                          )
                        : null

                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-stone-100 bg-[#FAF8F5] p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-stone-200 font-serif text-base font-semibold text-[#6B1D2F]">
                            {seller.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold text-stone-900">
                              {seller.name}
                            </h4>
                            <p className="truncate text-xs text-stone-500">
                              {seller.address || 'Studio location confirmed after order'}
                            </p>
                          </div>
                        </div>
                        {dist !== null && (
                          <div className="shrink-0 text-right tabular-nums">
                            <span className="block text-sm font-bold text-stone-950">
                              {dist} km
                            </span>
                            <span className="text-[10px] font-medium text-stone-400">away</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </motion.section>
            )}

            {/* Buyer Protection Card */}
            <div className="rounded-3xl border border-emerald-200/70 bg-emerald-50/50 p-5 flex items-start gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-emerald-600 shadow-xs border border-emerald-100">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-stone-950">100% Protected Payment</h3>
                <p className="text-xs leading-relaxed text-stone-600">
                  Your payment is held safely by <strong>TrendiZip</strong> and released to the
                  studio only after your order is fulfilled. Always pay through official checkout to
                  stay protected.
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: STICKY VELVET WINE & IVORY ORDER SUMMARY */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[0_18px_45px_-20px_rgba(28,25,23,0.14)]">
              {/* Velvet Wine Accent Top */}
              <div className="bg-gradient-to-br from-[#2C0913] via-[#581425] to-[#6B1D2F] px-6 py-5 text-white">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-rose-200/85">
                  Order Summary · {itemCount} {itemCount === 1 ? 'Piece' : 'Pieces'}
                </p>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <span className="font-serif text-2xl font-semibold">Total to Pay</span>
                  <span className="text-2xl font-bold tabular-nums">
                    GH₵{estimatedTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Compact Items Preview */}
                <div className="max-h-[260px] overflow-y-auto space-y-3.5 pr-1">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex items-center gap-3.5">
                      <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-xl bg-stone-100 border border-stone-200/70">
                        <Image
                          src={item.product.images?.[0] || '/placeholder-product.jpg'}
                          alt={item.product.name}
                          fill
                          sizes="52px"
                          className="object-cover"
                        />
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-stone-950 px-1 text-[10px] font-bold text-white ring-2 ring-white tabular-nums">
                          {item.quantity}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="truncate text-sm font-semibold text-stone-900">
                          {item.product.name}
                        </h4>
                        {(item.size || item.color) && (
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-stone-500">
                            {item.size && (
                              <span className="rounded bg-stone-100 px-1.5 py-0.5 font-medium">
                                Size {item.size}
                              </span>
                            )}
                            {item.color && (
                              <span className="inline-flex items-center gap-1 rounded bg-stone-100 px-1.5 py-0.5 font-medium">
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-stone-300"
                                  style={{ backgroundColor: item.color }}
                                />
                                {!/^#([0-9A-F]{3}|[0-9A-F]{6})$/i.test(item.color.trim()) && (
                                  <span>{item.color}</span>
                                )}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 text-sm font-bold text-stone-950 tabular-nums">
                        GH₵
                        {(
                          (item.product.effectivePrice || item.product.price) * item.quantity
                        ).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Pricing Breakdown */}
                <div className="space-y-2.5 border-t border-stone-100 pt-4 text-sm">
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-stone-900 tabular-nums">
                      GH₵{subtotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Delivery</span>
                    <span className="text-xs font-semibold text-stone-500">
                      {deliveryMethod === 'PICKUP' ? (
                        <span className="text-emerald-700">Free (Studio Pickup)</span>
                      ) : (
                        'Carrier quote'
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Handling fee (3%)</span>
                    <span className="font-semibold text-stone-900 tabular-nums">
                      GH₵{handlingFee.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-stone-100 pt-3 text-base font-bold text-stone-950">
                    <span>Total</span>
                    <span className="tabular-nums">GH₵{estimatedTotal.toFixed(2)}</span>
                  </div>
                </div>

                {/* Pay Now Button */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={!canPay}
                    className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] hover:brightness-110 active:scale-[0.99] py-3.5 text-sm font-semibold text-white shadow-[0_14px_28px_-10px_rgba(107,29,47,0.55)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Initializing Payment...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" />
                        <span>Pay GH₵{estimatedTotal.toFixed(2)} Now</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  {formMode !== 'none' && (
                    <p className="text-center text-xs font-medium text-amber-700">
                      Save your address above to continue to payment
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
                    {['MTN MoMo', 'Telecel Cash', 'Visa', 'Mastercard'].map((method) => (
                      <span
                        key={method}
                        className="rounded-md border border-stone-200/80 bg-stone-50 px-2 py-0.5 text-[10px] font-semibold text-stone-600"
                      >
                        {method}
                      </span>
                    ))}
                  </div>

                  <p className="flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Encrypted payment powered by Paystack</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MOBILE STICKY PAY NOW DOCK ── */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/80 bg-white/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-xl shadow-[0_-8px_24px_-12px_rgba(28,25,23,0.16)] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium text-stone-400">
              {formMode !== 'none' ? 'Save address first' : 'Total to Pay'}
            </p>
            <p className="text-lg font-bold text-stone-950 tabular-nums leading-tight">
              GH₵{estimatedTotal.toFixed(2)}
            </p>
          </div>
          <button
            type="button"
            onClick={handlePayNow}
            disabled={!canPay}
            className="inline-flex h-11 flex-1 max-w-[220px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#581425] via-[#6B1D2F] to-[#84223A] px-5 text-sm font-semibold text-white shadow-md disabled:opacity-50"
          >
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Pay Now</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── CLEAN ROUNDED ADDRESS FORM ──────────────────────────────────────────────
interface AddressFormProps {
  form: typeof EMPTY_FORM
  setForm: React.Dispatch<React.SetStateAction<typeof EMPTY_FORM>>
  formMode: 'new' | 'edit'
  addresses: Address[]
  savingAddress: boolean
  handleSaveAddress: (e: React.FormEvent) => Promise<void>
  closeForm: () => void
}

const AddressForm = ({
  form,
  setForm,
  formMode,
  addresses,
  savingAddress,
  handleSaveAddress,
  closeForm,
}: AddressFormProps) => (
  <motion.form
    initial={{ opacity: 0, y: -6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    onSubmit={handleSaveAddress}
    className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 sm:p-5 space-y-4"
  >
    <div className="flex items-center justify-between">
      <h3 className="font-serif text-base font-semibold text-stone-950">
        {formMode === 'edit' ? 'Edit Address' : 'New Delivery Address'}
      </h3>
      {(addresses.length > 0 || formMode === 'edit') && (
        <button
          type="button"
          onClick={closeForm}
          aria-label="Close address form"
          className="flex h-7 w-7 items-center justify-center rounded-full text-stone-400 hover:bg-white hover:text-stone-900 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>

    {/* Address Type Pill Switch */}
    <div className="inline-flex rounded-full border border-stone-200 bg-white p-1">
      {(['HOME', 'WORK'] as const).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => setForm((f) => ({ ...f, type: t }))}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
            form.type === t
              ? 'bg-[#6B1D2F] text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-950'
          }`}
        >
          {t === 'WORK' ? <Briefcase className="h-3 w-3" /> : <Home className="h-3 w-3" />}
          <span>{t === 'HOME' ? 'Home' : 'Work'}</span>
        </button>
      ))}
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <Field
        label="First Name"
        value={form.firstName}
        onChange={(v) => setForm((f) => ({ ...f, firstName: v }))}
      />
      <Field
        label="Last Name"
        value={form.lastName}
        onChange={(v) => setForm((f) => ({ ...f, lastName: v }))}
      />
    </div>

    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-stone-700">Street Address</label>
      <AddressAutocomplete
        value={form.street}
        onChange={(v) => setForm((f) => ({ ...f, street: v }))}
        onAddressSelect={(res: AddressResult) => {
          setForm((f) => ({
            ...f,
            street: res.street,
            city: res.city || f.city,
            state: res.state || f.state,
            zipCode: res.zipCode || f.zipCode,
            country: res.country || f.country,
            latitude: res.latitude,
            longitude: res.longitude,
          }))
        }}
      />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <Field
        label="City"
        value={form.city}
        onChange={(v) => setForm((f) => ({ ...f, city: v }))}
      />
      <Field
        label="Region / State"
        value={form.state}
        onChange={(v) => setForm((f) => ({ ...f, state: v }))}
      />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <Field
        label="Postal / Digital Address"
        value={form.zipCode}
        onChange={(v) => setForm((f) => ({ ...f, zipCode: v }))}
      />
      <Field
        label="Country"
        value={form.country}
        onChange={(v) => setForm((f) => ({ ...f, country: v }))}
      />
    </div>

    {/* Map Coordinate Verification Status */}
    {form.latitude !== 0 || form.longitude !== 0 ? (
      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
        <p className="text-xs text-emerald-800">
          <span className="font-semibold">Location pinned for delivery</span>{' '}
          <span className="font-mono text-[11px] text-emerald-700">
            ({form.latitude.toFixed(4)}, {form.longitude.toFixed(4)})
          </span>
        </p>
      </div>
    ) : (
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5">
        <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-800 leading-relaxed">
          Use Search or Detect above to pin your location for accurate delivery distance.
        </p>
      </div>
    )}

    <div className="flex items-center gap-3 pt-1">
      <button
        type="submit"
        disabled={savingAddress}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6B1D2F] hover:bg-[#581425] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors disabled:opacity-60"
      >
        {savingAddress && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>{formMode === 'edit' ? 'Update Address' : 'Save Address'}</span>
      </button>

      {(addresses.length > 0 || formMode === 'edit') && (
        <button
          type="button"
          onClick={closeForm}
          className="rounded-full px-4 py-2.5 text-xs font-semibold text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 transition-colors"
        >
          Cancel
        </button>
      )}
    </div>
  </motion.form>
)

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-stone-700">{label}</label>
      <input
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#6B1D2F] focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/15 transition-all"
      />
    </div>
  )
}
