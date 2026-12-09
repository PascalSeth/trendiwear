'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import Link from 'next/link';
import { ArrowRight, Check, Lock } from 'lucide-react';

interface SubscriptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  features: string[];
}

export function SubscriptionModal({ open, onOpenChange, features }: SubscriptionModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl border-slate-200 p-0 overflow-hidden bg-white">
        <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-sky-400/30 blur-2xl"
          />
          <DialogHeader className="relative z-10 text-left space-y-1.5">
            <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-white/15 border border-white/20 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-sky-100">
              <Lock className="h-3 w-3" /> Plus &amp; Ultra Feature
            </div>
            <DialogTitle className="font-serif text-xl font-normal text-white">
              Unlock Studio Analytics &amp; Growth Tools
            </DialogTitle>
            <DialogDescription className="text-xs text-sky-100/85">
              Upgrade your studio membership to access full performance intelligence.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-blue-100 bg-[#EFF6FF]/60 p-3.5 space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#2563EB]">
              Included when you upgrade
            </p>
            <ul className="space-y-1.5">
              {features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-xs text-slate-700">
                  <span className="h-4 w-4 rounded-full bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Not now
            </button>
            <Link
              href="/dashboard/subscription"
              className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] transition-colors flex items-center justify-center gap-1.5"
            >
              <span>View Plans</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
