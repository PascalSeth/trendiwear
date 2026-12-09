'use client';

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wallet,
  Lock,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  History,
  X,
} from 'lucide-react';
import { PayoutRequestModal } from './PayoutRequestModal';
import { ProviderLogo } from './ProviderLogos';

interface PayoutRecord {
  id: string;
  amount: number;
  provider: string;
  accountNumber: string;
  status: 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'REJECTED';
  createdAt: string;
}

interface MerchantWalletOverviewProps {
  initialWithdrawableBalance: number;
  escrowHeldBalance: number;
  currencySymbol?: string;
  momoNumber?: string;
  momoProvider?: string;
}

type FilterStatus = 'ALL' | 'PAID' | 'PROCESSING';

export const MerchantWalletOverview: React.FC<MerchantWalletOverviewProps> = ({
  initialWithdrawableBalance,
  escrowHeldBalance,
  currencySymbol = 'GH₵',
  momoNumber = '',
  momoProvider = 'MTN',
}) => {
  const [balance, setBalance] = useState<number>(initialWithdrawableBalance);
  const [lifetimeEarnings, setLifetimeEarnings] = useState<number>(
    initialWithdrawableBalance + escrowHeldBalance
  );
  const [paidOutTotal, setPaidOutTotal] = useState<number>(0);
  const [pendingEscrow, setPendingEscrow] = useState<number>(escrowHeldBalance);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [history, setHistory] = useState<PayoutRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('ALL');
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);

  const fetchPayoutData = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/payouts/request', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
      });
      if (res.ok) {
        const data = await res.json();
        setBalance(data.accountBalance ?? initialWithdrawableBalance);
        setHistory(data.payoutHistory || []);
        if (data.totalLifetimeEarnings !== undefined) {
          setLifetimeEarnings(data.totalLifetimeEarnings);
        }
        if (data.totalPaidOut !== undefined) setPaidOutTotal(data.totalPaidOut);
        if (data.totalEscrowHeld !== undefined) setPendingEscrow(data.totalEscrowHeld);
      }
    } catch (err) {
      console.error('Failed fetching payout data:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, [initialWithdrawableBalance]);

  const handlePayoutSuccess = (newBal?: number) => {
    if (typeof newBal === 'number') {
      setBalance(newBal);
    }
    fetchPayoutData();
  };

  useEffect(() => {
    fetchPayoutData();
  }, [fetchPayoutData]);

  const formatMoney = (val: number) =>
    `${currencySymbol} ${val.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const filteredHistory = useMemo(() => {
    if (statusFilter === 'ALL') return history;
    if (statusFilter === 'PAID') return history.filter((tx) => tx.status === 'PAID');
    return history.filter((tx) => tx.status === 'PENDING' || tx.status === 'PROCESSING');
  }, [history, statusFilter]);

  return (
    <>
      <section
        aria-label="Studio wallet and payouts"
        className="relative h-full overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081126] via-[#122B6E] to-[#2563EB] p-5 sm:p-6 text-white shadow-[0_22px_50px_-20px_rgba(37,99,235,0.55)] flex flex-col justify-between gap-5"
      >
        {/* Atmospheric Blue Glow & Micro-Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-sky-400/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-12 -bottom-12 h-44 w-44 rounded-full bg-blue-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.9) 0.75px, transparent 0.75px)',
            backgroundSize: '18px 18px',
          }}
        />

        {/* Top Row */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-white/12 border border-white/20 flex items-center justify-center text-sky-200 backdrop-blur-md">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-sky-200 font-semibold">
                Studio Treasury
              </span>
              <span className="block text-[11px] text-sky-100/75">
                {momoNumber ? `${momoProvider} · ${momoNumber}` : 'Mobile Money settlement'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchPayoutData}
            disabled={loadingHistory}
            title="Refresh wallet"
            className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-sky-100 transition-colors cursor-pointer"
          >
            {loadingHistory ? <LoadingMarker /> : <RefreshCw className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Hero Withdrawable Balance + Action */}
        <div className="relative z-10 space-y-3">
          <div>
            <p className="text-[11px] text-sky-200/90 font-medium">Available to withdraw</p>
            <p className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-none">
              {formatMoney(balance)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="h-10 px-5 rounded-full bg-white hover:bg-sky-50 text-[#1D4ED8] font-semibold text-xs shadow-[0_10px_25px_-6px_rgba(255,255,255,0.45)] transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Withdraw to MoMo</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="h-10 px-3.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-white text-xs font-medium backdrop-blur-md transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-sky-200" />
              <span>History ({history.length})</span>
            </button>
          </div>
        </div>

        {/* Bottom Glass Metrics: Escrow + Lifetime */}
        <div className="relative z-10 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/[0.09] border border-white/15 backdrop-blur-md p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-sky-200">
              <span>In Escrow</span>
              <Lock className="h-3 w-3 text-sky-200" />
            </div>
            <p className="text-base sm:text-lg font-bold tabular-nums leading-tight">
              {formatMoney(pendingEscrow)}
            </p>
            <p className="text-[10px] text-sky-100/70">Releases on delivery</p>
          </div>

          <div className="rounded-2xl bg-white/[0.09] border border-white/15 backdrop-blur-md p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-sky-200">
              <span>Lifetime</span>
              <TrendingUp className="h-3 w-3 text-emerald-300" />
            </div>
            <p className="text-base sm:text-lg font-bold tabular-nums leading-tight">
              {formatMoney(lifetimeEarnings)}
            </p>
            <p className="text-[10px] text-sky-100/70 truncate">
              Paid: {formatMoney(paidOutTotal)}
            </p>
          </div>
        </div>
      </section>

      {/* Payout History Sheet / Modal */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowHistoryModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Payout history"
        >
          <div
            className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg text-slate-950">Payout history</h3>
                <p className="text-xs text-slate-500">Mobile Money withdrawal records</p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-3 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 rounded-full bg-slate-200/70 text-[11px] font-semibold text-slate-600">
                {(['ALL', 'PAID', 'PROCESSING'] as FilterStatus[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                      statusFilter === tab
                        ? 'bg-white text-[#2563EB] shadow-2xs'
                        : 'hover:text-slate-900'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab === 'PAID' ? 'Paid' : 'Pending'}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                {filteredHistory.length} record{filteredHistory.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {filteredHistory.length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC]">
                  {history.length === 0
                    ? 'No withdrawals yet. Your cashout records will appear here.'
                    : 'No payouts match this filter.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredHistory.map((tx) => {
                    const isPaid = tx.status === 'PAID';
                    const isFailed = tx.status === 'FAILED' || tx.status === 'REJECTED';
                    return (
                      <div
                        key={tx.id}
                        className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ProviderLogo provider={tx.provider} className="w-8 h-8 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {tx.provider} &middot; {tx.accountNumber}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {new Date(tx.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-xs font-bold text-slate-950 tabular-nums">
                            {formatMoney(tx.amount)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              isPaid
                                ? 'bg-emerald-50 text-emerald-700'
                                : isFailed
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isPaid ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> Paid
                              </>
                            ) : isFailed ? (
                              <>
                                <AlertCircle className="h-3 w-3" /> Review
                              </>
                            ) : (
                              <>
                                <Clock className="h-3 w-3" /> Pending
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <PayoutRequestModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        availableBalance={balance}
        currencySymbol={currencySymbol}
        defaultMomoNumber={momoNumber}
        defaultMomoProvider={momoProvider}
        onSuccess={handlePayoutSuccess}
      />
    </>
  );
};
