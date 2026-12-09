'use client';

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ArrowUpRight,
  AlertCircle,
  Check,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { ProviderLogo } from './ProviderLogos';

interface PayoutLimits {
  tierName: string;
  minThreshold: number;
  isFreePayout: boolean;
  payoutFee: number;
  standardFee?: number;
  isUnlimitedFree?: boolean;
  recentCountThisWeek: number;
  nextFreePayoutAt?: string | null;
}

interface PayoutRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableBalance: number;
  currencySymbol?: string;
  defaultMomoNumber?: string;
  defaultMomoProvider?: string;
  onSuccess: (newBalance?: number) => void;
}

const PROVIDERS = [
  { id: 'MTN', name: 'MTN MoMo', hint: '024 · 054 · 055 · 059' },
  { id: 'TELECEL', name: 'Telecel Cash', hint: '020 · 050' },
  { id: 'AT', name: 'AT Money', hint: '026 · 027 · 056 · 057' },
];

function normalizeProvider(raw?: string): string {
  const upper = (raw || 'MTN').toUpperCase();
  if (upper === 'VOD' || upper === 'VODAFONE' || upper === 'TELECEL') return 'TELECEL';
  if (upper === 'ATL' || upper === 'AIRTELTIGO' || upper === 'AT') return 'AT';
  return 'MTN';
}

