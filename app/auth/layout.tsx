import '../globals.css'
import { Providers } from '../providers'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Cormorant_Garamond, DM_Sans } from 'next/font/google'

const authSans = DM_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-auth-sans' })
const authSerif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500'], style: ['normal', 'italic'], display: 'swap', variable: '--font-auth-serif' })

export const metadata = {
  title: 'Login - TrendiZip',
  description: 'Sign in to your TrendiZip account',
}

function AuthNavbar() {
  return (
    <header className="relative z-10 flex h-[56px] shrink-0 items-center justify-between bg-[#f5f4ee] px-[clamp(14px,2vw,32px)] text-[#263b2e] md:h-[64px]" style={{ fontFamily: 'var(--font-auth-sans), sans-serif' }}>
        <Link href="/" aria-label="TrendiZip home" className="group flex items-center gap-2.5 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#698251]">
          <Image 
            src="/navlogo.png" 
            alt="TrendiZip" 
            width={32}
            height={32}
            className="h-7 w-auto object-contain transition-opacity group-hover:opacity-70"
          />
          <span className="text-[26px] font-medium tracking-[-0.045em] md:text-[30px]" style={{ fontFamily: 'var(--font-auth-serif), Georgia, serif' }}>TrendiZip<span className="text-[#85925e]">.</span></span>
        </Link>
        <span className="hidden text-[9px] uppercase tracking-[0.22em] text-[#737969] md:block">Fashion. People. Possibilities.</span>
        <Link
          href="/"
          className="flex min-h-10 items-center gap-2 rounded-sm text-[11px] font-medium text-[#59634f] transition-colors hover:text-[#263b2e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#698251]"
        >
          <ArrowLeft size={13} strokeWidth={1.75} />
          Back to home
        </Link>
    </header>
  )
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/navlogo.png" />
      </head>
      <body className={`${authSans.variable} ${authSerif.variable} bg-[#f5f4ee]`}>
        <Providers>
          <div className="flex min-h-dvh flex-col bg-[#f5f4ee]">
            <AuthNavbar />
            <div className="flex min-h-0 flex-1 flex-col">
              {children}
            </div>
          </div>
        </Providers>
      </body>
    </html>
  )
}
