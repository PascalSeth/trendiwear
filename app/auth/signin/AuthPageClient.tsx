
'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { signIn, useSession } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  
  LockKeyhole } from 'lucide-react'

import styles from './signin.module.css'

function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

function getSafeCallback(value: string | null) {
  if (!value) return '/'

  try {
    const base = 'https://internal.invalid'
    const url = new URL(value, base)

    if (url.origin !== base) return '/'

    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}

export default function AuthPageClient() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { status } = useSession()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signingIn = useRef(false)

  const isSignup = searchParams.get('mode') === 'signup'

  const callbackUrl = getSafeCallback(
    searchParams.get('callbackUrl')
  )

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(callbackUrl)
    }
  }, [status, router, callbackUrl])

  const changeMode = (mode: 'signin' | 'signup') => {
    if (loading) return

    const params = new URLSearchParams(
      searchParams.toString()
    )

    params.set('mode', mode)
    params.delete('error')

    setError(null)

    router.replace(
      `/auth/signin?${params.toString()}`,
      { scroll: false }
    )
  }

  const handleGoogleSignIn = async () => {
    if (signingIn.current || status !== 'unauthenticated') {
      return
    }

    signingIn.current = true
    setLoading(true)
    setError(null)

    try {
      await signIn('google', { callbackUrl })
    } catch {
      setError(
        'Unable to connect to Google. Please try again.'
      )

      setLoading(false)
      signingIn.current = false
    }
  }

  const authError =
    error ||
    (searchParams.get('error')
      ? 'Sign-in was unsuccessful. Please try again.'
      : null)

  const buttonLabel = loading
    ? 'Connecting to Google…'
    : status === 'loading'
      ? 'Checking your session…'
      : status === 'authenticated'
        ? 'Taking you back…'
        : isSignup
          ? 'Sign up with Google'
          : 'Continue with Google'

  return (
    <main className={styles.page}>
      <div className={styles.layout}>

        {/* Editorial campaign */}

        <section
          className={styles.editorial}
          aria-label="TrendiZip fashion campaign"
        >
          <Image
            src="/images/auth/trendizip-campaign.png"
            alt="TrendiZip independent fashion editorial"
            fill
            priority
            sizes="(min-width: 768px) 55vw, 100vw"
            className={styles.campaignImage}
          />

          <div className={styles.imageOverlay} />

          <div className={styles.editorialTop}>
            <span className={styles.collectionTag}>
              <span className={styles.statusDot} />
              THE STYLE EDIT
            </span>

            <span className={styles.edition}>
              TZ / 01
            </span>
          </div>

          <div className={styles.editorialContent}>
            <span className={styles.editorialEyebrow}>
              THE ART OF BEING YOURSELF
            </span>

            <h2>
              Wear what
              <br />
              <em>feels like you.</em>
            </h2>

            <div className={styles.editorialBottom}>
              <p>
                Independent fashion.
                <br />
                Endless ways to be yourself.
              </p>

              <Link
                href="/shopping"
                className={styles.collectionArrow}
                aria-label="Explore the collection"
              >
                <ArrowUpRight size={21} strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          <div className={styles.imageIndex}>
            <span>01</span>
            <span className={styles.indexLine} />
            <span>01</span>
          </div>
        </section>

        {/* Authentication */}

        <section
          className={styles.account}
          aria-labelledby="account-heading"
        >
          <div className={styles.accountDecoration}>
            TZ.
          </div>

          <div className={styles.accountInner}>

            <div
              className={styles.modeSwitch}
              aria-label="Account options"
            >
              <span
                className={`${styles.modeIndicator} ${isSignup ? styles.modeIndicatorRight : ''
                  }`}
              />

              <button
                type="button"
                aria-pressed={!isSignup}
                disabled={loading}
                onClick={() => changeMode('signin')}
              >
                Sign in
              </button>

              <button
                type="button"
                aria-pressed={isSignup}
                disabled={loading}
                onClick={() => changeMode('signup')}
              >
                Create account
              </button>
            </div>

            <div
              className={styles.formContent}
              key={isSignup ? 'signup' : 'signin'}
            >
              <div className={styles.formEyebrow}>
                <span />
                YOUR STYLE. YOUR SPACE.
              </div>

              <h1 id="account-heading">
                {isSignup ? (
                  <>
                    Make it
                    <br />
                    <em>yours.</em>
                  </>
                ) : (
                  <>
                    Welcome
                    <br />
                    <em>back.</em>
                  </>
                )}
              </h1>

              <p className={styles.intro}>
                {isSignup
                  ? 'Discover independent designers and a world of fashion that feels uniquely yours.'
                  : 'Your favourite designers, saved pieces and next great look. All waiting for you.'}
              </p>

              {authError && (
                <div
                  role="alert"
                  className={styles.error}
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={
                  loading || status !== 'unauthenticated'
                }
                aria-busy={loading}
                className={styles.googleButton}
              >
                <span className={styles.googleIcon}>
                  {loading ? (
                    <LoadingMarker />
                  ) : (
                    <GoogleMark />
                  )}
                </span>

                <span aria-live="polite">
                  {buttonLabel}
                </span>

                <ArrowUpRight
                  size={17}
                  strokeWidth={1.7}
                  className={styles.buttonArrow}
                  aria-hidden="true"
                />
              </button>

              <p className={styles.secureNote}>
                <LockKeyhole
                  size={11}
                  aria-hidden="true"
                />
                Secure access. No extra passwords.
              </p>

              <div className={styles.divider}>
                <span />
                <span className={styles.dividerMark}>✳</span>
                <span />
              </div>

              <p className={styles.terms}>
                By continuing, you agree to our{' '}
                <Link href="/terms-conditions">
                  Terms of Service
                </Link>
                {' '}and{' '}
                <Link href="/privacy-policy">
                  Privacy Policy
                </Link>.
              </p>
            </div>
          </div>

          <div className={styles.accountBottom}>
            <span>Good style knows no rules.</span>

            <Link href="/shopping">
              Discover more
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </section>
      </div>

      {/* Compact footer */}

      <footer className={styles.footer}>
        <span>
          Individual style. Independent spirit.
        </span>

        <span>
          © {new Date().getFullYear()} TrendiZip
        </span>
      </footer>
    </main>
  )
}
