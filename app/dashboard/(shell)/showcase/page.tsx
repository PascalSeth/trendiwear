'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import {
  Check,
  Clock,
  Eye,
  Heart,
  Monitor,
  Package,
  ShoppingBag,
  X,
} from 'lucide-react';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import ShowCase from '@/app/components/ShowCase';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ShowcaseDataTable from './ShowcaseDataTable';
import AddToShowcaseDialog from './AddToShowcaseDialog';

interface ShowcaseProduct {
  id: string;
  name: string;
  price: number;
  currency: string;
  images: string[];
  categories: {
    name: string;
  }[];
  professional: {
    id: string;
    firstName: string;
    lastName: string;
    professionalProfile?: {
      businessName: string | null;
    };
  };
  submittedAt: string;
  submittedForShowcase: boolean;
  isShowcaseApproved: boolean;
  showcaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  isPreorder?: boolean;
  description?: string;
}

interface CurrentShowcaseProduct {
  id: string;
  name: string;
  price: number;
  currency: string;
  images: string[];
  categories: {
    name: string;
  }[];
  professional: {
    id: string;
    firstName: string;
    lastName: string;
    professionalProfile?: {
      businessName?: string;
    };
  };
  submittedAt: string | null;
  approvedAt: string;
  submittedForShowcase: boolean;
  isShowcaseApproved: boolean;
  showcaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  isPreorder?: boolean;
  _count: {
    wishlistItems: number;
    orderItems: number;
    reviews: number;
  };
  averageRating: number;
}

