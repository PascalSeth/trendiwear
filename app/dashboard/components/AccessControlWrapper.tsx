'use client';

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BarChart3, Lock } from 'lucide-react';
import { SubscriptionModal } from '@/components/subscription/SubscriptionModal';

interface AccessControlWrapperProps {
  children: React.ReactNode;
  requiredPermission: 'ADD_PRODUCT' | 'ADD_SERVICE' | 'VIEW_ANALYTICS';
}

export function AccessControlWrapper({
  children,
  requiredPermission,
}: AccessControlWrapperProps) {
  const [canAccess, setCanAccess] = useState(true);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const res = await fetch('/api/subscriptions/manage');
        if (!res.ok) {
          setCanAccess(false);
          setShowModal(true);
          setLoading(false);
          return;
        }

        const { data } = await res.json();

        const permissionMap: Record<string, keyof typeof data> = {
          ADD_PRODUCT: 'canAddProducts',
          ADD_SERVICE: 'canCreateServices',
          VIEW_ANALYTICS: 'canViewAnalytics',
        };

        const hasPermission = data?.[permissionMap[requiredPermission]] ?? false;
        setCanAccess(hasPermission);
        if (!hasPermission) {
          setShowModal(true);
        }
      } catch (error) {
        console.error('Error checking subscription:', error);
        setCanAccess(false);
        setShowModal(true);
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [requiredPermission]);

  if (loading) {
    return (
      <>
        <LoadingMarker />
        <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-4">
          <div className="h-24 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
              />
            ))}
          </div>
          <div className="h-80 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
        </div>
      </>
    );
  }

  const featureNames = {
    ADD_PRODUCT: ['Add products', 'Edit products', 'Manage inventory'],
    ADD_SERVICE: ['Create services', 'Edit services', 'Manage offerings'],
    VIEW_ANALYTICS: [
      'Revenue & conversion charts',
      'Shopper search & traffic attribution',
      'Repeat buyer & lifetime value insights',
    ],
  };

  if (!canAccess) {
    return (
      <>
        <SubscriptionModal
          open={showModal}
          onOpenChange={setShowModal}
          features={featureNames[requiredPermission]}
        />
        <div className="w-full max-w-4xl mx-auto p-4 sm:p-8">
          <div className="relative overflow-hidden rounded-3xl border border-blue-500/20 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-6 sm:p-10 text-white shadow-[0_22px_50px_-20px_rgba(37,99,235,0.5)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-sky-400/25 blur-3xl"
            />
            <div className="relative z-10 max-w-lg space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-sky-100">
                <Lock className="h-3 w-3" /> Included in Plus &amp; Ultra
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-normal leading-tight">
                Deep Studio Analytics &amp; Buyer Insights
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
                Track your revenue trajectory, best-converting garments, repeat buyers, traffic
                sources, and trending marketplace searches by upgrading to Plus or Ultra.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/dashboard/subscription"
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-white hover:bg-sky-50 text-[#1D4ED8] text-xs font-semibold shadow-sm transition-colors"
                >
                  <span>Explore Plus &amp; Ultra</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-sky-200" />
                  <span>See included features</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return <>{children}</>;
}
