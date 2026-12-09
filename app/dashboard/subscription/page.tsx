'use client'

import { useLoadingOverlay } from '@/app/components/LoadingOverlay'
import { useCallback, useState } from 'react'
import { SubscriptionTiers } from '@/components/subscription/SubscriptionTiers'
import {
  CurrentSubscriptionStatus,
  type MembershipSummary,
} from '@/components/subscription/CurrentSubscriptionStatus'
import { AlertCircle, ShieldCheck, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'

const BILLING_FAQS = [
  {
    q: 'How do plan changes work?',
    a: 'Paid plans are prepaid for 1 month or 12 months. When your current paid period ends, you can choose Free, Plus, or Ultra for your next period.',
  },
  {
    q: 'What happens when a paid plan ends?',
    a: 'Your shop automatically returns to the Free plan (15 active listings). You will not be auto-charged, and you can still take orders and bookings.',
  },
  {
    q: 'How do AI allowances work?',
    a: 'Trendibot messages and included Fashion Studio credits refill each month (even on annual plans). Free includes 1 one-time welcome market report; Plus and Ultra refill monthly.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'Paystack supports Mobile Money (MTN MoMo, Telecel Cash, AT Money), cards, and bank transfers.',
  },
]

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(false)
  useLoadingOverlay(loading)
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [membership, setMembership] = useState<MembershipSummary | null>(null)

  const handleMembershipLoaded = useCallback((summary: MembershipSummary) => {
    setMembership(summary)
  }, [])

  const handleSelectTier = async (
    tierId: string,
    billingCycle: 'WEEKLY' | 'MONTHLY' | 'YEARLY',
    purchase?: 'photos'
  ) => {
    setLoading(true)
    setSelectedTierId(tierId)
    setError(null)

    try {
      const paymentResponse = await fetch('/api/subscriptions/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierId,
          purchase,
          billingCycle,
          callbackUrl: `${window.location.origin}/dashboard/subscription/payment-complete`,
        }),
      })

      if (!paymentResponse.ok) {
        const errorData = await paymentResponse.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to initialize subscription checkout')
      }

      const paymentData = await paymentResponse.json()

      if (paymentData.data?.authorizationUrl) {
        toast.success('Redirecting to Paystack secure checkout...')
        window.location.href = paymentData.data.authorizationUrl
      } else {
        throw new Error('Payment gateway did not return authorization URL')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An error occurred during checkout'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      setSelectedTierId(null)
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 p-4 sm:p-6 font-sans">
      {/* Compact Header */}
      <header className="space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#2563EB] font-semibold">
          Studio Membership
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-normal text-stone-950 tracking-tight">
          Subscription &amp; Plans
        </h1>
        <p className="text-xs text-stone-500 max-w-xl">
          View your active plan allowances, buy extra Fashion Studio credits, or pay for a monthly
          or annual plan via Paystack.
        </p>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2.5 text-red-800 text-xs font-medium">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Current Membership & Usage */}
      <CurrentSubscriptionStatus onLoaded={handleMembershipLoaded} />

      {/* Plans Section */}
      <section className="space-y-4 pt-2">
        <div className="text-center max-w-lg mx-auto space-y-1">
          <h2 className="font-serif text-xl sm:text-2xl font-normal text-stone-950">
            Choose a plan for your studio
          </h2>
          <p className="text-xs text-stone-500">
            Prepaid monthly or annual access — no surprise auto-renewals.
          </p>
        </div>

        <SubscriptionTiers
          onSelectTier={handleSelectTier}
          loading={loading}
          selectedTierId={selectedTierId}
          currentPlanName={membership?.planName}
          paidThroughDate={membership?.currentSubscription?.nextRenewalDate ?? null}
        />
      </section>

      {/* Compact Billing FAQ */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <h3 className="text-sm font-semibold text-stone-950">How billing works</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {BILLING_FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-stone-200/70 bg-[#F8FAFC] p-4 space-y-1"
            >
              <h4 className="text-xs font-semibold text-stone-900">{item.q}</h4>
              <p className="text-xs text-stone-500 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Velvet Wine Billing Policy Bar */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB] p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-sky-200 text-[11px] font-mono uppercase tracking-[0.16em]">
            <ShieldCheck className="w-3.5 h-3.5" /> Prepaid &amp; transparent
          </div>
          <h3 className="font-serif text-lg font-normal">Pay once for the period you choose</h3>
          <p className="text-xs text-sky-100/80 max-w-lg">
            No hidden setup fees and no automatic card charges. Plans activate right after Paystack
            confirmation.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-sky-200" /> No auto-charges
        </span>
      </section>
    </div>
  )
}