const formatPrice = (price: number, currency?: string) => {
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'GH₵';
  return `${sym} ${Number(price).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

function ShowcaseItemSkeleton() {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 flex items-center justify-between gap-4 animate-pulse">
      <div className="flex items-center gap-3.5">
        <div className="h-16 w-14 rounded-2xl bg-slate-100 shrink-0" />
        <div className="space-y-2">
          <div className="h-4 w-44 rounded-lg bg-slate-100" />
          <div className="h-3 w-32 rounded-lg bg-slate-100" />
          <div className="h-3 w-24 rounded-lg bg-slate-100" />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="h-9 w-20 rounded-full bg-slate-100" />
        <div className="h-9 w-20 rounded-full bg-slate-100" />
      </div>
    </div>
  );
}

export default function ShowcaseManagementPage() {
  const { data: session } = useSession();
  const [pendingProducts, setPendingProducts] = useState<ShowcaseProduct[]>([]);
  const [showcaseProducts, setShowcaseProducts] = useState<CurrentShowcaseProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [showcaseLoading, setShowcaseLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('CUSTOMER');

  useEffect(() => {
    const fetchUserRole = async () => {
      try {
        const response = await fetch('/api/me');
        const data = await response.json();
        const role = data?.user?.role || 'CUSTOMER';
        setUserRole(role);

        if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
          fetchPendingProducts();
        } else {
          setLoading(false);
        }
      } catch (error) {
        console.error('Failed to get user role:', error);
        setUserRole('CUSTOMER');
        setLoading(false);
      }
    };

    fetchUserRole();
    fetchShowcaseProducts();
  }, [session]);

  const fetchPendingProducts = async () => {
    try {
      const response = await fetch('/api/products?dashboard=true&showcase=pending');
      if (!response.ok) throw new Error('Failed to fetch products');
      const data = await response.json();
      setPendingProducts(
        (data.products as ShowcaseProduct[]).filter(
          (p) => p.submittedForShowcase && !p.isShowcaseApproved
        )
      );
    } catch {
      toast.error('Failed to load showcase submissions');
    } finally {
      setLoading(false);
    }
  };

  const fetchShowcaseProducts = async () => {
    try {
      const response = await fetch('/api/showcase-products?dashboard=true');
      if (!response.ok) throw new Error('Failed to fetch showcase products');
      const data = await response.json();
      setShowcaseProducts(data.products || []);
    } catch {
      toast.error('Failed to load showcase products');
    } finally {
      setShowcaseLoading(false);
    }
  };

  const handleApproval = async (productId: string, approved: boolean) => {
    setProcessing(productId);
    try {
      const response = await fetch(`/api/products/${productId}/showcase`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved }),
      });

      if (!response.ok) throw new Error('Failed to update product');

      toast.success(approved ? 'Product approved for showcase' : 'Product rejected');
      setPendingProducts((prev) => prev.filter((p) => p.id !== productId));

      if (approved) {
        fetchShowcaseProducts();
      }
    } catch {
      toast.error('Failed to update product status');
    } finally {
      setProcessing(null);
    }
  };

  const handleRemoveFromShowcase = (productId: string) => {
    setShowcaseProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const handleAddToShowcase = () => {
    fetchShowcaseProducts();
  };

  const isAdmin = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';

  const stats = useMemo(() => {
    const liveCount = showcaseProducts.length;
    const pendingCount = pendingProducts.length;
    const totalWishlists = showcaseProducts.reduce(
      (sum, p) => sum + (p._count?.wishlistItems || 0),
      0
    );
    const totalOrders = showcaseProducts.reduce(
      (sum, p) => sum + (p._count?.orderItems || 0),
      0
    );
    return { liveCount, pendingCount, totalWishlists, totalOrders };
  }, [showcaseProducts, pendingProducts]);

  return (
    <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 pb-12 space-y-5">
      {/* Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Editorial Showcase
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Featured Showcase Management
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Curate spotlight pieces, review studio submissions, and preview the live storefront showcase.
            </p>
          </div>

          {['SUPER_ADMIN', 'ADMIN', 'PROFESSIONAL'].includes(userRole) && (
            <div className="self-start sm:self-center">
              <AddToShowcaseDialog onAdd={handleAddToShowcase} userRole={userRole} />
            </div>
          )}
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Sapphire Hero Card */}
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Live Showcase
            </span>
            <Package className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {stats.liveCount}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            Featured on storefront
          </p>
        </div>

        {/* Pending Requests */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pending Review
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {isAdmin ? stats.pendingCount : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {isAdmin ? 'Awaiting editorial review' : 'Admin approval queue'}
          </p>
        </div>

        {/* Showcase Wishlists */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Saved Wishlists
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Heart className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalWishlists.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Across featured pieces</p>
        </div>

        {/* Showcase Orders */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Showcase Orders
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalOrders.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Completed checkouts</p>
        </div>
      </section>

      {/* Tabs */}
      <Tabs defaultValue="current" className="space-y-4">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-2 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1.5 bg-transparent p-0">
            <TabsTrigger
              value="current"
              className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] cursor-pointer transition-all"
            >
              <Package className="mr-1.5 h-3.5 w-3.5" />
              Current Showcase
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger
                value="pending"
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] cursor-pointer transition-all"
              >
                <Clock className="mr-1.5 h-3.5 w-3.5" />
                Pending Requests
                {pendingProducts.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums">
                    {pendingProducts.length}
                  </span>
                )}
              </TabsTrigger>
            )}
            <TabsTrigger
              value="live-preview"
              className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] cursor-pointer transition-all"
            >
              <Monitor className="mr-1.5 h-3.5 w-3.5" />
              Live Preview
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Current Showcase Tab */}
        <TabsContent value="current" className="space-y-4">
          <ShowcaseDataTable
            products={showcaseProducts}
            onRemove={handleRemoveFromShowcase}
            loading={showcaseLoading}
            userRole={userRole}
            currentUserId={session?.user?.id}
          />
        </TabsContent>

        {/* Pending Requests Tab */}
        {isAdmin && (
          <TabsContent value="pending" className="space-y-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                Review Queue
              </p>
              <h2 className="font-serif text-lg text-slate-900 mt-0.5">
                Pending Showcase Requests
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Review and approve seller product submissions for the homepage showcase.
              </p>
              {userRole !== 'SUPER_ADMIN' && (
                <div className="mt-3.5 rounded-2xl border border-blue-200/80 bg-[#EFF6FF] px-4 py-3">
                  <p className="text-[#1D4ED8] text-xs">
                    <strong className="font-semibold">Note:</strong> Only super administrators can
                    approve or reject showcase requests.
                  </p>
                </div>
              )}
            </div>

            {loading ? (
              <>
                <LoadingMarker />
                <div className="grid gap-3.5">
                  {[0, 1, 2].map((i) => (
                    <ShowcaseItemSkeleton key={i} />
                  ))}
                </div>
              </>
            ) : pendingProducts.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 bg-white py-14 px-6 flex flex-col items-center justify-center text-center shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
                <span className="h-12 w-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-3">
                  <Clock className="h-5 w-5" />
                </span>
                <h3 className="text-sm font-semibold text-slate-900">No pending submissions</h3>
                <p className="text-xs text-slate-500 mt-1">
                  All showcase submissions have been reviewed.
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5">
                {pendingProducts.map((product) => (
                  <div
                    key={product.id}
                    className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="relative h-16 w-14 rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
                          <Image
                            src={product.images[0] || '/placeholder-product.jpg'}
                            alt={product.name}
                            fill
                            sizes="56px"
                            className="object-cover"
                          />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 truncate">
                              {product.name}
                            </h3>
                            {product.isPreorder && (
                              <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                Pre-order
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            by{' '}
                            {product.professional.professionalProfile?.businessName ||
                              `${product.professional.firstName} ${product.professional.lastName}`}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                            <span className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              {product.categories?.[0]?.name || 'Uncategorized'}
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums">
                              {formatPrice(product.price, product.currency)}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              {new Date(product.submittedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      {userRole === 'SUPER_ADMIN' && (
                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => window.open(`/product/${product.id}`, '_blank')}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-slate-200 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproval(product.id, false)}
                            disabled={processing === product.id}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproval(product.id, true)}
                            disabled={processing === product.id}
                            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Approve</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {product.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 pt-2 border-t border-slate-100">
                        {product.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        )}

        {/* Live Preview Tab */}
        <TabsContent value="live-preview" className="space-y-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
              Storefront Mirror
            </p>
            <h2 className="font-serif text-lg text-slate-900 mt-0.5">Live Showcase Preview</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Read-only preview mirroring how the editorial showcase appears to shoppers.
            </p>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-[#081226] p-2.5 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.25)]">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-background/95">
              <div className="pointer-events-none">
                <ShowCase />
              </div>
              <div className="absolute inset-0 z-10" aria-hidden="true" title="Preview mode" />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
