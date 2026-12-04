'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Role } from '@prisma/client'

export function SubscriptionStatusBadge({ role }: { role?: Role }) {
  const admin = role === Role.SUPER_ADMIN || role === Role.ADMIN
  const [plan, setPlan] = useState('')
  useEffect(() => {
    if (admin || role !== Role.PROFESSIONAL) return
    let mounted = true
    async function refresh() {
      try {
        const response = await fetch('/api/subscriptions/trial', { cache: 'no-store' })
        if (!response.ok) return
        const result = await response.json()
        if (mounted) setPlan(result.data?.planName ?? 'Free')
      } catch { /* Keep the previous label while offline. */ }
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => { mounted = false; window.removeEventListener('focus', refresh) }
  }, [role, admin])
  if (admin) return <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs">{role === Role.SUPER_ADMIN ? 'Super Admin' : 'Admin'}</span>
  if (role !== Role.PROFESSIONAL) return null
  return <Link href="/dashboard/subscription" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{plan || 'Membership'}</Link>
}
