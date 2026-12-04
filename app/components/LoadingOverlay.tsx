'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import styles from './LoadingOverlay.module.css'

const listeners = new Set<() => void>()
let active = 0
function begin() {
  active++
  listeners.forEach(notify => notify())
  return () => {
    active--
    listeners.forEach(notify => notify())
  }
}

// Each mounted loading state owns one registration, including overlapping requests.
export function useLoadingOverlay(pending: boolean) {
  useEffect(() => pending ? begin() : undefined, [pending])
}

export function LoadingMarker() {
  useLoadingOverlay(true)
  return null
}

export function LoaderImage() {
  return <picture className={styles.art}>
    <source media="(prefers-reduced-motion: reduce)" srcSet="/navlogo.png" />
    <img src="/loader-bounce-small.webp" alt="" width={64} height={59} />
  </picture>
}

function NavigationProgress() {
  const path = usePathname()
  const search = useSearchParams().toString()
  const release = useRef<(() => void) | undefined>(undefined)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function finish() {
      clearTimeout(timer)
      release.current?.()
      release.current = undefined
    }
    function start() {
      if (!release.current) release.current = begin()
      clearTimeout(timer)
      timer = setTimeout(finish, 30000)
    }
    window.addEventListener('trendizip:navigate', start)
    window.addEventListener('pageshow', finish)
    return () => {
      window.removeEventListener('trendizip:navigate', start)
      window.removeEventListener('pageshow', finish)
      finish()
    }
  }, [path, search])
  return null
}

export function LoadingOverlay() {
  const path = usePathname()
  if (path === '/dashboard' || path?.startsWith('/dashboard/')) return null
  return <PublicLoadingOverlay />
}

function PublicLoadingOverlay() {
  const [visible, setVisible] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    function sync() {
      if (active && !timer) timer = setTimeout(() => setVisible(true), 180)
      if (!active) {
        clearTimeout(timer)
        timer = undefined
        setVisible(false)
      }
    }
    listeners.add(sync)
    sync()
    return () => { listeners.delete(sync); clearTimeout(timer) }
  }, [])
  useEffect(() => {
    if (visible && dialog.current && !dialog.current.open) dialog.current.showModal()
    if (!visible) dialog.current?.close()
  }, [visible])
  return <>
    <Suspense fallback={null}><NavigationProgress /></Suspense>
    <dialog ref={dialog} className={styles.overlay} aria-label="Loading" onCancel={() => setVisible(false)}>
      {visible && <div role="status"><LoaderImage /><span className="sr-only">Loading…</span></div>}
    </dialog>
  </>
}
