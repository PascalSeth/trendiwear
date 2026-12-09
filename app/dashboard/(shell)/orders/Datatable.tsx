'use client';

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Image from 'next/image';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { OrderKanbanBoard, OrderType } from './components/OrderKanbanBoard';
import { OrderQuickActionModal } from './components/OrderQuickActionModal';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { getCurrencySymbolFromCode } from '@/lib/currency-utils';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

const formatOrderMoney = (amount: number, currencyCode?: string) => {
  const symbol = currencyCode ? getCurrencySymbolFromCode(currencyCode) : 'GH₵';
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `${symbol} ${safeAmount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function OrdersDataTable() {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<OrderType | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [quickActionOrder, setQuickActionOrder] = useState<OrderType | null>(null);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState<boolean>(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Fetch orders from API
  const { data, mutate, isLoading } = useSWR('/api/orders?dashboard=true', fetcher, {
    refreshInterval: 10000,
  });

  const rawOrders: OrderType[] = useMemo(() => {
    return data?.orders || data || [];
  }, [data]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await mutate();
    } finally {
      setRefreshing(false);
    }
  };

  // Compute metrics
  const newCount = rawOrders.filter(
    (o) => o.status === 'PROCESSING' || o.status === 'PENDING' || o.status === 'PAID'
  ).length;
  const readyCount = rawOrders.filter(
    (o) =>
      o.status === 'READY_FOR_PICKUP' ||
      o.status === 'PACKED' ||
      o.status === 'AWAITING_SHIPPING_PAYMENT'
  ).length;
  const transitCount = rawOrders.filter(
    (o) =>
      o.status === 'SHIPPED' ||
      o.status === 'DISPATCHED' ||
      o.status === 'ON_THE_WAY' ||
      o.status === 'IN_TRANSIT'
  ).length;
  const completedCount = rawOrders.filter(
    (o) => o.status === 'DELIVERED' || o.status === 'COMPLETED'
  ).length;

  const deliveryCount = rawOrders.filter(
    (o) => o.deliveryMethod?.toUpperCase() !== 'PICKUP'
  ).length;
  const pickupCount = rawOrders.filter(
    (o) => o.deliveryMethod?.toUpperCase() === 'PICKUP'
  ).length;

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return rawOrders.filter((order) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        order.id.toLowerCase().includes(searchLower) ||
        `${order.customer?.firstName} ${order.customer?.lastName}`
          .toLowerCase()
          .includes(searchLower) ||
        order.items.some((i) => i.product.name.toLowerCase().includes(searchLower));

      if (!matchesSearch) return false;

      if (activeTab === 'delivery') return order.deliveryMethod?.toUpperCase() !== 'PICKUP';
      if (activeTab === 'pickup') return order.deliveryMethod?.toUpperCase() === 'PICKUP';
      if (activeTab === 'new')
        return (
          order.status === 'PROCESSING' ||
          order.status === 'PENDING' ||
          order.status === 'PAID'
        );
      if (activeTab === 'ready')
        return (
          order.status === 'READY_FOR_PICKUP' ||
          order.status === 'PACKED' ||
          order.status === 'AWAITING_SHIPPING_PAYMENT'
        );
      if (activeTab === 'transit')
        return (
          order.status === 'SHIPPED' ||
          order.status === 'DISPATCHED' ||
          order.status === 'ON_THE_WAY' ||
          order.status === 'IN_TRANSIT'
        );
      if (activeTab === 'completed')
        return order.status === 'DELIVERED' || order.status === 'COMPLETED';

      return true;
    });
  }, [rawOrders, searchQuery, activeTab]);

  // Handle status update
  const handleUpdateStatus = async (orderId: string, newStatus: string) => {
    setActionLoadingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update order status');
      }

      toast.success(`Order #${orderId.slice(0, 8)} status updated!`);
      mutate();
    } catch (err: unknown) {
      console.error(err);
      const errObj = err as { message?: string };
      toast.error(errObj.message || 'Failed to update order status');
    } finally {
      setActionLoadingId(null);
    }
  };

  const getStatusBadgeClasses = (status: string) => {
    if (status === 'DELIVERED' || status === 'COMPLETED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    }
    if (
      status === 'SHIPPED' ||
      status === 'DISPATCHED' ||
      status === 'ON_THE_WAY' ||
      status === 'IN_TRANSIT'
    ) {
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200/80';
    }
    if (
      status === 'READY_FOR_PICKUP' ||
      status === 'PACKED' ||
      status === 'AWAITING_SHIPPING_PAYMENT'
    ) {
      return 'bg-sky-50 text-sky-700 border-sky-200/80';
    }
    if (status === 'CANCELLED' || status === 'REFUNDED') {
      return 'bg-rose-50 text-rose-700 border-rose-200/80';
    }
    return 'bg-amber-50 text-amber-700 border-amber-200/80';
  };

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Studio Fulfillment Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Merchant Fulfillment Center
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Order Fulfillment Hub
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Process new purchases, assign delivery riders, and track escrow settlements in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh orders"
              title="Refresh orders"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`}
              />
            </button>

            <div
              role="group"
              aria-label="Orders view mode"
              className="inline-flex items-center rounded-full bg-[#F1F5F9] p-1 border border-slate-200/80"
            >
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Pipeline Board</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Data Table</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Sapphire Hero Card: Action Required */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'new' ? 'all' : 'new')}
          className={`text-left relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] transition-transform hover:-translate-y-0.5 cursor-pointer ${
            activeTab === 'new' ? 'ring-2 ring-blue-400/60 ring-offset-2' : ''
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Action Required
            </span>
            {newCount > 0 ? (
              <span className="inline-flex items-center rounded-full bg-white/15 border border-white/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                {newCount} new
              </span>
            ) : (
              <Clock className="h-4 w-4 text-sky-200" />
            )}
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {newCount}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            Need packing &amp; confirmation
          </p>
        </button>

        {/* Ready to Dispatch */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'ready' ? 'all' : 'ready')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            activeTab === 'ready'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Ready to Dispatch
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {readyCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Packed &amp; waiting for rider</p>
        </button>

        {/* Out for Delivery */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'transit' ? 'all' : 'transit')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            activeTab === 'transit'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Out for Delivery
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Truck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {transitCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Currently in transit</p>
        </button>

        {/* Completed */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'completed' ? 'all' : 'completed')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            activeTab === 'completed'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Completed
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {completedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Escrow funds settled</p>
        </button>
      </section>

      {/* Filter Pills & Search Toolbar */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search order ID, customer, or piece..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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

          <p className="text-xs text-slate-500 tabular-nums">
            Showing <span className="font-semibold text-slate-900">{filteredOrders.length}</span> of{' '}
            <span className="font-semibold text-slate-900">{rawOrders.length}</span> orders
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'all', label: 'All Orders', count: rawOrders.length, icon: null },
            { id: 'delivery', label: 'Delivery', count: deliveryCount, icon: Truck },
            { id: 'pickup', label: 'Store Pickup', count: pickupCount, icon: Store },
            { id: 'new', label: 'Action Required', count: newCount, icon: null },
            { id: 'ready', label: 'Ready for Dispatch', count: readyCount, icon: null },
            { id: 'transit', label: 'In Transit', count: transitCount, icon: null },
            { id: 'completed', label: 'Completed', count: completedCount, icon: null },
          ].map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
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
                {Icon && <Icon className="h-3.5 w-3.5" />}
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
      </section>

      {/* VIEW RENDER: KANBAN BOARD VS TABLE */}
      {viewMode === 'kanban' ? (
        <OrderKanbanBoard
          orders={filteredOrders}
          loading={isLoading}
          onUpdateStatus={handleUpdateStatus}
          onOpenDetails={(order) => {
            setSelectedOrder(order);
            setIsDetailOpen(true);
          }}
          onOpenQuickAction={(order) => {
            setQuickActionOrder(order);
            setIsQuickActionOpen(true);
          }}
          actionLoadingId={actionLoadingId}
        />
      ) : (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_30px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-slate-100 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Items Purchased</th>
                  <th className="py-3.5 px-4">Total Amount</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Fulfillment Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                      <LoadingMarker />
                      Loading orders...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-14 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="h-10 w-10 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center">
                          <Package className="h-4 w-4" />
                        </div>
                        <p className="text-xs font-semibold text-slate-800">No matching orders found</p>
                        <p className="text-[11px] text-slate-500">
                          Try clearing your search or switching to another status filter.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const firstItem = order.items[0];
                    const ageHours =
                      (Date.now() - new Date(order.createdAt).getTime()) / (1000 * 60 * 60);
                    const isDelayed =
                      (order.status === 'PROCESSING' ||
                        order.status === 'PENDING' ||
                        order.status === 'PAID') &&
                      ageHours > 48;

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-[#F8FAFC]/80 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                          #{order.id.slice(0, 8)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">
                            {order.customer?.firstName} {order.customer?.lastName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {order.customer?.phone || order.customer?.email}
                          </p>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          {firstItem && (
                            <div className="flex items-center gap-2.5">
                              <div className="relative h-9 w-9 rounded-xl bg-[#F8FAFC] overflow-hidden shrink-0 border border-slate-200/80">
                                {firstItem.product.images?.[0] && (
                                  <Image
                                    src={firstItem.product.images[0]}
                                    alt={firstItem.product.name}
                                    fill
                                    className="object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-800">
                                  {firstItem.product.name}
                                </p>
                                {order.items.length > 1 && (
                                  <p className="text-[10px] text-slate-400">
                                    +{order.items.length - 1} more item
                                    {order.items.length - 1 > 1 ? 's' : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatOrderMoney(order.totalPrice, firstItem?.product?.currency || 'GHS')}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                              order.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                : 'bg-amber-50 text-amber-700 border-amber-200/80'
                            }`}
                          >
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${getStatusBadgeClasses(
                                order.status
                              )}`}
                            >
                              {order.status.replace(/_/g, ' ')}
                            </span>
                            {isDelayed && (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 tabular-nums">
                                <AlertTriangle className="h-3 w-3" />
                                Delayed ({Math.round(ageHours)}h)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrder(order);
                              setIsDetailOpen(true);
                            }}
                            className="inline-flex items-center justify-center h-8 px-3.5 rounded-full bg-[#EFF6FF] hover:bg-[#2563EB] text-[#1D4ED8] hover:text-white border border-blue-200/70 hover:border-[#2563EB] text-xs font-semibold transition-all cursor-pointer"
                          >
                            View Order
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* DISPATCH QUICK ACTION MODAL */}
      <OrderQuickActionModal
        order={quickActionOrder}
        isOpen={isQuickActionOpen}
        onClose={() => setIsQuickActionOpen(false)}
        onRefresh={mutate}
      />

      {/* SLIDE-OVER ORDER DETAIL DRAWER */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto p-0 bg-white border-l border-slate-200/80">
          {selectedOrder && (
            <div className="flex flex-col min-h-full">
              {/* Sapphire Gradient Header */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] px-6 py-6 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-400/25 blur-2xl"
                />
                <p className="relative z-10 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-200">
                  Order Audit Trail
                </p>
                <SheetTitle className="relative z-10 font-serif text-xl sm:text-2xl text-white mt-1">
                  Order #{selectedOrder.id.slice(0, 8)}
                </SheetTitle>
                <div className="relative z-10 flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-xs text-sky-100/85">
                    Placed on{' '}
                    {new Date(selectedOrder.createdAt).toLocaleDateString('en-GH', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                    {selectedOrder.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-5 flex-1">
                {/* Customer Contact Capsule */}
                <div className="p-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] space-y-3">
                  <h4 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Customer Details
                  </h4>
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-slate-900">
                      {selectedOrder.customer?.firstName} {selectedOrder.customer?.lastName}
                    </p>
                    <p className="text-slate-600">{selectedOrder.customer?.email}</p>
                    {selectedOrder.customer?.phone && (
                      <p className="text-slate-600 font-mono flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-[#2563EB]" />
                        {selectedOrder.customer.phone}
                      </p>
                    )}
                  </div>

                  {selectedOrder.address && (
                    <div className="pt-3 border-t border-slate-200/70 text-xs">
                      <p className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                        Delivery Destination
                      </p>
                      <p className="text-slate-600 leading-relaxed">
                        {selectedOrder.address.street}, {selectedOrder.address.city},{' '}
                        {selectedOrder.address.state}, {selectedOrder.address.country}
                      </p>
                    </div>
                  )}

                  {(selectedOrder.riderName || selectedOrder.trackingNumber) && (
                    <div className="pt-3 border-t border-slate-200/70 text-xs space-y-1">
                      <p className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5 text-[#2563EB]" />
                        Dispatch &amp; Rider Info
                      </p>
                      {selectedOrder.riderName && (
                        <p className="text-slate-600">
                          Rider: <span className="font-semibold text-slate-900">{selectedOrder.riderName}</span>
                          {selectedOrder.riderPhone ? ` · ${selectedOrder.riderPhone}` : ''}
                        </p>
                      )}
                      {selectedOrder.trackingNumber && (
                        <p className="text-slate-600 font-mono">
                          Tracking: {selectedOrder.trackingNumber}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Items List */}
                <div className="space-y-3">
                  <h4 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Order Items ({selectedOrder.items.length})
                  </h4>
                  <div className="space-y-2.5">
                    {selectedOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 bg-white rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative h-12 w-12 rounded-xl bg-[#F8FAFC] overflow-hidden border border-slate-200/80 shrink-0">
                            {item.product.images?.[0] && (
                              <Image
                                src={item.product.images[0]}
                                alt={item.product.name}
                                fill
                                className="object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-xs font-semibold text-slate-900 truncate">
                              {item.product.name}
                            </h5>
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              Qty: {item.quantity} {item.size && `• ${item.size}`}{' '}
                              {item.color && `• ${item.color}`}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatOrderMoney(
                            item.price * item.quantity,
                            item.product?.currency || 'GHS'
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Financial Summary */}
                {(() => {
                  const currencyCode = selectedOrder.items?.[0]?.product?.currency || 'GHS';
                  return (
                    <div className="relative overflow-hidden p-5 rounded-2xl bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] text-white space-y-2 text-xs shadow-[0_14px_30px_-14px_rgba(37,99,235,0.5)]">
                      <div className="flex justify-between text-sky-100/80 tabular-nums">
                        <span>Subtotal</span>
                        <span>
                          {formatOrderMoney(
                            selectedOrder.subtotal ?? selectedOrder.totalPrice,
                            currencyCode
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-sky-100/80 tabular-nums">
                        <span>Shipping Fee</span>
                        <span>
                          {formatOrderMoney(selectedOrder.shippingCost ?? 0, currencyCode)}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-white text-sm pt-2.5 border-t border-white/15 tabular-nums">
                        <span>Total Amount Paid</span>
                        <span>{formatOrderMoney(selectedOrder.totalPrice, currencyCode)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
