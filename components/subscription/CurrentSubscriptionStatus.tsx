'use client'

import { useEffect, useState } from 'react'
import { Calendar } from 'lucide-react'

export interface MembershipSummary {
  planName: string
  legacy: boolean
  productCount: number
  productLimit: number
  aiCreditsBalance: number
  messagesRemaining: number
  reportsRemaining: number
  currentSubscription?: { nextRenewalDate: string }
}

interface CurrentSubscriptionStatusProps {
  onLoaded?: (membership: MembershipSummary) => void
}

export function CurrentSubscriptionStatus({ onLoaded }: CurrentSubscriptionStatusProps) {
  const [data, setData] = useState<MembershipSummary>()
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/subscriptions/trial', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const payload = (await response.json()).data as MembershipSummary
        if (!cancelled) {
          setData(payload)
          onLoaded?.(payload)
        }
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [onLoaded])

  if (error) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-stone-200 bg-white p-5 text-xs text-stone-500"
      >
        Unable to load membership details right now.
      </div>
    )
  }

  if (!data) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="rounded-2xl border border-stone-200/80 bg-white p-5 animate-pulse space-y-4"
      >
        <div className="h-5 w-40 rounded bg-stone-100" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-stone-100" />
          ))}
        </div>
      </div>
    )
  }

  const listingPct =
    data.productLimit > 0
      ? Math.min(100, Math.round((data.productCount / data.productLimit) * 100))
      : 0

  const isPaidActive = Boolean(
    data.currentSubscription?.nextRenewalDate &&
    new Date(data.currentSubscription.nextRenewalDate) > new Date()
  )

  const balances = [
    {
      label: 'Active listings',
      value: `${data.productCount} / ${data.productLimit}`,
      progress: listingPct,
    },
    {
      label: 'Fashion Studio credits',
      value: String(data.aiCreditsBalance),
    },
    ...(data.legacy
      ? []
      : [
        {
          label: 'Trendibot messages left',
          value: String(data.messagesRemaining),
        },
        {
          label: isPaidActive ? 'Market reports left' : 'Welcome report left',
          value: String(data.reportsRemaining),
        },
      ]),
  ]

  return (
    <section
      aria-label="Current membership status"
      className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-2xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 bg-[#EFF6FF]/70 px-5 py-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#2563EB] font-semibold">
            Current Plan
          </span>
          <h2 className="font-serif text-xl font-normal text-stone-950 leading-tight mt-0.5">
            {data.planName || 'Free'} membership
          </h2>
        </div>

        {isPaidActive && data.currentSubscription ? (
          <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full border border-[#2563EB]/20 bg-white px-3 py-1 text-xs font-medium text-stone-700">
            <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>
              Paid through{' '}
              {new Date(data.currentSubscription.nextRenewalDate).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center self-start sm:self-center rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600">
            Free plan active
          </span>
        )}
      </div>

      <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 sm:p-5">
        {balances.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-stone-200/70 bg-[#F8FAFC] p-3.5 flex flex-col justify-between gap-2"
          >
            <dt className="text-[11px] font-medium text-stone-500">{item.label}</dt>
            <div>
              <dd className="text-xl font-bold text-stone-950 tabular-nums leading-none">
                {item.value}
              </dd>
              {typeof item.progress === 'number' && (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </dl>
    </section>
  )
}
