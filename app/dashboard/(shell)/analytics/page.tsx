'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { AccessControlWrapper } from '@/app/dashboard/components/AccessControlWrapper';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  Compass,
  Eye,
  Heart,
  Layers,
  Package,
  Percent,
  RefreshCw,
  Scissors,
  Search,
  ShoppingBag,
  Star,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';

interface AnalyticsData {
  period: string;
  dateRange: {
    start: string;
    end: string;
  };
  overview: {
    totalProducts: number;
    totalRevenue: number;
    totalOrders: number;
    conversionRate: number;
    avgOrderValue: number;
    repeatCustomerRate?: number;
  };
  topProducts: Array<{
    name: string;
    revenue: number;
    orders: number;
  }>;
  monthlyRevenue: Record<string, number>;
  searchAnalytics: Array<{
    searchTerm: string;
    category: string | null;
    _count: { id: number };
  }>;
  userMovements: Array<{
    action: string;
    targetType: string;
    _count: { id: number };
  }>;
  trendingSearches: Array<{
    searchTerm: string;
    searchCount: number;
  }>;
  productPerformance: Array<{
    product: { name: string; price: number };
    views: number;
    searches: number;
    wishlists: number;
    cartAdds: number;
    purchases: number;
    revenue: number;
    conversionRate: number;
  }>;
  comparison?: {
    previousPeriod: { orders: number; period: string };
    currentPeriod: { orders: number; period: string };
    changes: { orders: number };
  } | null;
  mostClickedProducts: Array<{
    name: string;
    views: number;
    cartAdds: number;
    purchases: number;
    ctr: number;
  }>;
  profileViews?: {
    total: number;
    uniqueVisitors: number;
    series: Array<{ date: string; views: number }>;
  };
  productViews?: {
    total: number;
    uniqueVisitors: number;
    cartAdds: number;
  };
  peakHours: {
    morning: number;
    afternoon: number;
    evening: number;
    night: number;
  };
  loyalty: {
    totalCustomers: number;
    repeatCustomers: number;
    repeatCustomerRate: number;
    clv: number;
  };
  attribution: {
    trafficSources: Record<string, number>;
    internalPercentage: number;
  };
  efficiency: {
    totalQuotesProvided: number;
    acceptedQuotes: number;
    quoteAcceptanceRate: number;
  };
  seasonalInsights: Array<{
    title: string;
    description: string;
    change: number;
    period: string;
  }>;
  profile: {
    businessName: string;
    image?: string | null;
    rating: number;
    specialization: string;
  };
}

type PeriodKey = '7d' | '30d' | '90d' | '1y';
type TabKey = 'overview' | 'products' | 'customers' | 'traffic' | 'bespoke';

const PERIOD_OPTIONS: Array<{ value: PeriodKey; label: string; fullLabel: string }> = [
  { value: '7d', label: '7D', fullLabel: 'Last 7 days' },
  { value: '30d', label: '30D', fullLabel: 'Last 30 days' },
  { value: '90d', label: '90D', fullLabel: 'Last 90 days' },
  { value: '1y', label: '1Y', fullLabel: 'Last 12 months' },
];

const TAB_OPTIONS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Overview', icon: BarChart3 },
  { key: 'products', label: 'Products & Funnel', icon: ShoppingBag },
  { key: 'customers', label: 'Customers & Loyalty', icon: Users },
  { key: 'traffic', label: 'Traffic & Search', icon: Compass },
  { key: 'bespoke', label: 'Bespoke & Promos', icon: Scissors },
];

const BLUE_PALETTE = ['#0B1D48', '#1D4ED8', '#2563EB', '#60A5FA', '#93C5FD', '#BAE6FD'];

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);

