'use client'

import { LoadingMarker } from './components/LoadingOverlay'
import { signOut } from 'next-auth/react'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import styles from './SignOut.module.css'

type SignOutAction = { pending: boolean; start: (destination?: string) => void }
const SignOutContext = createContext<SignOutAction | null>(null)

export function useSignOut() {
  const action = useContext(SignOutContext)
  if (!action) throw new Error('Sign-out requires SignOutProvider')
  return action
}

export function SignOutProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'idle' | 'pending' | 'error'>('idle')
  const locked = useRef(false)
  const target = useRef('/auth/signin')
  const dialog = useRef<HTMLDialogElement>(null)

  const start = useCallback(async (destination = '/auth/signin') => {
    if (locked.current) return
    locked.current = true
    target.current = destination
    setState('pending')
    try {
      const result = await signOut({ redirect: false, callbackUrl: destination })
      if (!result?.url) throw new Error('Missing sign-out redirect')
      window.location.replace(result.url)
    } catch {
      locked.current = false
      setState('error')
    }
  }, [])

  useEffect(() => {
    if (state === 'error' && !dialog.current?.open) dialog.current?.showModal()
  }, [state])

  return <SignOutContext.Provider value={{ pending: state === 'pending', start }}>
    {children}
    {state === 'pending' && <LoadingMarker />}
    {state === 'error' && <dialog ref={dialog} className={styles.dialog} aria-labelledby="signout-title" onCancel={event => event.preventDefault()}>
      <div className={styles.panel}>
        <h2 id="signout-title" role="status">Sign-out interrupted</h2>
        {state === 'error' && <><p>Check your connection and try again.</p>
          <button onClick={() => start(target.current)}>Try again</button>
          <a href="/">Return home</a></>}
      </div>
    </dialog>}
  </SignOutContext.Provider>
}
