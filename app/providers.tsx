'use client'

import { LoadingOverlay } from './components/LoadingOverlay'
import { SessionProvider } from 'next-auth/react'
import { SignOutProvider } from './SignOutProvider'
import { StoreInitializer } from '@/lib/stores'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <StoreInitializer /><LoadingOverlay />
      <SignOutProvider>{children}</SignOutProvider>
    </SessionProvider>
  )
}