const formatCompactCurrency = (amount: number) => {
  if (!Number.isFinite(amount)) return 'GH₵0';
  if (amount >= 1_000_000) return `GH₵${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `GH₵${(amount / 1_000).toFixed(1)}k`;
  return `GH₵${Math.round(amount)}`;
};

const formatPercentage = (value: number) => `${(Number.isFinite(value) ? value : 0).toFixed(1)}%`;

const formatMonthKey = (rawKey: string) => {
  const parts = rawKey.split('-');
  if (parts.length === 2) {
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    if (!Number.isNaN(year) && !Number.isNaN(month) && month >= 1 && month <= 12) {
      return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      });
    }
  }
  return rawKey;
};

const formatDateShort = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

function EmptyPanel({
  icon: Icon,
  title,
  description,
  actionHref,
  actionLabel,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC]/80 px-5 py-10">
      <div className="h-10 w-10 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-xs font-semibold text-slate-800">{title}</p>
      <p className="text-[11px] text-slate-500 max-w-xs mt-1 leading-relaxed">{description}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-3.5 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-white hover:bg-[#EFF6FF] border border-slate-200 hover:border-blue-200 text-[11px] font-semibold text-[#2563EB] transition-colors"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

function AnalyticsSuite() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  const fetchAnalytics = useCallback(async (selectedPeriod: PeriodKey, isInitial = false) => {
    if (isInitial) {
      setInitialLoading(true);
    } else {
      setRefreshing(true);
    }
    setErrorMsg(null);

    try {
      const response = await fetch(
        `/api/professional-analytics?period=${selectedPeriod}&compare=true`
      );
      if (!response.ok) {
        setErrorMsg('Unable to load studio analytics right now.');
        return;
      }
      const data: AnalyticsData = await response.json();
      setAnalytics(data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setErrorMsg('Network issue while loading studio analytics.');
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(period, analytics === null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, fetchAnalytics]);

  const revenueSeries = useMemo(() => {
    if (!analytics?.monthlyRevenue) return [];
    return Object.entries(analytics.monthlyRevenue)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([rawMonth, revenue]) => ({
        rawMonth,
        month: formatMonthKey(rawMonth),
        revenue: Math.round(revenue * 100) / 100,
      }));
  }, [analytics]);

  const peakWindows = useMemo(() => {
    const ph = analytics?.peakHours;
    const rows = [
      {
        key: 'morning',
        label: 'Morning',
        hours: '6 AM – 12 PM',
        share: ph?.morning ?? 0,
        color: '#60A5FA',
      },
      {
        key: 'afternoon',
        label: 'Afternoon',
        hours: '12 PM – 6 PM',
        share: ph?.afternoon ?? 0,
        color: '#2563EB',
      },
      {
        key: 'evening',
        label: 'Evening',
        hours: '6 PM – 10 PM',
        share: ph?.evening ?? 0,
        color: '#1D4ED8',
      },
      {
        key: 'night',
        label: 'Late Night',
        hours: '10 PM – 6 AM',
        share: ph?.night ?? 0,
        color: '#0B1D48',
      },
    ];
    const hasActivity = rows.some((r) => r.share > 0);
    const topWindow = hasActivity
      ? [...rows].sort((a, b) => b.share - a.share)[0]
      : null;
    return { rows, hasActivity, topWindow };
  }, [analytics]);

  const aggregatedFunnel = useMemo(() => {
    if (!analytics?.productPerformance?.length) return [];
    const map = new Map<
      string,
      {
        name: string;
        price: number;
        views: number;
        wishlists: number;
        cartAdds: number;
        purchases: number;
        revenue: number;
      }
    >();

    for (const row of analytics.productPerformance) {
      const key = row.product.name;
      const existing = map.get(key);
      if (existing) {
        existing.views += row.views;
        existing.wishlists += row.wishlists;
        existing.cartAdds += row.cartAdds;
        existing.purchases += row.purchases;
        existing.revenue += row.revenue;
      } else {
        map.set(key, {
          name: row.product.name,
          price: row.product.price,
          views: row.views,
          wishlists: row.wishlists,
          cartAdds: row.cartAdds,
          purchases: row.purchases,
          revenue: row.revenue,
        });
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        conversionRate: item.views > 0 ? Math.min((item.purchases / item.views) * 100, 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.views - a.views);
  }, [analytics]);

  const trafficBreakdown = useMemo(() => {
    const entries = Object.entries(analytics?.attribution?.trafficSources || {})
      .filter(([, count]) => count > 0)
      .sort(([, a], [, b]) => b - a);
    const total = entries.reduce((sum, [, c]) => sum + c, 0);
    return {
      total,
      items: entries.map(([name, value], idx) => ({
        name,
        value,
        share: total > 0 ? (value / total) * 100 : 0,
        color: BLUE_PALETTE[idx % BLUE_PALETTE.length],
      })),
    };
  }, [analytics]);

  const movementSeries = useMemo(() => {
    if (!analytics?.userMovements?.length) return [];
    const grouped = new Map<string, number>();
    for (const item of analytics.userMovements) {
      const cleanLabel = item.action
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      grouped.set(cleanLabel, (grouped.get(cleanLabel) || 0) + item._count.id);
    }
    return Array.from(grouped.entries())
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count);
  }, [analytics]);

  const discountMetrics = useMemo(() => {
    const insights = analytics?.seasonalInsights || [];
    const productsOnSale =
      insights.find((i) => i.title === 'Products on Sale')?.change ?? 0;
    const discountSales =
      insights.find((i) => i.title === 'Discount Sales')?.change ?? 0;
    const totalOrders = analytics?.overview?.totalOrders ?? 0;
    const regularOrders = Math.max(totalOrders - discountSales, 0);
    return { productsOnSale, discountSales, regularOrders, totalOrders };
  }, [analytics]);

  if (initialLoading) {
    return (
      <>
        <LoadingMarker />
        <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
          <div className="h-28 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3.5">
            <div className="sm:col-span-2 xl:col-span-4 h-36 rounded-3xl bg-slate-200/70 animate-pulse" />
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="xl:col-span-2 h-36 rounded-3xl bg-white border border-slate-200/80 animate-pulse"
              />
            ))}
          </div>
          <div className="h-11 w-full max-w-xl rounded-full bg-white border border-slate-200/80 animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 h-80 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
            <div className="lg:col-span-5 h-80 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          </div>
        </div>
      </>
    );
  }

  if (!analytics || !analytics.overview) {
    return (
      <div className="w-full max-w-3xl mx-auto p-4 sm:p-8">
        <div className="rounded-3xl bg-white border border-slate-200/80 p-8 text-center shadow-[0_10px_30px_-15px_rgba(15,23,42,0.08)]">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
            <BarChart3 className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl text-slate-900">
            {errorMsg || 'Analytics temporarily unavailable'}
          </h2>
          <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto">
            We could not retrieve your studio performance metrics right now. Please refresh to try
            again.
          </p>
          <button
            type="button"
            onClick={() => fetchAnalytics(period, true)}
            className="mt-5 inline-flex items-center gap-2 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_20px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry loading</span>
          </button>
        </div>
      </div>
    );
  }

  const activePeriodMeta =
    PERIOD_OPTIONS.find((p) => p.value === period) || PERIOD_OPTIONS[1];
  const orderDelta = analytics.comparison?.changes?.orders;
  const firstTimeCustomers = Math.max(
    analytics.loyalty.totalCustomers - analytics.loyalty.repeatCustomers,
    0
  );
  const internalShare = Math.round(analytics.attribution.internalPercentage);
  const externalShare = trafficBreakdown.total > 0 ? Math.max(100 - internalShare, 0) : 0;

  return (
    <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5">
      {/* Top Studio Intelligence Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {analytics.profile?.image ? (
              <Image
                src={analytics.profile.image}
                alt={analytics.profile.businessName}
                width={52}
                height={52}
                className="h-12 w-12 sm:h-13 sm:w-13 rounded-2xl object-cover border border-blue-100 shadow-xs shrink-0"
              />
            ) : (
              <div className="h-12 w-12 sm:h-13 sm:w-13 rounded-2xl bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] text-white font-serif text-lg flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] shrink-0">
                {analytics.profile?.businessName?.charAt(0) || 'S'}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  {analytics.profile?.specialization || 'Studio'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 border border-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {(analytics.profile?.rating ?? 5).toFixed(1)}
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">•</span>
                <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
                  {formatDateShort(analytics.dateRange.start)} –{' '}
                  {formatDateShort(analytics.dateRange.end)}
                </span>
              </div>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight truncate">
                Studio Intelligence — {analytics.profile?.businessName}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 sm:hidden">
                {formatDateShort(analytics.dateRange.start)} –{' '}
                {formatDateShort(analytics.dateRange.end)}
              </p>
            </div>
          </div>

          {/* Segmented Period Pill Switcher + Refresh */}
          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Analytics timeframe"
              className="inline-flex items-center rounded-full bg-[#F1F5F9] p-1 border border-slate-200/80"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const isSelected = period === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPeriod(opt.value)}
                    title={opt.fullLabel}
                    className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#2563EB] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.6)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => fetchAnalytics(period, false)}
              disabled={refreshing}
              aria-label="Refresh analytics"
              title="Refresh data"
              className="inline-flex items-center justify-center h-9 w-9 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            </button>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3.5">
        {/* Sapphire Blue-Glow Revenue Hero */}
        <div className="sm:col-span-2 xl:col-span-4 relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white shadow-[0_20px_45px_-18px_rgba(37,99,235,0.55)] flex flex-col justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-200/90">
                Gross Revenue ({activePeriodMeta.label})
              </p>
              <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                {formatCurrency(analytics.overview.totalRevenue)}
              </p>
            </div>
            {typeof orderDelta === 'number' && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                  orderDelta >= 0
                    ? 'bg-emerald-400/15 border-emerald-300/30 text-emerald-200'
                    : 'bg-rose-400/15 border-rose-300/30 text-rose-200'
                }`}
              >
                {orderDelta >= 0 ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {orderDelta >= 0 ? '+' : ''}
                {formatPercentage(orderDelta)}
              </span>
            )}
          </div>

          <div className="relative z-10 mt-5 pt-3.5 border-t border-white/15 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-sky-200/75">
                Order Items
              </p>
              <p className="text-sm font-semibold tabular-nums mt-0.5">
                {analytics.overview.totalOrders}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-sky-200/75">
                Avg. Order Value
              </p>
              <p className="text-sm font-semibold tabular-nums mt-0.5">
                {formatCurrency(analytics.overview.avgOrderValue)}
              </p>
            </div>
          </div>
        </div>

        {/* Conversion Rate */}
        <div className="xl:col-span-2 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Conversion
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatPercentage(analytics.overview.conversionRate)}
            </p>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#60A5FA]"
                style={{
                  width: `${Math.min(Math.max(analytics.overview.conversionRate, 0), 100)}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-2">View-to-purchase rate</p>
          </div>
        </div>

        {/* Repeat Buyers */}
        <div className="xl:col-span-2 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Retention
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatPercentage(analytics.loyalty.repeatCustomerRate)}
            </p>
            <p className="text-[11px] font-medium text-[#2563EB] mt-1.5">
              {analytics.loyalty.repeatCustomers} returning of {analytics.loyalty.totalCustomers}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Repeat buyer share</p>
          </div>
        </div>

        {/* Customer Lifetime Value */}
        <div className="xl:col-span-2 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Buyer Value
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums truncate">
              {formatCurrency(analytics.loyalty.clv)}
            </p>
            <p className="text-[11px] font-medium text-slate-700 mt-1.5">Avg. spend per buyer</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Window lifetime value</p>
          </div>
        </div>

        {/* Active Catalogue & Platform Discovery */}
        <div className="xl:col-span-2 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Catalogue
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {analytics.overview.totalProducts}
            </p>
            <p className="text-[11px] font-medium text-[#2563EB] mt-1.5">
              {trafficBreakdown.total > 0
                ? `${internalShare}% internal discovery`
                : 'Live studio pieces'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Active products listed</p>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav
        aria-label="Analytics sections"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-white border border-slate-200/80 p-1.5 shadow-2xs"
      >
        {TAB_OPTIONS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-sky-100' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Studio Reach: de-duplicated profile visits & product views */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
              {[
                { label: 'Studio Visits', value: analytics.profileViews?.total ?? 0, hint: 'Profile page visits', icon: Compass },
                { label: 'Unique Visitors', value: analytics.profileViews?.uniqueVisitors ?? 0, hint: 'Distinct people', icon: Users },
                { label: 'Piece Views', value: analytics.productViews?.total ?? 0, hint: 'Counted once per visit', icon: Eye },
                { label: 'Added to Bag', value: analytics.productViews?.cartAdds ?? 0, hint: 'New bag lines', icon: ShoppingBag },
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {stat.label}
                      </span>
                      <StatIcon className="h-3.5 w-3.5 text-[#2563EB]" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                      {stat.value.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{stat.hint}</p>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Studio Reach
                  </p>
                  <h2 className="font-serif text-lg text-slate-900 mt-0.5">Daily Studio Visits</h2>
                </div>
                <span className="text-[11px] text-slate-500">Your own visits are never counted</span>
              </div>
              {analytics.profileViews && analytics.profileViews.series.length > 0 ? (
                <div className="h-[150px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.profileViews.series} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        tickFormatter={(d) => String(d).slice(5)}
                      />
                      <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={30} tick={{ fontSize: 10, fill: '#64748B' }} />
                      <Tooltip
                        cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                        contentStyle={{
                          backgroundColor: '#081226',
                          border: '1px solid rgba(96,165,250,0.3)',
                          borderRadius: '14px',
                          padding: '8px 12px',
                          color: '#FFFFFF',
                        }}
                        formatter={(value) => [Number(value), 'Visits']}
                      />
                      <Bar dataKey="views" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyPanel
                  icon={Compass}
                  title="No studio visits recorded yet"
                  description="Visits to your /tz studio page by shoppers will chart here, one per visitor every 30 minutes."
                />
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Revenue Trajectory Area Chart */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Revenue Trajectory
                  </p>
                  <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                    Monthly Studio Earnings (GH₵)
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-blue-100 px-3 py-1 text-[11px] font-semibold text-[#1D4ED8]">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                  {activePeriodMeta.fullLabel}
                </span>
              </div>

              {revenueSeries.length > 0 ? (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={revenueSeries}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="studioBlueRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2563EB" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        dy={8}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        width={60}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) => formatCompactCurrency(Number(v))}
                      />
                      <Tooltip
                        cursor={{ stroke: '#93C5FD', strokeWidth: 1, strokeDasharray: '4 4' }}
                        contentStyle={{
                          backgroundColor: '#081226',
                          border: '1px solid rgba(96,165,250,0.3)',
                          borderRadius: '14px',
                          padding: '10px 14px',
                          color: '#FFFFFF',
                          boxShadow: '0 14px 30px -10px rgba(8,18,38,0.55)',
                        }}
                        labelStyle={{ color: '#BAE6FD', fontSize: '11px', marginBottom: '4px' }}
                        itemStyle={{ color: '#FFFFFF', fontSize: '13px', fontWeight: 600 }}
                        formatter={(value) => [formatCurrency(Number(value)), 'Revenue']}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#2563EB"
                        strokeWidth={2.5}
                        fill="url(#studioBlueRevenue)"
                        activeDot={{
                          r: 5,
                          fill: '#2563EB',
                          stroke: '#FFFFFF',
                          strokeWidth: 2,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyPanel
                  icon={TrendingUp}
                  title="No completed revenue in this timeframe"
                  description="Once shoppers place orders within the selected window, your monthly GH₵ revenue curve will render here."
                  actionHref="/dashboard/catalogue/products"
                  actionLabel="View studio catalogue"
                />
              )}
            </div>

            {/* Peak Shopping Windows (Dynamic & Honest) */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-5">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                      Order Timing
                    </p>
                    <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                      Peak Shopping Windows
                    </h2>
                  </div>
                  <span className="h-9 w-9 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                    <Clock className="h-4 w-4" />
                  </span>
                </div>

                {peakWindows.hasActivity ? (
                  <div className="space-y-3.5">
                    {peakWindows.rows.map((slot) => {
                      const isPeak = peakWindows.topWindow?.key === slot.key && slot.share > 0;
                      return (
                        <div
                          key={slot.key}
                          className={`rounded-2xl border p-3 transition-colors ${
                            isPeak
                              ? 'border-blue-200 bg-[#EFF6FF]/60'
                              : 'border-slate-100 bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: slot.color }}
                              />
                              <span className="font-semibold text-slate-800">{slot.label}</span>
                              <span className="text-[11px] text-slate-400">{slot.hours}</span>
                            </div>
                            <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                              {slot.share}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(slot.share, 100)}%`,
                                backgroundColor: slot.color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyPanel
                    icon={Clock}
                    title="No order timestamps in this window"
                    description="Peak buyer hours calculate automatically from real order checkouts rather than estimated guesses."
                  />
                )}
              </div>

              {peakWindows.topWindow && (
                <div className="mt-4 rounded-2xl bg-gradient-to-r from-[#EFF6FF] to-sky-50/70 border border-blue-200/70 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#1D4ED8]">
                      Strongest Checkout Window
                    </p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5 truncate">
                      {peakWindows.topWindow.label} ({peakWindows.topWindow.hours})
                    </p>
                  </div>
                  <span className="rounded-full bg-[#2563EB] text-white px-2.5 py-1 font-mono text-[11px] font-semibold shrink-0">
                    {peakWindows.topWindow.share}% of orders
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Period Comparison (Ultra / Admin when returned by API) */}
          {analytics.comparison && (
            <div className="rounded-3xl border border-blue-200/70 bg-gradient-to-r from-white via-[#F8FAFC] to-[#EFF6FF]/60 p-5 sm:p-6 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Benchmark Comparison
                  </p>
                  <h3 className="font-serif text-lg text-slate-900">
                    Current vs Prior {activePeriodMeta.label} Window
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  Prior: {analytics.comparison.previousPeriod.period}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Previous Window
                  </p>
                  <p className="text-xl font-bold text-slate-800 mt-1 tabular-nums">
                    {analytics.comparison.previousPeriod.orders}{' '}
                    <span className="text-xs font-normal text-slate-500">orders</span>
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-blue-200/80 p-4">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#2563EB]">
                    Current Window
                  </p>
                  <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                    {analytics.comparison.currentPeriod.orders}{' '}
                    <span className="text-xs font-normal text-slate-500">orders</span>
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Order Volume Variance
                  </p>
                  <p
                    className={`text-xl font-bold mt-1 tabular-nums ${
                      analytics.comparison.changes.orders >= 0
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {analytics.comparison.changes.orders >= 0 ? '+' : ''}
                    {formatPercentage(analytics.comparison.changes.orders)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Live Studio Signals (Real API seasonalInsights or factual live snapshot) */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Live Studio Signals
                </p>
                <h3 className="font-serif text-lg text-slate-900">
                  Measured Performance Highlights
                </h3>
              </div>
              <Activity className="h-4 w-4 text-[#2563EB]" />
            </div>

            {analytics.seasonalInsights && analytics.seasonalInsights.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {analytics.seasonalInsights.map((insight, idx) => (
                  <div
                    key={`${insight.title}-${idx}`}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] hover:border-blue-200 hover:bg-[#EFF6FF]/40 transition-colors p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {insight.title}
                        </span>
                        <span className="rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                          {insight.period.includes('period') || insight.period.includes('revenue')
                            ? `${insight.change >= 0 ? '+' : ''}${formatPercentage(insight.change)}`
                            : insight.change}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        {insight.description}
                      </p>
                    </div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mt-3">
                      {insight.period}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#2563EB]">
                    Catalogue Readiness
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {analytics.overview.totalProducts} active listings live
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Keep product photos and stock counts current to improve shopper conversion.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#2563EB]">
                    Buyer Conversion
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {formatPercentage(analytics.overview.conversionRate)} view-to-order rate
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Calculated directly from total product views versus completed purchases.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#2563EB]">
                    Bespoke Quotes
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {analytics.efficiency.acceptedQuotes} of{' '}
                    {analytics.efficiency.totalQuotesProvided} quotes accepted
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Custom fitting and tailored order quote conversion in this period.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS & FUNNEL */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Top Revenue Products */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between gap-2 mb-5">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Best Sellers
                  </p>
                  <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                    Top Pieces by Revenue
                  </h2>
                </div>
                <Link
                  href="/dashboard/catalogue/products"
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1"
                >
                  <span>Catalogue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {analytics.topProducts.length > 0 ? (
                <div className="space-y-4">
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.topProducts.slice(0, 5).map((p) => ({
                          name: p.name.length > 18 ? `${p.name.slice(0, 18)}…` : p.name,
                          fullName: p.name,
                          revenue: p.revenue,
                          orders: p.orders,
                        }))}
                        margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          width={58}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          tickFormatter={(v) => formatCompactCurrency(Number(v))}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                          contentStyle={{
                            backgroundColor: '#081226',
                            border: '1px solid rgba(96,165,250,0.3)',
                            borderRadius: '14px',
                            padding: '10px 14px',
                            color: '#FFFFFF',
                          }}
                          formatter={(value) => [formatCurrency(Number(value)), 'Revenue']}
                        />
                        <Bar dataKey="revenue" fill="#2563EB" radius={[8, 8, 0, 0]} maxBarSize={44} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                    {analytics.topProducts.map((product, index) => (
                      <div
                        key={`${product.name}-${index}`}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="h-7 w-7 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {product.orders} {product.orders === 1 ? 'order' : 'orders'}
                            </p>
                          </div>
                        </div>
                        <p className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                          {formatCurrency(product.revenue)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyPanel
                  icon={ShoppingBag}
                  title="No product sales in this period"
                  description="Completed garment orders in the selected window will rank your highest-earning pieces here."
                  actionHref="/dashboard/catalogue/products/add-product"
                  actionLabel="Add new product"
                />
              )}
            </div>

            {/* Most Viewed Catalogue Pieces */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-start justify-between gap-2 mb-5">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Shopper Attention
                  </p>
                  <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                    Most Viewed Pieces
                  </h2>
                </div>
                <span className="h-9 w-9 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                  <Eye className="h-4 w-4" />
                </span>
              </div>

              {analytics.mostClickedProducts?.length > 0 ? (
                <div className="space-y-3">
                  {analytics.mostClickedProducts.slice(0, 5).map((item, idx) => {
                    const maxViews = analytics.mostClickedProducts[0]?.views || 1;
                    const barWidth = Math.min((item.views / maxViews) * 100, 100);
                    return (
                      <div
                        key={`${item.name}-${idx}`}
                        className="rounded-2xl border border-slate-200/70 bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {idx + 1}. {item.name}
                          </p>
                          <span className="rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8] shrink-0">
                            {formatPercentage(item.ctr)} conv.
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2563EB]"
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{item.views.toLocaleString()} unique views</span>
                          <span>
                            {item.cartAdds} in bag · {item.purchases} sold
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyPanel
                  icon={Eye}
                  title="No product views recorded yet"
                  description="Share your studio link so shoppers can browse your pieces and build view metrics."
                />
              )}
            </div>
          </div>

          {/* Garment Conversion Funnel Table */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Item-Level Funnel
                </p>
                <h3 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                  Views → Wishlists → Carts → Purchases
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Aggregated per garment for {activePeriodMeta.fullLabel.toLowerCase()}
              </span>
            </div>

            {aggregatedFunnel.length > 0 ? (
              <div className="overflow-x-auto -mx-5 sm:mx-0 px-5 sm:px-0">
                <table className="w-full min-w-[640px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      <th className="pb-3 font-semibold">Garment</th>
                      <th className="pb-3 font-semibold text-right">Views</th>
                      <th className="pb-3 font-semibold text-right">Wishlists</th>
                      <th className="pb-3 font-semibold text-right">Cart Adds</th>
                      <th className="pb-3 font-semibold text-right">Sold</th>
                      <th className="pb-3 font-semibold text-right">Revenue</th>
                      <th className="pb-3 font-semibold text-right">Conversion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {aggregatedFunnel.map((row) => (
                      <tr key={row.name} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold text-slate-900">{row.name}</p>
                          <p className="text-[11px] text-slate-400">
                            Listed at {formatCurrency(row.price)}
                          </p>
                        </td>
                        <td className="py-3.5 text-right font-mono text-slate-700 tabular-nums">
                          {row.views}
                        </td>
                        <td className="py-3.5 text-right font-mono text-slate-700 tabular-nums">
                          {row.wishlists}
                        </td>
                        <td className="py-3.5 text-right font-mono text-slate-700 tabular-nums">
                          {row.cartAdds}
                        </td>
                        <td className="py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {row.purchases}
                        </td>
                        <td className="py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(row.revenue)}
                        </td>
                        <td className="py-3.5 text-right">
                          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                            {formatPercentage(row.conversionRate)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyPanel
                icon={Layers}
                title="No daily funnel logs in this period yet"
                description="Detailed view, wishlist, cart, and purchase rows populate here as shoppers interact with your listings."
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOMERS & LOYALTY */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Repeat Buyer Rate
                </span>
                <Heart className="h-4 w-4 text-[#2563EB]" />
              </div>
              <p className="text-3xl font-bold text-slate-900 mt-3 tabular-nums">
                {formatPercentage(analytics.loyalty.repeatCustomerRate)}
              </p>
              <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#60A5FA]"
                  style={{
                    width: `${Math.min(Math.max(analytics.loyalty.repeatCustomerRate, 0), 100)}%`,
                  }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-2.5">
                Share of buyers placing multiple item orders in this period.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Buyer Composition
                </span>
                <Users className="h-4 w-4 text-[#2563EB]" />
              </div>
              <p className="text-3xl font-bold text-slate-900 mt-3 tabular-nums">
                {analytics.loyalty.totalCustomers}
              </p>
              <div className="mt-3 flex items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                  {analytics.loyalty.repeatCustomers} returning
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-sky-200" />
                  {firstTimeCustomers} single-item
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-2">Total orders tracked in window.</p>
            </div>

            <div className="rounded-3xl border border-blue-500/20 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.5)]">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-200">
                Average Buyer Value (CLV)
              </span>
              <p className="text-3xl font-bold mt-3 tabular-nums">
                {formatCurrency(analytics.loyalty.clv)}
              </p>
              <p className="text-xs text-sky-100/85 mt-3 leading-relaxed">
                Average gross revenue generated per customer checkout across the selected{' '}
                {activePeriodMeta.fullLabel.toLowerCase()}.
              </p>
            </div>
          </div>

          {/* Shopper Interactions Chart */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Engagement Signals
                </p>
                <h3 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                  Shopper Interactions on Your Pieces
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Tracked views, saves, cart actions &amp; clicks
              </span>
            </div>

            {movementSeries.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-8 h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={movementSeries}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="action"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                        contentStyle={{
                          backgroundColor: '#081226',
                          border: '1px solid rgba(96,165,250,0.3)',
                          borderRadius: '14px',
                          padding: '10px 14px',
                          color: '#FFFFFF',
                        }}
                      />
                      <Bar dataKey="count" name="Interactions" fill="#2563EB" radius={[8, 8, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="lg:col-span-4 space-y-2.5">
                  {movementSeries.map((m) => (
                    <div
                      key={m.action}
                      className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3"
                    >
                      <span className="text-xs font-semibold text-slate-800">{m.action}</span>
                      <span className="rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">
                        {m.count.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyPanel
                icon={Activity}
                title="No shopper interaction events in this timeframe"
                description="Product views, wishlist saves, and cart additions on your studio items will chart here automatically."
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TRAFFIC & SEARCH */}
      {activeTab === 'traffic' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Traffic Origin Donut */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-start justify-between gap-2 mb-5">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Attribution
                  </p>
                  <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                    Traffic Origin Breakdown
                  </h2>
                </div>
                <Compass className="h-4 w-4 text-[#2563EB]" />
              </div>

              {trafficBreakdown.total > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-6 h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={trafficBreakdown.items}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={84}
                          paddingAngle={3}
                          strokeWidth={0}
                        >
                          {trafficBreakdown.items.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#081226',
                            border: '1px solid rgba(96,165,250,0.3)',
                            borderRadius: '14px',
                            padding: '8px 12px',
                            color: '#FFFFFF',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="sm:col-span-6 space-y-2.5">
                    {trafficBreakdown.items.map((src) => (
                      <div
                        key={src.name}
                        className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: src.color }}
                          />
                          <span className="text-xs font-semibold text-slate-800 truncate">
                            {src.name}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                            {formatPercentage(src.share)}
                          </span>
                          <span className="text-[11px] text-slate-400 ml-1.5">({src.value})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyPanel
                  icon={Compass}
                  title="No referrer visits logged yet"
                  description="When shoppers arrive from Instagram, Google, WhatsApp, or TrendiZip browse pages, their source breakdown will appear here."
                />
              )}
            </div>

            {/* Internal vs External Split */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Discovery Channel Split
                </p>
                <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                  Marketplace vs Direct Traffic
                </h2>

                {trafficBreakdown.total > 0 ? (
                  <div className="mt-6 space-y-5">
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-3xl font-bold text-[#2563EB] tabular-nums">
                          {internalShare}%
                        </p>
                        <p className="text-xs font-semibold text-slate-800 mt-0.5">
                          TrendiZip Discovery
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-slate-700 tabular-nums">
                          {externalShare}%
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">Social &amp; Direct Links</p>
                      </div>
                    </div>

                    <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
                      <div
                        className="h-full bg-[#2563EB] transition-all"
                        style={{ width: `${internalShare}%` }}
                      />
                      <div
                        className="h-full bg-sky-300 transition-all"
                        style={{ width: `${externalShare}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      Based on {trafficBreakdown.total.toLocaleString()} tracked referrer visits to
                      your studio products in this period.
                    </p>
                  </div>
                ) : (
                  <div className="mt-5">
                    <EmptyPanel
                      icon={Compass}
                      title="Awaiting tracked visits"
                      description="Share your studio URL on Instagram or WhatsApp to compare external link clicks against internal marketplace discovery."
                    />
                  </div>
                )}
              </div>

              <div className="mt-4 rounded-2xl bg-[#EFF6FF]/70 border border-blue-100 px-4 py-3 text-[11px] text-[#1E3A8A]">
                Sources come from where each visit started. Pages opened after landing on TrendiZip count as Internal.
              </div>
            </div>
          </div>

          {/* Search Queries & Marketplace Trending Searches */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Search Demand
                  </p>
                  <h3 className="font-serif text-lg text-slate-900 mt-0.5">
                    Recent Shopper Search Queries
                  </h3>
                </div>
                <Search className="h-4 w-4 text-[#2563EB]" />
              </div>

              {analytics.searchAnalytics.length > 0 ? (
                <div className="space-y-2.5">
                  {analytics.searchAnalytics.slice(0, 8).map((item, idx) => (
                    <div
                      key={`${item.searchTerm}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-6 w-6 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            &ldquo;{item.searchTerm}&rdquo;
                          </p>
                          {item.category && (
                            <p className="text-[10px] text-slate-400 truncate">
                              in {item.category}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="rounded-full bg-white border border-slate-200/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 shrink-0">
                        {item._count.id} {item._count.id === 1 ? 'search' : 'searches'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyPanel
                  icon={Search}
                  title="No search queries recorded in this window"
                  description="Customer search phrases across the marketplace during this timeframe will appear here."
                />
              )}
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Market Radar
                  </p>
                  <h3 className="font-serif text-lg text-slate-900 mt-0.5">
                    Trending Marketplace Searches
                  </h3>
                </div>
                <TrendingUp className="h-4 w-4 text-[#2563EB]" />
              </div>

              {analytics.trendingSearches.length > 0 ? (
                <div className="space-y-3">
                  {analytics.trendingSearches.slice(0, 7).map((trend, idx) => {
                    const topCount = analytics.trendingSearches[0]?.searchCount || 1;
                    const pct = Math.min((trend.searchCount / topCount) * 100, 100);
                    return (
                      <div
                        key={`${trend.searchTerm}-${idx}`}
                        className="rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <span className="font-semibold text-slate-900 truncate">
                            &ldquo;{trend.searchTerm}&rdquo;
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] shrink-0">
                            {trend.searchCount} searches
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#60A5FA]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyPanel
                  icon={TrendingUp}
                  title="No trending search spikes in this window"
                  description="High-velocity search terms across TrendiZip will rank here as shopper volume builds."
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: BESPOKE & PROMOS */}
      {activeTab === 'bespoke' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Bespoke Quote Funnel */}
            <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-5">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                      Custom Tailoring &amp; Fittings
                    </p>
                    <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                      Bespoke Quote Conversion
                    </h2>
                  </div>
                  <span className="h-9 w-9 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Scissors className="h-4 w-4" />
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Quotes Sent
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                      {analytics.efficiency.totalQuotesProvided}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Accepted
                    </p>
                    <p className="text-2xl font-bold text-[#2563EB] mt-1 tabular-nums">
                      {analytics.efficiency.acceptedQuotes}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-blue-200/80 bg-[#EFF6FF]/60 p-4">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#1D4ED8]">
                      Win Rate
                    </p>
                    <p className="text-2xl font-bold text-[#1D4ED8] mt-1 tabular-nums">
                      {formatPercentage(analytics.efficiency.quoteAcceptanceRate)}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600 font-medium">Quote-to-booking progression</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatPercentage(analytics.efficiency.quoteAcceptanceRate)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#60A5FA]"
                      style={{
                        width: `${Math.min(
                          Math.max(analytics.efficiency.quoteAcceptanceRate, 0),
                          100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Manage custom fittings &amp; client bookings
                </span>
                <Link
                  href="/dashboard/bookings"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <span>Open bookings</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Promotions & Sale Performance */}
            <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-5">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                      Markdowns &amp; Campaigns
                    </p>
                    <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                      Discount &amp; Sale Performance
                    </h2>
                  </div>
                  <span className="h-9 w-9 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Percent className="h-4 w-4" />
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-5">
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        Active Markdowns
                      </p>
                      <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {discountMetrics.productsOnSale}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Items currently on sale</p>
                    </div>
                    <Tag className="h-5 w-5 text-[#2563EB]" />
                  </div>

                  <div className="rounded-2xl border border-blue-200/70 bg-[#EFF6FF]/60 p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#1D4ED8]">
                        Discounted Sold
                      </p>
                      <p className="text-2xl font-bold text-[#1D4ED8] mt-1 tabular-nums">
                        {discountMetrics.discountSales}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Total units sold on sale</p>
                    </div>
                    <ShoppingBag className="h-5 w-5 text-[#2563EB]" />
                  </div>
                </div>

                {discountMetrics.totalOrders > 0 || discountMetrics.discountSales > 0 ? (
                  <div className="h-[150px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          {
                            label: 'Full-Price Orders',
                            units: discountMetrics.regularOrders,
                          },
                          {
                            label: 'Discounted Units',
                            units: discountMetrics.discountSales,
                          },
                        ]}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                        <XAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={120}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                          contentStyle={{
                            backgroundColor: '#081226',
                            border: '1px solid rgba(96,165,250,0.3)',
                            borderRadius: '14px',
                            padding: '8px 12px',
                            color: '#FFFFFF',
                          }}
                        />
                        <Bar dataKey="units" fill="#2563EB" radius={[0, 8, 8, 0]} barSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 bg-[#F8FAFC] border border-slate-200/70 rounded-2xl p-3.5">
                    No discounted units sold yet. You can configure sale prices directly on any
                    product in your catalogue.
                  </p>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">Adjust sale pricing on listings</span>
                <Link
                  href="/dashboard/catalogue/products"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <span>Manage pricing</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <AccessControlWrapper requiredPermission="VIEW_ANALYTICS">
      <AnalyticsSuite />
    </AccessControlWrapper>
  );
}
