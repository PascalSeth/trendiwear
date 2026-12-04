'use client'

import { useEffect } from 'react'
import { useSignOut } from '@/app/SignOutProvider'

export default function SignOutPage() {
  const { start } = useSignOut()
  useEffect(() => { start() }, [start])
  return null
}