export const PayoutRequestModal: React.FC<PayoutRequestModalProps> = ({
  isOpen,
  onClose,
  availableBalance,
  currencySymbol = 'GH₵',
  defaultMomoNumber = '',
  defaultMomoProvider = 'MTN',
  onSuccess,
}) => {
  const payoutAttempt = useRef<{ details: string; key: string } | null>(null);
  const [amount, setAmount] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>(defaultMomoNumber);
  const [accountName, setAccountName] = useState<string>('');
  const [provider, setProvider] = useState<string>(normalizeProvider(defaultMomoProvider));
  const [loading, setLoading] = useState<boolean>(false);
  const [limits, setLimits] = useState<PayoutLimits | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/payouts/request', {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.limits) setLimits(data.limits);
        if (data.momoNumber) setAccountNumber((prev) => prev || data.momoNumber);
        if (data.momoProvider) setProvider(normalizeProvider(data.momoProvider));
      })
      .catch((err) => console.error('Error fetching payout limits:', err));
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const minThreshold = limits?.minThreshold ?? 50.0;
  const isFreePayout = limits?.isFreePayout ?? true;
  const payoutFee = limits?.payoutFee ?? 0.0;
  const standardFee = limits?.standardFee ?? 1.0;
  const isUnlimitedFree = Boolean(limits?.isUnlimitedFree);
  const nextFreeLabel = limits?.nextFreePayoutAt
    ? new Date(limits.nextFreePayoutAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : null;

  const numericAmount = parseFloat(amount) || 0;
  const totalRequired = numericAmount + (numericAmount > 0 ? payoutFee : 0);
  const remainingBalance = Math.max(0, availableBalance - totalRequired);
  const isBelowMin = numericAmount > 0 && numericAmount < minThreshold;
  const isOverBalance = totalRequired > availableBalance;

  const handlePercentageAmount = (pct: number) => {
    if (pct === 100) {
      const maxWithdrawable = Math.max(0, availableBalance - (isFreePayout ? 0 : payoutFee));
      setAmount(maxWithdrawable > 0 ? maxWithdrawable.toFixed(2) : '');
      return;
    }
    const val = (availableBalance * pct) / 100;
    setAmount(val > 0 ? val.toFixed(2) : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (isNaN(numericAmount) || numericAmount < minThreshold) {
      toast.error(
        `Minimum withdrawal for your ${limits?.tierName || 'Free'} plan is ${currencySymbol} ${minThreshold.toFixed(2)}.`
      );
      return;
    }

    if (totalRequired > availableBalance) {
      toast.error(
        `Insufficient balance. Total required is ${currencySymbol} ${totalRequired.toFixed(2)}.`
      );
      return;
    }

    if (!accountNumber.trim()) {
      toast.error('Please enter a valid Ghana Mobile Money number.');
      return;
    }

    if (!accountName.trim()) {
      toast.error('Please enter the registered Mobile Money account holder name.');
      return;
    }

    setLoading(true);
    try {
      const details = JSON.stringify([
        numericAmount,
        accountNumber.trim(),
        accountName.trim(),
        provider,
      ]);
      if (payoutAttempt.current?.details !== details) {
        payoutAttempt.current = { details, key: crypto.randomUUID() };
      }
      const res = await fetch('/api/payouts/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': payoutAttempt.current.key,
        },
        body: JSON.stringify({
          amount: numericAmount,
          accountNumber: accountNumber.trim(),
          accountName: accountName.trim(),
          provider,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit payout request');
      }

      if (data.status === 'FAILED') toast.error(data.message);
      else toast.success(data.message);
      payoutAttempt.current = null;

      onSuccess(data.newAccountBalance);
      onClose();
    } catch (err: unknown) {
      const errObj = err as { message?: string };
      toast.error(errObj.message || 'Error processing withdrawal');
    } finally {
      setLoading(false);
    }
  };

  const activeProvider = PROVIDERS.find((p) => p.id === provider) || PROVIDERS[0];
  const canSubmit =
    !loading &&
    availableBalance >= minThreshold &&
    !isOverBalance &&
    !isBelowMin &&
    numericAmount > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
      aria-labelledby="withdraw-modal-title"
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 flex flex-col max-h-[92dvh] sm:max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Sheet Handle */}
        <div className="sm:hidden w-10 h-1 bg-slate-200 rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <h3
              id="withdraw-modal-title"
              className="font-serif text-lg font-normal text-slate-950 leading-tight"
            >
              Withdraw earnings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Send funds directly to your Ghana Mobile Money wallet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdrawal modal"
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="payout-request-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4"
        >
          {/* Compact Blue Glow Balance Card */}
          <div className="rounded-xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono uppercase tracking-[0.16em] text-sky-200">
                Available balance
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                {limits?.tierName || 'Free'} plan
              </span>
            </div>

            <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums leading-none">
              {currencySymbol}{' '}
              {availableBalance.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>

            <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[11px] text-sky-100/90">
              <span>
                Min:{' '}
                <strong className="text-white font-semibold">
                  {currencySymbol} {minThreshold.toFixed(2)}
                </strong>
              </span>
              <span>
                This withdrawal:{' '}
                <strong className="text-white font-semibold">
                  {isFreePayout ? 'Free' : `${currencySymbol} ${payoutFee.toFixed(2)} fee`}
                </strong>
              </span>
            </div>
          </div>

          {/* Transparent 7-Day Fee Rule Notice */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-[11.5px] leading-relaxed flex items-start gap-2.5 ${
              isFreePayout
                ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-900'
                : 'bg-[#EFF6FF] border-blue-200/80 text-slate-700'
            }`}
          >
            <Info
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isFreePayout ? 'text-emerald-600' : 'text-[#2563EB]'
              }`}
            />
            <div>
              {isUnlimitedFree ? (
                <p>
                  <strong>Ultra plan perk:</strong> All Mobile Money withdrawals are free (min{' '}
                  {currencySymbol} {minThreshold.toFixed(0)}).
                </p>
              ) : isFreePayout ? (
                <p>
                  <strong>Free withdrawal ready:</strong> Your 1st withdrawal every 7 days is free.
                  Extra withdrawals within 7 days carry Paystack&apos;s {currencySymbol}{' '}
                  {standardFee.toFixed(2)} MoMo fee.
                </p>
              ) : (
                <p>
                  <strong>
                    {currencySymbol} {payoutFee.toFixed(2)} MoMo fee applies:
                  </strong>{' '}
                  You already used your free withdrawal for this 7-day window.
                  {nextFreeLabel ? ` Your next free withdrawal unlocks on ${nextFreeLabel}.` : ''}
                </p>
              )}
            </div>
          </div>

          {/* Amount Input + Quick Percentage Row */}
          <div className="space-y-2">
            <label htmlFor="payout-amount" className="block text-xs font-semibold text-slate-800">
              Amount to withdraw
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400 select-none">
                {currencySymbol}
              </span>
              <input
                id="payout-amount"
                type="number"
                step="0.01"
                min={minThreshold}
                max={availableBalance}
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className={`w-full h-11 pl-11 pr-4 rounded-xl border bg-[#F8FAFC] text-base font-bold text-slate-950 tabular-nums placeholder:text-slate-300 focus:bg-white focus:outline-none transition-colors ${
                  isOverBalance
                    ? 'border-red-400 ring-2 ring-red-100'
                    : isBelowMin
                      ? 'border-amber-400 ring-2 ring-amber-100'
                      : 'border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15'
                }`}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handlePercentageAmount(pct)}
                  disabled={availableBalance <= 0}
                  className="py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB]/40 hover:text-[#2563EB] disabled:opacity-40 text-[11px] font-semibold text-slate-600 transition-colors cursor-pointer"
                >
                  {pct === 100 ? 'Max' : `${pct}%`}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Column Mobile Money Provider Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-800">
              Mobile Money network
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PROVIDERS.map((prov) => {
                const selected = provider === prov.id;
                return (
                  <button
                    key={prov.id}
                    type="button"
                    onClick={() => setProvider(prov.id)}
                    className={`relative flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <ProviderLogo provider={prov.id} className="w-7 h-7 shrink-0" />
                      {selected && (
                        <span className="h-4 w-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 w-full">
                      <p className="text-[11.5px] font-semibold text-slate-900 truncate leading-tight">
                        {prov.name}
                      </p>
                      <p className="text-[9.5px] text-slate-400 truncate mt-0.5">{prov.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MoMo Number & Holder Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="payout-account" className="block text-xs font-medium text-slate-700">
                MoMo phone number
              </label>
              <input
                id="payout-account"
                type="tel"
                placeholder="e.g. 0244123456"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="payout-holder" className="block text-xs font-medium text-slate-700">
                Registered MoMo name
              </label>
              <input
                id="payout-holder"
                type="text"
                placeholder="e.g. Kwame Mensah"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Live Receipt Breakdown */}
          {numericAmount > 0 && (
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>You receive</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {currencySymbol} {numericAmount.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Paystack MoMo fee</span>
                <span
                  className={`font-semibold tabular-nums ${
                    isFreePayout ? 'text-emerald-700' : 'text-slate-900'
                  }`}
                >
                  {isFreePayout ? 'Free (GH₵ 0.00)' : `${currencySymbol} ${payoutFee.toFixed(2)}`}
                </span>
              </div>
              <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between font-semibold text-slate-950">
                <span>Total deducted from wallet</span>
                <span className="tabular-nums text-[#2563EB]">
                  {currencySymbol} {totalRequired.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Remaining balance</span>
                <span className="tabular-nums">
                  {currencySymbol} {remainingBalance.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {/* Validation Alerts */}
          {isOverBalance && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                Insufficient balance. You need {currencySymbol} {totalRequired.toFixed(2)} but have{' '}
                {currencySymbol} {availableBalance.toFixed(2)}.
              </span>
            </div>
          )}

          {isBelowMin && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Minimum withdrawal on your {limits?.tierName || 'Free'} plan is {currencySymbol}{' '}
                {minThreshold.toFixed(2)}.
              </span>
            </div>
          )}
        </form>

        {/* Pinned Footer */}
        <div className="px-5 py-4 border-t border-slate-100 bg-[#F8FAFC] shrink-0 space-y-2.5">
          <button
            type="submit"
            form="payout-request-form"
            disabled={!canSubmit}
            className="w-full h-11 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {loading ? (
              <>
                <LoadingMarker />
                <span>Processing payout...</span>
              </>
            ) : availableBalance < minThreshold ? (
              <span>
                Minimum balance: {currencySymbol} {minThreshold.toFixed(2)}
              </span>
            ) : (
              <>
                <span>
                  Withdraw{' '}
                  {numericAmount > 0 ? `${currencySymbol} ${numericAmount.toFixed(2)}` : ''} to{' '}
                  {activeProvider.name}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[10.5px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Processed securely via Paystack Transfers</span>
          </p>
        </div>
      </div>
    </div>
  );
};
