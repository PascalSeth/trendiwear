'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import styles from './LoadingOverlay.module.css'

const LOADER_SRC = '/loader-bounce-transparent.webp'
const FALLBACK_SRC = '/navlogo.png'

const listeners = new Set<() => void>()
let active = 0
let preloaded = false

function begin() {
  active++
  listeners.forEach(notify => notify())
  return () => {
    active--
    listeners.forEach(notify => notify())
  }
}

// Warm-cache the full-HD animated WebP during browser idle time so slow connections
// don't block initial page render AND have the crisp loader ready instantly on navigation.
function preloadLoaderAsset() {
  if (preloaded || typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  preloaded = true
  const img = new window.Image()
  img.decoding = 'async'
  img.src = LOADER_SRC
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
  const [hdReady, setHdReady] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setHdReady(true)
    }
  }, [])

  return (
    <div className={styles.art} aria-hidden="true">
      {/* Instant cached fallback shown only while HD animation is still downloading on cold slow networks */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={FALLBACK_SRC}
        alt=""
        width={72}
        height={67}
        decoding="sync"
        className={`${styles.fallback} ${hdReady ? styles.fallbackHidden : ''}`}
      />

      {/* Full-HD 262x243 animated loader-bounce WebP */}
      <picture className={styles.hdPicture}>
        <source media="(prefers-reduced-motion: reduce)" srcSet={FALLBACK_SRC} />
        <img
          ref={imgRef}
          src={LOADER_SRC}
          alt=""
          width={262}
          height={243}
          decoding="async"
          fetchPriority="high"
          onLoad={() => setHdReady(true)}
          className={`${styles.hd} ${hdReady ? styles.hdVisible : ''}`}
        />
      </picture>
    </div>
  )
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

  // Preload HD loader-bounce in the background once the page is idle
  useEffect(() => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
    if (idle) {
      const id = idle(preloadLoaderAsset, { timeout: 2500 })
      return () => (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id)
    }
    const timer = setTimeout(preloadLoaderAsset, 1200)
    return () => clearTimeout(timer)
  }, [])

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

  return (
    <>
      <Suspense fallback={null}><NavigationProgress /></Suspense>
      <dialog ref={dialog} className={styles.overlay} aria-label="Loading" onCancel={() => setVisible(false)}>
        {visible && <div role="status"><LoaderImage /><span className="sr-only">Loading…</span></div>}
      </dialog>
    </>
  )
}
