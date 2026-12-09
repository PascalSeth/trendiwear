'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Check, ArrowRight, Camera } from 'lucide-react'

interface SubscriptionTier {
  id: string
  name: string
  description?: string
  weeklyPrice: number
  monthlyPrice: number
  yearlyPrice: number
  features: string[]
  analyticsAccess: boolean
  prioritySupport: boolean
  featuredBadge: boolean
  monthlyListings: number
  storageLimit: number
}

interface SubscriptionTiersProps {
  onSelectTier: (
    tierId: string,
    billingCycle: 'WEEKLY' | 'MONTHLY' | 'YEARLY',
    purchase?: 'photos'
  ) => void
  loading?: boolean
  selectedTierId?: string | null
  currentPlanName?: string
  paidThroughDate?: string | null
}

type BillingCycle = 'MONTHLY' | 'YEARLY'

export function SubscriptionTiers({
  onSelectTier,
  loading = false,
  selectedTierId = null,
  currentPlanName,
  paidThroughDate,
}: SubscriptionTiersProps) {
  const [tiers, setTiers] = useState<SubscriptionTier[]>([])
  const [loadError, setLoadError] = useState(false)
  const [loadingTiers, setLoadingTiers] = useState(true)
  const [activeCycle, setActiveCycle] = useState<BillingCycle>('MONTHLY')

  useEffect(() => {
    fetchTiers()
  }, [])

  const fetchTiers = async () => {
    setLoadError(false)
    setLoadingTiers(true)
    try {
      const response = await fetch('/api/subscriptions/tiers')
      if (!response.ok) throw new Error('Unable to load plans')
      const data = await response.json()
      setTiers(data.data || [])
    } catch (error) {
      setLoadError(true)
      console.error('Error fetching tiers:', error)
    } finally {
      setLoadingTiers(false)
    }
  }

  if (loadingTiers) {
    return (
      <div className="w-full rounded-2xl border border-stone-200/80 bg-white p-10 flex flex-col items-center justify-center gap-3">
        <LoadingMarker />
        <p className="text-xs font-medium text-stone-500">Loading plans...</p>
      </div>
    )
  }

  if (loadError || !tiers.length) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-600"
      >
        Plans are temporarily unavailable.{' '}
        <button
          type="button"
          onClick={fetchTiers}
          className="font-semibold text-[#2563EB] underline"
        >
          Try again
        </button>
      </div>
    )
  }

  const freeTier = tiers.find((t) => t.name === 'Free')
  const hasActivePaidTerm = Boolean(paidThroughDate && new Date(paidThroughDate) > new Date())
  const formattedPaidThrough = paidThroughDate
    ? new Date(paidThroughDate).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    : null

  return (
    <div className="w-full space-y-6" id="plan-selection">
      {/* Billing Cycle Toggle */}
      <div className="flex flex-col items-center gap-2">
        <div className="inline-flex p-1 rounded-full bg-stone-200/70 border border-stone-200">
          {(['MONTHLY', 'YEARLY'] as BillingCycle[]).map((cycle) => {
            const isActive = activeCycle === cycle
            return (
              <button
                key={cycle}
                type="button"
                onClick={() => setActiveCycle(cycle)}
                className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${isActive
                  ? 'bg-[#2563EB] text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
                  }`}
              >
                {cycle === 'MONTHLY' ? 'Monthly' : 'Annual'}
              </button>
            )
          })}
        </div>
        {activeCycle === 'YEARLY' && (
          <p className="text-[11px] text-stone-500">
            Paid upfront for 12 months · Included allowances refill every month
          </p>
        )}
      </div>

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {tiers.map((tier) => {
          const price = activeCycle === 'MONTHLY' ? tier.monthlyPrice : tier.yearlyPrice
          const isFree = price === 0
          const isFeatured = tier.name === 'Plus'
          const isCurrent = currentPlanName === tier.name
          const isBlockedByActiveTerm = !isFree && hasActivePaidTerm
          const isProcessing = loading && selectedTierId === tier.id
          const annualSavings = Math.max(0, tier.monthlyPrice * 12 - tier.yearlyPrice)

          let buttonLabel = `Pay for ${tier.name}`
          if (isFree) buttonLabel = isCurrent ? 'Current plan' : 'Included with your shop'
          else if (isCurrent && hasActivePaidTerm) buttonLabel = `Active through ${formattedPaidThrough}`
          else if (isBlockedByActiveTerm) buttonLabel = `Available after ${formattedPaidThrough}`

          return (
            <div
              key={`${tier.id}-${activeCycle}`}
              className={`rounded-2xl border flex flex-col justify-between overflow-hidden transition-all ${isFeatured
                ? 'bg-white border-[#2563EB] ring-1 ring-[#2563EB]/15 shadow-[0_18px_40px_-24px_rgba(37,99,235,0.35)]'
                : 'bg-white border-stone-200/80 shadow-2xs hover:border-stone-300'
                }`}
            >
              {/* Top Section */}
              <div className={`p-5 sm:p-6 space-y-4 ${isFeatured ? 'bg-[#EFF6FF]/60' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-xl font-normal text-stone-950">{tier.name}</h3>
                  {isCurrent ? (
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                      Current
                    </span>
                  ) : isFeatured ? (
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-[#2563EB] bg-white border border-[#2563EB]/20 rounded-full px-2.5 py-0.5">
                      Popular
                    </span>
                  ) : null}
                </div>

                <p className="text-xs text-stone-500 leading-relaxed min-h-[34px]">
                  {tier.description || 'Essential tools to run your shop.'}
                </p>

                <div className="pt-1">
                  {isFree ? (
                    <span className="text-3xl font-bold tracking-tight text-stone-950">Free</span>
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="text-xs font-semibold text-stone-400">GH₵</span>
                      <span className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 tabular-nums">
                        {price.toFixed(0)}
                      </span>
                      <span className="text-xs text-stone-400">
                        /{activeCycle === 'MONTHLY' ? 'month' : 'year'}
                      </span>
                    </div>
                  )}
                  {activeCycle === 'YEARLY' && !isFree && annualSavings > 0 && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      Save GH₵ {annualSavings.toFixed(0)} vs paying monthly
                    </p>
                  )}
                </div>
              </div>

              {/* Feature List */}
              <div className="p-5 sm:p-6 pt-4 border-t border-stone-100 flex-1 flex flex-col justify-between gap-6">
                <ul className="space-y-2.5">
                  {tier.features.map((feature, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-xs text-stone-700 leading-snug"
                    >
                      <span
                        className={`mt-0.5 h-4 w-4 rounded-full flex items-center justify-center shrink-0 ${isFeatured
                          ? 'bg-[#2563EB]/10 text-[#2563EB]'
                          : 'bg-stone-100 text-stone-600'
                          }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  type="button"
                  onClick={() => onSelectTier(tier.id, activeCycle)}
                  disabled={loading || isFree || isBlockedByActiveTerm}
                  className={`w-full h-10 rounded-full text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${isFree || isBlockedByActiveTerm
                    ? 'bg-stone-100 text-stone-500 hover:bg-stone-100 cursor-default'
                    : isFeatured
                      ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      : 'bg-stone-900 hover:bg-stone-800 text-white'
                    }`}
                >
                  {isProcessing ? (
                    <>
                      <LoadingMarker />
                      <span>Redirecting...</span>
                    </>
                  ) : isFree || isBlockedByActiveTerm ? (
                    <span>{buttonLabel}</span>
                  ) : (
                    <>
                      <span>{buttonLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Extra Fashion Studio Credits Add-On (available on any plan, even during an active paid term) */}
      {freeTier && (
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-stone-950">
                Extra Fashion Studio credits
              </h3>
              <p className="text-xs text-stone-500 mt-0.5 max-w-xl">
                1 credit creates a shop photo; 4 credits create a campaign photo. Purchased credits
                carry over in your wallet (included monthly plan credits reset each month).
              </p>
            </div>
          </div>

          <Button
            type="button"
            disabled={loading}
            onClick={() => onSelectTier(freeTier.id, 'MONTHLY', 'photos')}
            className="h-9 shrink-0 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-4 text-xs font-semibold"
          >
            Buy 4 credits &middot; GH₵ 10
          </Button>
        </section>
      )}
    </div>
  )
}
