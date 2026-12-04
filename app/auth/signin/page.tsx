import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { Suspense } from 'react'
import AuthPageClient from '@/app/auth/signin/AuthPageClient'

import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>
}) {
  const { callbackUrl } = await searchParams;
  const session = await getServerSession(authOptions)
  
  if (session) {
    redirect(callbackUrl || '/')
  }

  return (
    <Suspense fallback={
      <div role="status" className="flex flex-1 w-full bg-[#f5f4ee] items-center justify-center">
        <LoadingMarker />
        <span className="sr-only">Loading your account</span>
      </div>
    }>
      <AuthPageClient />
    </Suspense>
  )
}
