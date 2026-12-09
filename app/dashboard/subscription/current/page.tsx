'use client';

import Link from 'next/link';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { CurrentSubscriptionStatus } from '@/components/subscription/CurrentSubscriptionStatus';

export default function CurrentSubscriptionPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans">
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header Card */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
          />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Studio Membership
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
                My Subscription
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Review your current studio plan, monthly AI allowances, and active billing cycle.
              </p>
            </div>

            <Link
              href="/dashboard/subscription"
              className="inline-flex items-center gap-1.5 self-start sm:self-center h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all shrink-0"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>View All Plans</span>
            </Link>
          </div>
        </section>

        {/* Current Subscription Status */}
        <CurrentSubscriptionStatus />

        {/* Footer Back Action */}
        <div className="flex items-center justify-between pt-1">
          <Link
            href="/dashboard/subscription"
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Subscription &amp; Plans</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
