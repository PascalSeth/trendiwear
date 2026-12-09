'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Package,
  ArrowRight,
  X,
  Check,
} from 'lucide-react';
import Link from 'next/link';

interface SetupGuideProps {
  isVerified: boolean;
  paymentSetupComplete: boolean;
  hasProductsOrServices: boolean;
}

export default function SetupGuide({
  isVerified,
  paymentSetupComplete,
  hasProductsOrServices,
}: SetupGuideProps) {
  const steps = [
    {
      id: 'store',
      title: 'Add your first item',
      description: 'List a product or service so buyers can shop your studio.',
      icon: Package,
      isCompleted: hasProductsOrServices,
      actionText: 'Add product',
      actionUrl: '/dashboard/catalogue/products/add-product',
    },
    {
      id: 'payment',
      title: 'Set up MoMo payouts',
      description: 'Connect Mobile Money to withdraw earnings directly.',
      icon: CreditCard,
      isCompleted: paymentSetupComplete,
      actionText: 'Configure payouts',
      actionUrl: '/settings',
    },
    {
      id: 'verification',
      title: 'Verify your studio',
      description: 'Earn a verified badge to build buyer trust.',
      icon: ShieldCheck,
      isCompleted: isVerified,
      actionText: 'Verify now',
      actionUrl: '/dashboard/settings?tab=verification',
    },
  ];

  const completedCount = steps.filter((s) => s.isCompleted).length;
  const progressPercentage = Math.round((completedCount / steps.length) * 100);
  const isAllComplete = completedCount === steps.length;

  const [isExpanded, setIsExpanded] = useState(!isAllComplete);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (isAllComplete && isExpanded) {
      const t = setTimeout(() => setIsExpanded(false), 3000);
      return () => clearTimeout(t);
    }
  }, [isAllComplete, isExpanded]);

  if (isDismissed || isAllComplete) return null;

  return (
    <div className="w-full">
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-2xs">
        {/* Compact Header Bar */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsExpanded((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsExpanded((v) => !v);
            }
          }}
          className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5 cursor-pointer hover:bg-[#F8FAFC] transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                isAllComplete
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : 'bg-[#2563EB]/10 text-[#2563EB]'
              }`}
            >
              {isAllComplete ? <Check className="h-4 w-4" /> : `${completedCount}/${steps.length}`}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <h3 className="text-xs sm:text-sm font-semibold text-stone-900 truncate">
                  {isAllComplete ? "You're all set — studio ready" : 'Finish setting up your studio'}
                </h3>
                {!isAllComplete && (
                  <span className="text-[11px] text-stone-400">
                    {completedCount} of {steps.length} done
                  </span>
                )}
              </div>

              {!isAllComplete && (
                <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isAllComplete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsDismissed(true);
                }}
                aria-label="Dismiss setup banner"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="p-1.5 rounded-lg text-stone-400">
              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </div>
        </div>

        {/* Expandable 3-Step Checklist */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-stone-100"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 sm:p-5 bg-[#F8FAFC]">
                {steps.map((step) => {
                  const Icon = step.icon;
                  return (
                    <div
                      key={step.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors ${
                        step.isCompleted
                          ? 'bg-emerald-50/40 border-emerald-200/70'
                          : 'bg-white border-stone-200/80 hover:border-[#2563EB]/35'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            step.isCompleted
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-[#2563EB]/10 text-[#2563EB]'
                          }`}
                        >
                          {step.isCompleted ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Icon className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-semibold text-stone-900">{step.title}</h4>
                          <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                            {step.description}
                          </p>
                        </div>
                      </div>

                      {step.isCompleted ? (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Completed
                        </span>
                      ) : (
                        <Link
                          href={step.actionUrl}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
                        >
                          <span>{step.actionText}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
