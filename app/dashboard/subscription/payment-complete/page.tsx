'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';

export default function PaymentCompletePage() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'failed'>('loading');
  const [message, setMessage] = useState('Verifying transaction with Paystack billing server...');

  useEffect(() => {
    const verifyPayment = async () => {
      const reference = searchParams.get('reference');

      if (!reference) {
        setStatus('failed');
        setMessage('No payment reference was provided in the callback URL.');
        return;
      }

      try {
        const response = await fetch(`/api/subscriptions/verify?reference=${reference}`, {
          method: 'GET',
        });

        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setStatus('success');
            setMessage(
              reference.startsWith('SUB-PHOTO-')
                ? 'Four Fashion Studio credits have been added to your account.'
                : 'Your membership is active.'
            );
          } else {
            setStatus('failed');
            setMessage(
              data.error || 'Payment verification encountered an issue. Please contact support.'
            );
          }
        } else {
          const errData = await response.json().catch(() => ({}));
          setStatus('failed');
          setMessage(errData.error || 'Unable to verify payment with the gateway server.');
        }
      } catch (error) {
        console.error('Error verifying payment:', error);
        setStatus('failed');
        setMessage('Network error during verification. Your payment status is safe.');
      }
    };

    const timer = setTimeout(() => {
      verifyPayment();
    }, 1000);

    return () => clearTimeout(timer);
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-xl">
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-7 sm:p-10 shadow-[0_16px_44px_-20px_rgba(37,99,235,0.2)] space-y-6 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.08] blur-3xl"
          />

          <div className="relative z-10 space-y-6">
            {/* Status Animated Icon */}
            <div className="flex justify-center">
              <AnimatePresence mode="wait">
                {status === 'loading' && (
                  <motion.div
                    key="loading"
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.85, opacity: 0 }}
                    className="h-16 w-16 rounded-2xl bg-[#EFF6FF] border border-blue-200/80 flex items-center justify-center text-[#2563EB]"
                  >
                    <LoadingMarker />
                  </motion.div>
                )}

                {status === 'success' && (
                  <motion.div
                    key="success"
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="h-16 w-16 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600"
                  >
                    <CheckCircle2 className="h-8 w-8" />
                  </motion.div>
                )}

                {status === 'failed' && (
                  <motion.div
                    key="failed"
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="h-16 w-16 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600"
                  >
                    <AlertCircle className="h-8 w-8" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Paystack Verification
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl text-slate-900 tracking-tight">
                {status === 'loading' && 'Verifying Payment…'}
                {status === 'success' && 'Payment Confirmed'}
                {status === 'failed' && 'Verification Unsuccessful'}
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                {message}
              </p>
            </div>

            {status === 'success' && (
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/80 p-4 text-left space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  Payment Status
                </p>
                <p className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Paystack Transaction Verified &amp; Active</span>
                </p>
              </div>
            )}

            {status === 'failed' && (
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 text-left space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Next Steps
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  If funds were deducted, return to Subscription Overview to confirm your plan
                  status or retry verification.
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Link
                href="/dashboard"
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Go to Dashboard</span>
              </Link>
              <Link
                href="/dashboard/subscription"
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-full border border-slate-200/90 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors"
              >
                <span>Subscription Overview</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
