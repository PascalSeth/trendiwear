'use client';

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Activity,
  AlertCircle,
  BadgeCheck,
  Calendar,
  CalendarCheck,
  Check,
  Clock,
  Coins,
  Hourglass,
  Mail,
  MapPin,
  RefreshCw,
  Ruler,
  Search,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format, differenceInMinutes, isAfter } from 'date-fns';
import { toast } from 'sonner';

interface Customer {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

interface Booking {
  id: string;
  status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  paymentMethod: 'PLATFORM' | 'IN_PERSON';
  paymentStatus: 'UNPAID' | 'PAID' | 'PENDING_IN_PERSON' | 'REFUNDED' | 'PARTIALLY_PAID';
  bookingDate: string;
  totalPrice: number;
  location?: string;
  notes?: string;
  requestExpiresAt?: string;
  isQuoteBased?: boolean;
  quoteStatus?: string;
  depositAmount?: number;
  balanceAmount?: number;
  inspirationImages?: string[];
  snapshotMeasurements?: Record<string, string | number | boolean | null | undefined>;
  service: {
    name: string;
    imageUrl?: string;
  };
  customer: Customer;
}

type BookingTab = 'ALL' | 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED';

const formatCurrency = (amount?: number) => {
  const safe = Number.isFinite(amount) ? (amount as number) : 0;
  return `GH₵ ${safe.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const SkeletonLoader = () => (
  <div className="space-y-5">
    <div className="h-28 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className={`h-28 rounded-3xl animate-pulse ${
            i === 0 ? 'bg-slate-200/70' : 'bg-white border border-slate-200/80'
          }`}
        />
      ))}
    </div>
    <div className="space-y-3.5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-44 rounded-3xl bg-white border border-slate-200/80 animate-pulse"
        />
      ))}
    </div>
  </div>
);

export function BookingsManager() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BookingTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchBookings = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      const res = await fetch('/api/bookings');
      const data = await res.json();
      if (data.bookings) {
        setBookings(data.bookings);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard bookings:', err);
      toast.error('Could not load appointment requests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchBookings(false);
    const interval = setInterval(() => fetchBookings(false), 60000); // Refresh every minute for timers
    return () => clearInterval(interval);
  }, []);

  const handleUpdateStatus = async (
    id: string,
    status: Booking['status'],
    extra?: Record<string, unknown>
  ) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, ...extra }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Update failed');
      }

      toast.success('Booking status updated successfully');
      await fetchBookings(false);
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to update booking status';
      toast.error(errorMessage);
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusColor = (status: Booking['status']) => {
    switch (status) {
      case 'PENDING':
        return 'bg-amber-50 text-amber-700 border-amber-200/80';
      case 'CONFIRMED':
        return 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200/80';
      case 'IN_PROGRESS':
        return 'bg-sky-50 text-sky-700 border-sky-200/80';
      case 'COMPLETED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'CANCELLED':
        return 'bg-rose-50 text-rose-700 border-rose-200/80';
      case 'NO_SHOW':
        return 'bg-slate-100 text-slate-600 border-slate-200/80';
    }
  };

  const stats = useMemo(
    () => ({
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'PENDING').length,
      upcoming: bookings.filter((b) => b.status === 'CONFIRMED').length,
      active: bookings.filter((b) => b.status === 'IN_PROGRESS').length,
      completed: bookings.filter((b) => b.status === 'COMPLETED').length,
    }),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (activeTab !== 'ALL' && b.status !== activeTab) return false;
      if (!q) return true;
      const fullName = `${b.customer.firstName} ${b.customer.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        b.service.name.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        (b.location && b.location.toLowerCase().includes(q))
      );
    });
  }, [bookings, activeTab, searchQuery]);

  const getExpiryLabel = (expiresAt?: string) => {
    if (!expiresAt) return null;
    const expiryDate = new Date(expiresAt);
    if (!isAfter(expiryDate, new Date())) {
      return <span className="text-rose-600 font-bold tracking-wider uppercase">Expired</span>;
    }

    const minutesLeft = differenceInMinutes(expiryDate, new Date());
    if (minutesLeft < 60) return `${minutesLeft}m left to confirm`;
    return `${Math.floor(minutesLeft / 60)}h ${minutesLeft % 60}m left`;
  };

  if (loading) {
    return (
      <>
        <LoadingMarker />
        <SkeletonLoader />
      </>
    );
  }

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Studio Appointments Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Appointments &amp; Fittings
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Booking Management
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Review client fitting requests, confirm upcoming sessions, and track active appointments.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => fetchBookings(true)}
              disabled={refreshing}
              aria-label="Refresh bookings"
              title="Refresh bookings"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'CONFIRMED' ? 'ALL' : 'CONFIRMED')}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
            >
              <CalendarCheck className="h-4 w-4" />
              <span className="tabular-nums">{stats.upcoming} Upcoming</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Deep Sapphire Blue-Glow Hero Card */}
        <button
          type="button"
          onClick={() => setActiveTab('ALL')}
          className={`text-left relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] transition-transform hover:-translate-y-0.5 cursor-pointer ${
            activeTab === 'ALL' ? 'ring-2 ring-blue-400/50 ring-offset-2' : ''
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Total Bookings
            </span>
            <Calendar className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {stats.total}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1 tabular-nums">
            {stats.upcoming} confirmed · {stats.completed} done
          </p>
        </button>

        {/* Pending Requests */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'PENDING' ? 'ALL' : 'PENDING')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            activeTab === 'PENDING'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pending Requests
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Hourglass className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.pending}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting confirmation</p>
        </button>

        {/* Upcoming Sessions */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'CONFIRMED' ? 'ALL' : 'CONFIRMED')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            activeTab === 'CONFIRMED'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Upcoming
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CalendarCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.upcoming}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Scheduled appointments</p>
        </button>

        {/* Ongoing Sessions */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            activeTab === 'IN_PROGRESS'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              In Progress
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.active}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {stats.completed} completed sessions
          </p>
        </button>
      </section>

      {/* Filter Pills & Search Toolbar */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client, service, or ref..."
              className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F8FAFC] border border-slate-200/90 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'ALL', label: 'All', count: stats.total },
                { id: 'PENDING', label: 'Requests', count: stats.pending },
                { id: 'CONFIRMED', label: 'Upcoming', count: stats.upcoming },
                { id: 'IN_PROGRESS', label: 'Ongoing', count: stats.active },
                { id: 'COMPLETED', label: 'Completed', count: stats.completed },
              ] as Array<{ id: BookingTab; label: string; count: number }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                      : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bookings List */}
      {filteredBookings.length > 0 ? (
        <div className="grid grid-cols-1 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredBookings.map((booking) => {
              const timelineSteps = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED'];
              const currentStepIdx = timelineSteps.indexOf(booking.status);

              const isExpired =
                booking.status === 'PENDING' &&
                booking.requestExpiresAt &&
                !isAfter(new Date(booking.requestExpiresAt), new Date());
              const isPaid = booking.paymentStatus === 'PAID';

              return (
                <motion.div
                  layout
                  key={booking.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    'rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] hover:border-blue-200/80 transition-all p-5',
                    isExpired && 'opacity-65 bg-[#F8FAFC]'
                  )}
                >
                  <div className="flex flex-col lg:flex-row gap-5 items-start">
                    {/* Left: Customer Info */}
                    <div className="w-full lg:w-60 shrink-0 p-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-2xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-center text-[#2563EB] shrink-0">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 leading-tight truncate">
                            {booking.customer.firstName} {booking.customer.lastName}
                          </p>
                          <span
                            className={cn(
                              'inline-flex items-center mt-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full border',
                              getStatusColor(booking.status)
                            )}
                          >
                            {booking.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70 text-xs">
                        <div className="flex items-center gap-2 text-[11px] text-slate-600 truncate">
                          <Mail className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                          <span className="truncate">{booking.customer.email}</span>
                        </div>
                        {booking.customer.phone && (
                          <div className="flex items-center gap-2 text-[11px] text-slate-600 font-mono">
                            <Smartphone className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                            <span>{booking.customer.phone}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Center: Service & Details */}
                    <div className="flex-1 min-w-0 w-full space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex gap-3 items-center min-w-0">
                          <div className="relative h-12 w-12 rounded-2xl overflow-hidden shrink-0 border border-slate-200/80 bg-[#F8FAFC]">
                            <Image
                              src={
                                booking.service.imageUrl ||
                                'https://img.freepik.com/free-photo/tailor-measuring-man_23-2148412497.jpg'
                              }
                              alt={booking.service.name}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-serif text-base sm:text-lg text-slate-900 truncate leading-snug">
                              {booking.service.name}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="font-mono text-[11px] text-slate-400">
                                Ref: #{booking.id.slice(-6).toUpperCase()}
                              </span>
                              {isPaid && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-semibold">
                                  <BadgeCheck className="h-3 w-3" /> Paid
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {booking.status === 'PENDING' && booking.requestExpiresAt && (
                          <div className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 flex items-center gap-1.5 text-xs self-start sm:self-auto">
                            <Hourglass
                              className={cn(
                                'text-amber-600 shrink-0 h-3.5 w-3.5',
                                !isExpired && 'animate-pulse'
                              )}
                            />
                            <span
                              className={cn(
                                'text-[11px] font-semibold tabular-nums',
                                isExpired ? 'text-rose-600' : 'text-amber-800'
                              )}
                            >
                              {getExpiryLabel(booking.requestExpiresAt)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Fulfillment Map */}
                      <div className="relative px-4 py-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] overflow-hidden">
                        <div className="absolute top-[27px] left-8 right-8 h-0.5 bg-slate-200" />
                        {currentStepIdx >= 0 && (
                          <div
                            className="absolute top-[27px] left-8 h-0.5 bg-[#2563EB] transition-all duration-700"
                            style={{
                              width: `calc(${
                                (currentStepIdx / (timelineSteps.length - 1)) * 100
                              }% - 16px)`,
                              maxWidth: 'calc(100% - 64px)',
                            }}
                          />
                        )}
                        <div className="flex justify-between items-center relative z-10">
                          {timelineSteps.map((step, idx) => {
                            const isDone = idx <= currentStepIdx;
                            const isCurrent = idx === currentStepIdx;
                            const label = step.replace('_', ' ');
                            return (
                              <div key={step} className="flex flex-col items-center gap-1.5">
                                <div
                                  className={cn(
                                    'h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all',
                                    isDone
                                      ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.6)]'
                                      : 'bg-white border-slate-200 text-slate-300',
                                    isCurrent && 'ring-4 ring-[#2563EB]/15'
                                  )}
                                >
                                  {isDone ? (
                                    <Check className="h-3 w-3" strokeWidth={3} />
                                  ) : (
                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                  )}
                                </div>
                                <span
                                  className={cn(
                                    'font-mono text-[9px] font-semibold uppercase tracking-wider text-center',
                                    isDone ? 'text-slate-900' : 'text-slate-400'
                                  )}
                                >
                                  {label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Appointment Info Pills */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                            <Calendar className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="font-mono text-[9px] text-slate-400 uppercase font-semibold">
                              Date
                            </p>
                            <p className="font-semibold text-slate-900 tabular-nums">
                              {format(new Date(booking.bookingDate), 'MMM dd, yyyy')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                            <Clock className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="font-mono text-[9px] text-slate-400 uppercase font-semibold">
                              Time
                            </p>
                            <p className="font-semibold text-slate-900 tabular-nums">
                              {format(new Date(booking.bookingDate), 'hh:mm a')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                            <MapPin className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-mono text-[9px] text-slate-400 uppercase font-semibold">
                              Location
                            </p>
                            <p className="font-semibold text-slate-900 truncate">
                              {booking.location || 'In-Studio'}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Notes & Measurements */}
                      {(booking.notes || booking.snapshotMeasurements) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {booking.notes && (
                            <div className="p-3.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC]">
                              <p className="font-mono text-[9px] font-semibold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                <AlertCircle className="h-3 w-3 text-[#2563EB]" /> Special Request
                              </p>
                              <p className="text-slate-600 text-[11px] leading-relaxed italic">
                                {booking.notes}
                              </p>
                            </div>
                          )}
                          {booking.snapshotMeasurements && (
                            <div className="p-3.5 rounded-2xl border border-blue-200/70 bg-[#EFF6FF]/60 space-y-2">
                              <p className="font-mono text-[9px] font-semibold text-[#1D4ED8] uppercase tracking-wider flex items-center gap-1.5">
                                <Ruler className="h-3 w-3" /> Measurements (
                                {String(booking.snapshotMeasurements?.unit || 'in')})
                              </p>
                              <div className="grid grid-cols-4 gap-1.5 text-center">
                                {[
                                  { label: 'Chest', key: 'bust' },
                                  { label: 'Waist', key: 'waist' },
                                  { label: 'Hips', key: 'hips' },
                                  { label: 'Height', key: 'height' },
                                ].map(
                                  (m) =>
                                    booking.snapshotMeasurements?.[m.key] && (
                                      <div
                                        key={m.key}
                                        className="bg-white rounded-xl p-1.5 border border-blue-100"
                                      >
                                        <p className="font-mono text-[8px] text-slate-400 uppercase">
                                          {m.label}
                                        </p>
                                        <p className="text-[11px] font-bold text-slate-900 tabular-nums">
                                          {String(booking.snapshotMeasurements?.[m.key])}
                                        </p>
                                      </div>
                                    )
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right: Actions & Pricing */}
                    <div className="w-full lg:w-52 shrink-0 flex flex-col justify-between pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-100 lg:pl-5 space-y-4">
                      <div>
                        <p className="font-mono text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                          Service Fee
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <p className="text-lg font-bold text-slate-900 tabular-nums">
                            {formatCurrency(booking.totalPrice)}
                          </p>
                          {booking.paymentMethod === 'IN_PERSON' && (
                            <Coins className="h-3.5 w-3.5 text-[#2563EB]" />
                          )}
                        </div>
                        <span
                          className={cn(
                            'inline-flex items-center mt-1.5 text-[10px] font-semibold rounded-full px-2.5 py-0.5 border',
                            booking.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : 'bg-amber-50 text-amber-700 border-amber-200/80'
                          )}
                        >
                          {booking.paymentStatus === 'PAID' ? 'Paid' : 'Pending Payment'}
                        </span>
                      </div>

                      {/* Status Actions */}
                      <div className="space-y-2">
                        {booking.status === 'PENDING' && !isExpired && !booking.isQuoteBased && (
                          <>
                            <button
                              type="button"
                              disabled={updatingId === booking.id}
                              onClick={() => handleUpdateStatus(booking.id, 'CONFIRMED')}
                              className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-all cursor-pointer disabled:opacity-60"
                            >
                              {updatingId === booking.id ? (
                                <LoadingMarker />
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                  <span>Accept</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === booking.id}
                              onClick={() => handleUpdateStatus(booking.id, 'CANCELLED')}
                              className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-4 rounded-full border border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Decline</span>
                            </button>
                          </>
                        )}

                        {booking.status === 'CONFIRMED' && (
                          <>
                            <button
                              type="button"
                              disabled={updatingId === booking.id}
                              onClick={() => handleUpdateStatus(booking.id, 'IN_PROGRESS')}
                              className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-all cursor-pointer disabled:opacity-60"
                            >
                              {updatingId === booking.id ? (
                                <LoadingMarker />
                              ) : (
                                <>
                                  <Activity className="h-3.5 w-3.5" />
                                  <span>Start Session</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === booking.id}
                              onClick={() => handleUpdateStatus(booking.id, 'NO_SHOW')}
                              className="w-full inline-flex items-center justify-center h-8 px-4 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
                            >
                              Mark No Show
                            </button>
                          </>
                        )}

                        {booking.status === 'IN_PROGRESS' && (
                          <div className="p-3 rounded-2xl bg-[#EFF6FF] border border-blue-200/70">
                            <p className="text-[11px] font-medium text-[#1D4ED8] leading-relaxed">
                              Awaiting the customer&apos;s completion confirmation.
                            </p>
                          </div>
                        )}

                        {isExpired && (
                          <div className="bg-rose-50 p-2.5 rounded-2xl border border-rose-200/80 text-center">
                            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-600">
                              Request Expired
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-16 rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-3"
        >
          <div className="h-12 w-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-center text-[#2563EB]">
            <Calendar className="h-5 w-5" />
          </div>
          <div className="text-center space-y-1">
            <h3 className="font-serif text-lg text-slate-900">No Appointments Found</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              No appointments match your current filter or search query.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
