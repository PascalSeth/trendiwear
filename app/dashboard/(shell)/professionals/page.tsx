'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Briefcase,
  Calendar,
  Eye,
  MapPin,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldX,
  Star,
  Users,
  X,
} from 'lucide-react';

interface Professional {
  id: string;
  userId: string;
  businessName: string;
  specialization: {
    name: string;
  } | null;
  experience: number;
  location: string;
  isVerified: boolean;
  rating: number | null;
  totalReviews: number;
  completedOrders: number;
  accountBalance: number;
  creditScore: number;
  createdAt: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    image?: string | null;
    _count: {
      professionalServices: number;
      products: number;
    };
  };
}

type FilterKey = 'all' | 'verified' | 'unverified' | 'sellers' | 'service-providers';

const formatCurrency = (amount: number) =>
  `GH₵ ${Number(amount || 0).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const SkeletonLoader = () => (
  <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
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
    <div className="rounded-3xl bg-white border border-slate-200/80 p-5 space-y-4">
      <div className="h-10 rounded-full bg-slate-100 animate-pulse" />
      <div className="space-y-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 rounded-2xl bg-slate-50 animate-pulse" />
        ))}
      </div>
    </div>
  </div>
);

const ProfessionalsPage = () => {
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [selectedProfessional, setSelectedProfessional] = useState<Professional | null>(null);

  const fetchProfessionals = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');

      const response = await fetch('/api/professional-profiles?limit=1000');
      if (response.ok) {
        const data = await response.json();
        setProfessionals(Array.isArray(data) ? data : []);
      } else {
        setError('Failed to load professionals');
        toast.error('Failed to load professionals');
      }
    } catch {
      setError('Failed to load professionals');
      toast.error('Failed to load professionals');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProfessionals(false);
  }, [fetchProfessionals]);

  const handleToggleVerification = async (professional: Professional) => {
    setVerifyingId(professional.id);

    try {
      const response = await fetch(`/api/professional-profiles/${professional.id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isVerified: !professional.isVerified }),
      });

      if (response.ok) {
        const data = await response.json();
        setProfessionals((prev) =>
          prev.map((p) => (p.id === professional.id ? { ...p, isVerified: data.isVerified } : p))
        );
        if (selectedProfessional?.id === professional.id) {
          setSelectedProfessional((prev) =>
            prev ? { ...prev, isVerified: data.isVerified } : prev
          );
        }
        toast.success(
          data.isVerified
            ? `${professional.businessName} has been verified!`
            : `Verification removed from ${professional.businessName}`
        );
      } else {
        const errData = await response.json().catch(() => ({}));
        toast.error(errData.error || 'Failed to update verification');
      }
    } catch {
      toast.error('Failed to update verification status');
    } finally {
      setVerifyingId(null);
    }
  };

  const stats = useMemo(() => {
    const total = professionals.length;
    const verified = professionals.filter((p) => p.isVerified).length;
    const unverified = total - verified;
    const totalServices = professionals.reduce(
      (sum, p) => sum + (p.user?._count?.professionalServices || 0),
      0
    );
    const totalProducts = professionals.reduce(
      (sum, p) => sum + (p.user?._count?.products || 0),
      0
    );
    const sellers = professionals.filter((p) => (p.user?._count?.products || 0) > 0).length;
    const serviceProviders = professionals.filter(
      (p) => (p.user?._count?.professionalServices || 0) > 0
    ).length;
    return { total, verified, unverified, totalServices, totalProducts, sellers, serviceProviders };
  }, [professionals]);

  const filteredProfessionals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return professionals.filter((prof) => {
      if (filter === 'verified' && !prof.isVerified) return false;
      if (filter === 'unverified' && prof.isVerified) return false;
      if (filter === 'sellers' && prof.user._count.products === 0) return false;
      if (filter === 'service-providers' && prof.user._count.professionalServices === 0) {
        return false;
      }

      if (!q) return true;
      const fullName = `${prof.user.firstName} ${prof.user.lastName}`.toLowerCase();
      return (
        prof.businessName.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        prof.user.email.toLowerCase().includes(q) ||
        (prof.location?.toLowerCase().includes(q) ?? false) ||
        (prof.specialization?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [professionals, filter, searchQuery]);

  if (loading) {
    return (
      <div className="w-full min-h-full bg-[#F8FAFC]">
        <LoadingMarker />
        <SkeletonLoader />
      </div>
    );
  }

  const filterPills: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'verified', label: 'Verified', count: stats.verified },
    { key: 'unverified', label: 'Pending', count: stats.unverified },
    { key: 'sellers', label: 'Sellers', count: stats.sellers },
    { key: 'service-providers', label: 'Service Providers', count: stats.serviceProviders },
  ];

  return (
    <div className="w-full min-h-full bg-[#F8FAFC]">
      <div className="w-full max-w-7xl mx-auto space-y-5 p-4 sm:p-6 pb-8">
        {/* Header Card */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
          />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Vendor &amp; Stylist Network
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
                Professionals &amp; Vendors
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Manage stylist profiles, vendor verifications, credit ratings, and merchant storefronts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchProfessionals(true)}
              disabled={refreshing}
              aria-label="Refresh professionals"
              className="inline-flex items-center gap-2 self-start sm:self-center h-10 px-4 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Bento KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`text-left relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] transition-transform hover:-translate-y-0.5 cursor-pointer ${
              filter === 'all' ? 'ring-2 ring-blue-400/50 ring-offset-2' : ''
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
            />
            <div className="relative z-10 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
                Total Professionals
              </span>
              <Users className="h-4 w-4 text-sky-200" />
            </div>
            <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
              {stats.total}
            </p>
            <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
              {stats.verified} verified · {stats.unverified} pending
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'verified' ? 'all' : 'verified')}
            className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
              filter === 'verified'
                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Verified Merchants
              </span>
              <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <ShieldCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {stats.verified}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Trusted badge active</p>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'service-providers' ? 'all' : 'service-providers')}
            className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
              filter === 'service-providers'
                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Total Services
              </span>
              <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <Calendar className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {stats.totalServices}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Bookable studio offerings</p>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'sellers' ? 'all' : 'sellers')}
            className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
              filter === 'sellers'
                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Total Products
              </span>
              <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {stats.totalProducts}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Catalogue listings</p>
          </button>
        </section>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* Main Directory Container */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative w-full lg:max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search business, owner, location, or specialty..."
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

              <span className="text-xs text-slate-500 tabular-nums">
                Showing <strong className="text-slate-900">{filteredProfessionals.length}</strong> of{' '}
                <strong className="text-slate-900">{professionals.length}</strong> registered
                professionals
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filterPills.map((opt) => {
                const active = filter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFilter(opt.key)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                        : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`rounded-full px-1.5 font-mono text-[10px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProfessionals.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-3">
                <Briefcase className="h-5 w-5" />
              </div>
              <p className="font-serif text-lg text-slate-900">No professionals found</p>
              <p className="text-xs text-slate-500 mt-1">
                No professionals match the current search or filter criteria.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full divide-y divide-slate-100">
                  <thead className="bg-[#F8FAFC]">
                    <tr>
                      <th className="px-4 py-3 text-left font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Professional
                      </th>
                      <th className="px-4 py-3 text-left font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Specialty
                      </th>
                      <th className="px-4 py-3 text-left font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Rating &amp; Credit
                      </th>
                      <th className="px-4 py-3 text-left font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Catalogue
                      </th>
                      <th className="px-4 py-3 text-left font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-4 py-3 text-right font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-100">
                    {filteredProfessionals.map((professional) => (
                      <tr
                        key={professional.id}
                        className="hover:bg-[#F8FAFC]/80 transition-colors"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="relative h-10 w-10 rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
                              <Image
                                src={professional.user?.image || '/beccaProfile.jpg'}
                                alt={professional.businessName}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-[13px] font-semibold text-slate-900 truncate max-w-[200px]">
                                {professional.businessName}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {professional.user.firstName} {professional.user.lastName}
                              </div>
                              {professional.location && (
                                <div className="text-[10px] text-slate-400 flex items-center gap-0.5 mt-0.5">
                                  <MapPin className="h-2.5 w-2.5 text-[#2563EB]" />
                                  <span className="truncate max-w-[180px]">
                                    {professional.location}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-900">
                            {professional.specialization?.name || 'General'}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {professional.experience} yrs experience
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
                            <span className="text-xs font-semibold text-slate-900 tabular-nums">
                              {professional.rating?.toFixed(1) || 'N/A'}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              ({professional.totalReviews})
                            </span>
                          </div>
                          <div className="font-mono text-[10px] text-slate-500 mt-0.5 tabular-nums">
                            Credit: {professional.creditScore}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-medium text-slate-800 tabular-nums">
                              {professional.user._count.professionalServices} services
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {professional.user._count.products} products
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                              professional.isVerified
                                ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                                : 'bg-amber-50 border-amber-200/80 text-amber-700'
                            }`}
                          >
                            {professional.isVerified && <ShieldCheck className="h-3 w-3" />}
                            {professional.isVerified ? 'Verified' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleVerification(professional)}
                              disabled={verifyingId === professional.id}
                              className={`inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                                professional.isVerified
                                  ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700'
                                  : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                              }`}
                              title={
                                professional.isVerified
                                  ? 'Remove verification'
                                  : 'Verify professional'
                              }
                            >
                              {verifyingId === professional.id ? (
                                <LoadingMarker />
                              ) : professional.isVerified ? (
                                <>
                                  <ShieldX className="h-3.5 w-3.5" />
                                  <span>Unverify</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  <span>Verify</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedProfessional(professional)}
                              aria-label={`Inspect ${professional.businessName}`}
                              className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200/80 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-500 hover:text-[#2563EB] transition-colors cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredProfessionals.map((professional) => (
                  <div key={professional.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-10 w-10 rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
                          <Image
                            src={professional.user?.image || '/beccaProfile.jpg'}
                            alt={professional.businessName}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {professional.businessName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {professional.user.firstName} {professional.user.lastName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border shrink-0 ${
                          professional.isVerified
                            ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                            : 'bg-amber-50 border-amber-200/80 text-amber-700'
                        }`}
                      >
                        {professional.isVerified ? 'Verified' : 'Pending'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-2.5 text-center">
                      <div>
                        <p className="font-mono text-[9px] uppercase text-slate-400">Rating</p>
                        <p className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">
                          {professional.rating?.toFixed(1) || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[9px] uppercase text-slate-400">Products</p>
                        <p className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">
                          {professional.user._count.products}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[9px] uppercase text-slate-400">Services</p>
                        <p className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">
                          {professional.user._count.professionalServices}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleVerification(professional)}
                        disabled={verifyingId === professional.id}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                          professional.isVerified
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {professional.isVerified ? (
                          <>
                            <ShieldX className="h-3.5 w-3.5" /> Remove Verification
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" /> Verify Merchant
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedProfessional(professional)}
                        className="inline-flex items-center justify-center h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Professional Inspector Sapphire Modal */}
        <Dialog
          open={Boolean(selectedProfessional)}
          onOpenChange={(open) => {
            if (!open) setSelectedProfessional(null);
          }}
        >
          <DialogContent className="sm:max-w-lg rounded-3xl border-slate-200 p-0 overflow-hidden bg-white">
            {selectedProfessional && (
              <div>
                <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-400/25 blur-2xl"
                  />
                  <DialogHeader className="relative z-10 text-left space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 w-fit rounded-full bg-white/15 border border-white/20 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-sky-100">
                      {selectedProfessional.isVerified ? 'Verified Merchant' : 'Pending Verification'}
                    </span>
                    <DialogTitle className="font-serif text-xl sm:text-2xl font-normal text-white">
                      {selectedProfessional.businessName}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-sky-100/85">
                      {selectedProfessional.user.firstName} {selectedProfessional.user.lastName} ·{' '}
                      {selectedProfessional.user.email}
                    </DialogDescription>
                  </DialogHeader>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        Account Balance
                      </span>
                      <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                        {formatCurrency(selectedProfessional.accountBalance)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        Credit Score
                      </span>
                      <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                        {selectedProfessional.creditScore}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        Completed Orders
                      </span>
                      <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                        {selectedProfessional.completedOrders}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        Rating
                      </span>
                      <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                        {selectedProfessional.rating?.toFixed(1) || 'N/A'}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          ({selectedProfessional.totalReviews})
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      Specialty:{' '}
                      <strong className="text-slate-900">
                        {selectedProfessional.specialization?.name || 'General'}
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      Location:{' '}
                      <strong className="text-slate-900">
                        {selectedProfessional.location || 'Not set'}
                      </strong>
                    </span>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProfessional(null)}
                      className="h-10 px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleVerification(selectedProfessional)}
                      disabled={verifyingId === selectedProfessional.id}
                      className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {selectedProfessional.isVerified ? (
                        <>
                          <ShieldX className="h-3.5 w-3.5" />
                          <span>Remove Verification</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Verify Merchant</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default ProfessionalsPage;
