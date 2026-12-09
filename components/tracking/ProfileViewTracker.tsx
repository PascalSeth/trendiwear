'use client'

import { useEffect } from 'react'
import { sendTrackingEvents, shouldCountVisit } from '@/lib/tracking-client'

/** Renders nothing. Records one de-duplicated storefront visit for the professional (user id). */
export default function ProfileViewTracker({ professionalId }: { professionalId: string }) {
  useEffect(() => {
    if (!professionalId || !shouldCountVisit('profile', professionalId)) return
    sendTrackingEvents([{ type: 'PROFILE_VIEW', professionalId }])
  }, [professionalId])

  return null
}
