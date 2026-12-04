'use client'

import { useEffect, useState } from 'react'

interface Membership {
  planName: string
  legacy: boolean
  productCount: number
  productLimit: number
  aiCreditsBalance: number
  messagesRemaining: number
  reportsRemaining: number
  currentSubscription?: { nextRenewalDate: string }
}

export function CurrentSubscriptionStatus() {
  const [data, setData] = useState<Membership>()
  const [error, setError] = useState(false)
  useEffect(() => {
    fetch('/api/subscriptions/trial', { cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error()
      setData((await response.json()).data)
    }).catch(() => setError(true))
  }, [])
  if (!data) return <p role="status">{error ? 'Unable to load membership details.' : 'Loading membership…'}</p>
  const balances = [
    ['Active listings', data.productCount + ' / ' + data.productLimit],
    ['Fashion Studio credits', data.aiCreditsBalance],
    ...data.legacy ? [] : [['Trendibot AI messages remaining', data.messagesRemaining], ['Market reports remaining', data.reportsRemaining]],
  ]
  return <section className="rounded-2xl border bg-white p-6">
    <h2 className="text-xl font-semibold">{data.planName ?? 'Free'} membership</h2>
    {data.currentSubscription && <p className="mt-1 text-sm text-slate-600">Paid through {new Date(data.currentSubscription.nextRenewalDate).toLocaleDateString()}</p>}
    <dl className="mt-5 grid grid-cols-2 gap-5 md:grid-cols-4">{balances.map(([label, value]) =>
      <div key={label}><dt className="text-xs text-slate-600">{label}</dt><dd className="mt-1 text-xl font-semibold">{value}</dd></div>
    )}</dl>
  </section>
}
