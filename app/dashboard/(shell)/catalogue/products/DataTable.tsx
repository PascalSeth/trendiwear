'use client';

import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit,
  ExternalLink,
  Eye,
  Heart,
  LayoutGrid,
  List,
  MessageCircle,
  MoreHorizontal,
  Package,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';

type Product = {
  id: string;
  slug?: string;
  name: string;
  price: number;
  effectivePrice?: number;
  isDiscountActive?: boolean;
  currency: string;
  stockQuantity: number;
  isPreorder?: boolean;
  images: string[];
  isActive: boolean;
  isInStock: boolean;
  viewCount: number;
  soldCount: number;
  isDeleted: boolean;
  createdAt: string;
  categories: {
    name: string;
  }[];
  collections?: {
    name: string;
  }[];
  collection?: {
    name: string;
  };
  professional: {
    firstName: string;
    lastName: string;
    professionalProfile?: {
      businessName: string;
      slug?: string;
    };
  };
  _count: {
    wishlistItems: number;
    cartItems: number;
    orderItems: number;
    reviews: number;
  };
};

type FilterKey = 'all' | 'active' | 'draft' | 'low' | 'out';
type SortKey = 'newest' | 'sold_desc' | 'views_desc' | 'price_desc' | 'price_asc' | 'stock_asc';

type ProductTableProps = {
  initialData?: Product[];
};

const PAGE_SIZE = 12;

const formatPrice = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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
    <div className="rounded-3xl bg-white border border-slate-200/80 p-5 space-y-4">
      <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
      <div className="space-y-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 rounded-2xl bg-slate-50 animate-pulse" />
        ))}
      </div>
    </div>
  </div>
);

export function ProductTable({ initialData }: ProductTableProps) {
  const [data, setData] = useState<Product[]>(initialData || []);
  const [loading, setLoading] = useState(!initialData);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  // Dialog states
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const [addStockDialogOpen, setAddStockDialogOpen] = useState(false);
  const [productToAddStock, setProductToAddStock] = useState<Product | null>(null);
  const [addStockAmount, setAddStockAmount] = useState('');
  const [updatingStock, setUpdatingStock] = useState(false);

  const fetchProducts = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const response = await fetch('/api/products?dashboard=true&page=1&limit=100');
      if (response.ok) {
        const result = await response.json();
        const nonDeleted = (result.products || []).filter((p: Product) => !p.isDeleted);
        setData(nonDeleted);
      } else {
        toast.error('Could not load your catalogue right now.');
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
      toast.error('Network error while loading catalogue.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!initialData) {
      fetchProducts(false);
    }
  }, [initialData]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setPageIndex(0);
  }, [searchQuery, statusFilter, sortBy]);

  const stats = useMemo(() => {
    const total = data.length;
    const active = data.filter((p) => p.isActive).length;
    const drafts = total - active;
    const outOfStock = data.filter((p) => !p.isPreorder && p.stockQuantity === 0).length;
    const lowStock = data.filter(
      (p) => !p.isPreorder && p.stockQuantity > 0 && p.stockQuantity < 10
    ).length;
    const totalViews = data.reduce((sum, p) => sum + (p.viewCount || 0), 0);
    const totalSold = data.reduce((sum, p) => sum + (p.soldCount || 0), 0);
    return { total, active, drafts, outOfStock, lowStock, totalViews, totalSold };
  }, [data]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = data.filter((product) => {
      if (statusFilter === 'active' && !product.isActive) return false;
      if (statusFilter === 'draft' && product.isActive) return false;
      if (
        statusFilter === 'low' &&
        (product.isPreorder || product.stockQuantity === 0 || product.stockQuantity >= 10)
      ) {
        return false;
      }
      if (statusFilter === 'out' && (product.isPreorder || product.stockQuantity > 0)) {
        return false;
      }

      if (!q) return true;
      const categoryNames = product.categories?.map((c) => c.name.toLowerCase()).join(' ') || '';
      const collectionNames =
        product.collections?.map((c) => c.name.toLowerCase()).join(' ') ||
        product.collection?.name?.toLowerCase() ||
        '';
      return (
        product.name.toLowerCase().includes(q) ||
        categoryNames.includes(q) ||
        collectionNames.includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'sold_desc':
          return (b.soldCount || 0) - (a.soldCount || 0);
        case 'views_desc':
          return (b.viewCount || 0) - (a.viewCount || 0);
        case 'price_desc':
          return (b.effectivePrice ?? b.price) - (a.effectivePrice ?? a.price);
        case 'price_asc':
          return (a.effectivePrice ?? a.price) - (b.effectivePrice ?? b.price);
        case 'stock_asc':
          return a.stockQuantity - b.stockQuantity;
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [data, searchQuery, statusFilter, sortBy]);

  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const paginatedProducts = useMemo(() => {
    const start = safePageIndex * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePageIndex]);

  const allPageSelected =
    paginatedProducts.length > 0 && paginatedProducts.every((p) => selectedIds.has(p.id));
  const somePageSelected =
    paginatedProducts.some((p) => selectedIds.has(p.id)) && !allPageSelected;

  const toggleSelectAllPage = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const p of paginatedProducts) {
        if (checked) next.add(p.id);
        else next.delete(p.id);
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleProductActive = async (product: Product) => {
    const nextState = !product.isActive;
    // Optimistic update
    setData((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, isActive: nextState } : p))
    );
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextState }),
      });

      if (response.ok) {
        const updated = await response.json();
        setData((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, isActive: updated.isActive } : p))
        );
        if (selectedProduct?.id === product.id) {
          setSelectedProduct((prev) => (prev ? { ...prev, isActive: updated.isActive } : prev));
        }
        toast.success(
          updated.isActive ? `"${product.name}" is now live` : `"${product.name}" moved to draft`
        );
      } else {
        setData((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, isActive: product.isActive } : p))
        );
        toast.error('Failed to update product visibility');
      }
    } catch (error) {
      console.error('Failed to toggle status:', error);
      setData((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isActive: product.isActive } : p))
      );
      toast.error('Failed to update product visibility');
    }
  };

  const handleBulkVisibility = async (makeActive: boolean) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const results = await Promise.all(
        ids.map((id) =>
          fetch(`/api/products/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isActive: makeActive }),
          })
        )
      );
      const succeeded = results.filter((r) => r.ok).length;
      if (succeeded > 0) {
        setData((prev) =>
          prev.map((p) => (selectedIds.has(p.id) ? { ...p, isActive: makeActive } : p))
        );
        setSelectedIds(new Set());
        toast.success(
          `${succeeded} ${succeeded === 1 ? 'piece' : 'pieces'} ${
            makeActive ? 'published live' : 'moved to draft'
          }`
        );
      } else {
        toast.error('Could not update selected products');
      }
    } catch (error) {
      console.error('Bulk update failed:', error);
      toast.error('Bulk visibility update failed');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleViewDetails = (product: Product) => {
    setCurrentImageIndex(0);
    setSelectedProduct(product);
    setDetailsDialogOpen(true);
  };

  const handleDeleteClick = (product: Product) => {
    setProductToDelete(product);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/products/${productToDelete.id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        const deletedName = productToDelete.name;
        const deletedId = productToDelete.id;
        setData((prev) => prev.filter((p) => p.id !== deletedId));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(deletedId);
          return next;
        });
        if (selectedProduct?.id === deletedId) {
          setDetailsDialogOpen(false);
          setSelectedProduct(null);
        }
        setDeleteDialogOpen(false);
        setProductToDelete(null);
        toast.success(`"${deletedName}" deleted from catalogue`);
      } else {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || 'Could not delete product');
      }
    } catch (error) {
      console.error('Error deleting product:', error);
      toast.error('An error occurred while deleting the product');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddStockClick = (product: Product) => {
    setProductToAddStock(product);
    setAddStockAmount('');
    setAddStockDialogOpen(true);
  };

  const handleAddStockConfirm = async () => {
    if (!productToAddStock || !addStockAmount) return;

    const amount = parseInt(addStockAmount, 10);
    if (Number.isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid positive number of units to add');
      return;
    }

    setUpdatingStock(true);
    try {
      const nextStock = productToAddStock.stockQuantity + amount;
      const response = await fetch(`/api/products/${productToAddStock.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stockQuantity: nextStock,
          isInStock: nextStock > 0,
        }),
      });

      if (response.ok) {
        const updatedProduct = await response.json();
        const finalStock = updatedProduct.stockQuantity ?? nextStock;
        setData((prev) =>
          prev.map((product) =>
            product.id === productToAddStock.id
              ? { ...product, stockQuantity: finalStock, isInStock: finalStock > 0 }
              : product
          )
        );
        if (selectedProduct?.id === productToAddStock.id) {
          setSelectedProduct((prev) =>
            prev ? { ...prev, stockQuantity: finalStock, isInStock: finalStock > 0 } : prev
          );
        }
        toast.success(`Added +${amount} units to "${productToAddStock.name}"`);
        setAddStockDialogOpen(false);
        setProductToAddStock(null);
        setAddStockAmount('');
      } else {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || 'Could not update stock');
      }
    } catch (error) {
      console.error('Error updating stock:', error);
      toast.error('An error occurred while updating stock');
    } finally {
      setUpdatingStock(false);
    }
  };

  const handleDuplicateProduct = async (product: Product) => {
    try {
      const response = await fetch(`/api/products/${product.id}/duplicate`, {
        method: 'POST',
      });
      if (response.ok) {
        const duplicatedProduct = await response.json();
        setData((prev) => [duplicatedProduct, ...prev]);
        toast.success(`Duplicated "${product.name}"`);
      } else {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || 'Could not duplicate product');
      }
    } catch (error) {
      console.error('Error duplicating product:', error);
      toast.error('An error occurred while duplicating the product');
    }
  };

  const getStorefrontHref = (product: Product) =>
    `/shopping/products/${product.slug || product.id}`;

  const renderStockPill = (product: Product) => {
    if (product.isPreorder) {
      return (
        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
          Pre-order
        </span>
      );
    }
    if (product.stockQuantity === 0) {
      return (
        <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200/80 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
          Out of stock
        </span>
      );
    }
    if (product.stockQuantity < 10) {
      return (
        <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
          {product.stockQuantity} left
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        {product.stockQuantity} in stock
      </span>
    );
  };

  if (loading) {
    return (
      <>
        <LoadingMarker />
        <SkeletonLoader />
      </>
    );
  }

  const filterOptions: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'active', label: 'Live', count: stats.active },
    { key: 'draft', label: 'Drafts', count: stats.drafts },
    { key: 'low', label: 'Low Stock', count: stats.lowStock },
    { key: 'out', label: 'Out of Stock', count: stats.outOfStock },
  ];

  const parsedAddAmount = parseInt(addStockAmount, 10);
  const previewNewStock =
    productToAddStock && !Number.isNaN(parsedAddAmount) && parsedAddAmount > 0
      ? productToAddStock.stockQuantity + parsedAddAmount
      : null;

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Studio Catalogue Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Studio Catalogue
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Products &amp; Inventory
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage your pieces, live storefront visibility, stock levels, and item performance.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => fetchProducts(true)}
              disabled={refreshing}
              aria-label="Refresh catalogue"
              title="Refresh catalogue"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            </button>
            <Link
              href="/dashboard/catalogue/products/add-product"
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all"
            >
              <Plus className="h-4 w-4" />
              <span>Add New Piece</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Sapphire Hero Card */}
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] transition-transform hover:-translate-y-0.5 cursor-pointer ${
            statusFilter === 'all' ? 'ring-2 ring-blue-400/50 ring-offset-2' : ''
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Total Catalogue
            </span>
            <Package className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {stats.total}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            {stats.active} live · {stats.drafts} draft
          </p>
        </button>

        {/* Live on Storefront */}
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'active'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Live Pieces
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Eye className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.active}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Visible to shoppers</p>
        </button>

        {/* Inventory Attention */}
        <button
          type="button"
          onClick={() =>
            setStatusFilter(
              stats.outOfStock > 0
                ? statusFilter === 'out'
                  ? 'all'
                  : 'out'
                : statusFilter === 'low'
                ? 'all'
                : 'low'
            )
          }
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'low' || statusFilter === 'out'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Stock Alerts
            </span>
            <span
              className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                stats.outOfStock > 0
                  ? 'bg-rose-50 text-rose-600'
                  : stats.lowStock > 0
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.outOfStock + stats.lowStock}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {stats.outOfStock} out · {stats.lowStock} low stock
          </p>
        </button>

        {/* Catalogue Traction */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Catalogue Traction
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalSold.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Sold · {stats.totalViews.toLocaleString()} views
          </p>
        </div>
      </section>

      {/* Main Catalogue Container */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_30px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
        {/* Command Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pieces, category, or collection..."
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

            {/* Sort & View Switcher */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative inline-flex items-center">
                <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="h-9 pl-8 pr-7 rounded-full bg-[#F8FAFC] border border-slate-200/90 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none cursor-pointer"
                >
                  <option value="newest">Newest first</option>
                  <option value="sold_desc">Most sold</option>
                  <option value="views_desc">Most viewed</option>
                  <option value="price_desc">Price: High → Low</option>
                  <option value="price_asc">Price: Low → High</option>
                  <option value="stock_asc">Stock: Low → High</option>
                </select>
              </div>

              <div
                role="group"
                aria-label="Catalogue view mode"
                className="inline-flex items-center rounded-full bg-[#F1F5F9] p-1 border border-slate-200/80"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-[#2563EB] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.55)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#2563EB] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.55)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Rack</span>
                </button>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                      : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bulk Action Strip */}
          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EFF6FF] border border-blue-200/80 px-4 py-2.5">
              <span className="text-xs font-semibold text-[#1D4ED8]">
                {selectedIds.size} {selectedIds.size === 1 ? 'piece' : 'pieces'} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => handleBulkVisibility(true)}
                  className="h-8 px-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  Publish Live
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => handleBulkVisibility(false)}
                  className="h-8 px-3.5 rounded-full bg-white hover:bg-slate-50 border border-blue-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  Move to Draft
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="h-8 px-3 rounded-full text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3.5">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <h2 className="font-serif text-lg text-slate-900">
              {data.length === 0 ? 'Your studio rack is empty' : 'No pieces match these filters'}
            </h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed">
              {data.length === 0
                ? 'Upload your first garment or accessory to start receiving views and orders.'
                : 'Try clearing your search query or switching to another stock filter.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              {data.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="h-9 px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Reset filters
                </button>
              )}
              <Link
                href="/dashboard/catalogue/products/add-product"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add New Piece</span>
              </Link>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* Lookbook Rack Grid View */
          <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {paginatedProducts.map((product) => {
              const displayPrice =
                product.isDiscountActive && product.effectivePrice !== undefined
                  ? product.effectivePrice
                  : product.price;
              const categoryName = product.categories?.[0]?.name || 'Uncategorized';

              return (
                <div
                  key={product.id}
                  className="group rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs hover:border-blue-300/80 hover:shadow-[0_14px_30px_-16px_rgba(37,99,235,0.28)] transition-all duration-300 flex flex-col"
                >
                  <div className="relative aspect-[4/5] bg-slate-100 overflow-hidden">
                    <Image
                      src={product.images[0] || '/placeholder-product.jpg'}
                      alt={product.name}
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* Top Left Badges */}
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-md border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-800 shadow-2xs">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            product.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {product.isActive ? 'Live' : 'Draft'}
                      </span>
                      {product.isDiscountActive && (
                        <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-semibold text-white shadow-2xs">
                          Sale
                        </span>
                      )}
                    </div>

                    {/* Top Right Menu */}
                    <div className="absolute top-2.5 right-2.5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Actions for ${product.name}`}
                            className="h-8 w-8 rounded-full bg-white/95 backdrop-blur-md border border-slate-200/80 flex items-center justify-center text-slate-700 hover:text-[#2563EB] hover:border-blue-200 shadow-xs transition-colors cursor-pointer"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-48 p-1.5 rounded-xl border-slate-200 shadow-lg text-xs"
                        >
                          <DropdownMenuItem
                            onClick={() => handleViewDetails(product)}
                            className="rounded-lg cursor-pointer py-2"
                          >
                            <Eye className="mr-2 h-3.5 w-3.5 text-[#2563EB]" /> Inspect &amp; Stats
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleAddStockClick(product)}
                            className="rounded-lg cursor-pointer py-2"
                          >
                            <PackagePlus className="mr-2 h-3.5 w-3.5 text-slate-500" /> Restock
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild className="rounded-lg cursor-pointer py-2">
                            <Link href={`/dashboard/catalogue/products/edit/${product.id}`}>
                              <Edit className="mr-2 h-3.5 w-3.5 text-slate-500" /> Edit Piece
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild className="rounded-lg cursor-pointer py-2">
                            <Link
                              href={getStorefrontHref(product)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="mr-2 h-3.5 w-3.5 text-slate-500" /> View Live
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDuplicateProduct(product)}
                            className="rounded-lg cursor-pointer py-2"
                          >
                            <Copy className="mr-2 h-3.5 w-3.5 text-slate-500" /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator className="my-1" />
                          <DropdownMenuItem
                            onClick={() => handleDeleteClick(product)}
                            className="rounded-lg text-rose-600 focus:bg-rose-50 focus:text-rose-600 cursor-pointer py-2"
                          >
                            <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete Piece
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Hover Quick Bar */}
                    <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 flex items-center gap-1.5">
                      <Link
                        href={`/dashboard/catalogue/products/edit/${product.id}`}
                        className="flex-1 h-8 rounded-full bg-[#081226]/90 hover:bg-[#2563EB] backdrop-blur-md text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                      >
                        <Edit className="h-3 w-3" />
                        <span>Edit</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleViewDetails(product)}
                        className="h-8 px-3 rounded-full bg-white/95 hover:bg-white text-slate-800 text-[11px] font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        Stats
                      </button>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="p-3.5 flex flex-col flex-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB] truncate">
                      {categoryName}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleViewDetails(product)}
                      className="text-left font-semibold text-slate-900 text-xs sm:text-[13px] line-clamp-1 mt-0.5 hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      {product.name}
                    </button>

                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className="font-bold text-slate-900 text-sm tabular-nums">
                          {formatPrice(displayPrice)}
                        </span>
                        {product.isDiscountActive && displayPrice < product.price && (
                          <span className="text-[10px] text-slate-400 line-through tabular-nums">
                            {formatPrice(product.price)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-auto pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      {renderStockPill(product)}
                      <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                        {product.viewCount}v · {product.soldCount}s
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200/80 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pl-5 pr-2 w-10">
                    <Checkbox
                      checked={allPageSelected || (somePageSelected && 'indeterminate')}
                      onCheckedChange={(v) => toggleSelectAllPage(!!v)}
                      aria-label="Select all pieces on this page"
                      className="border-slate-300 data-[state=checked]:bg-[#2563EB] data-[state=checked]:border-[#2563EB]"
                    />
                  </th>
                  <th className="py-3 px-3">Piece</th>
                  <th className="py-3 px-3">Price</th>
                  <th className="py-3 px-3">Inventory</th>
                  <th className="py-3 px-3">Traction</th>
                  <th className="py-3 px-3">Visibility</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedProducts.map((product) => {
                  const isSelected = selectedIds.has(product.id);
                  const displayPrice =
                    product.isDiscountActive && product.effectivePrice !== undefined
                      ? product.effectivePrice
                      : product.price;
                  const stockPercent = Math.min((product.stockQuantity / 30) * 100, 100);

                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]/90'
                      }`}
                    >
                      <td className="py-3 pl-5 pr-2">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(v) => toggleSelectOne(product.id, !!v)}
                          aria-label={`Select ${product.name}`}
                          className="border-slate-300 data-[state=checked]:bg-[#2563EB] data-[state=checked]:border-[#2563EB]"
                        />
                      </td>

                      {/* Piece */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleViewDetails(product)}
                            className="relative h-12 w-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 cursor-pointer group"
                          >
                            <Image
                              src={product.images[0] || '/placeholder-product.jpg'}
                              alt={product.name}
                              fill
                              sizes="40px"
                              className="object-cover group-hover:scale-105 transition-transform"
                            />
                          </button>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => handleViewDetails(product)}
                              className="text-left font-semibold text-slate-900 text-xs sm:text-[13px] hover:text-[#2563EB] transition-colors truncate block max-w-[220px] sm:max-w-[260px] cursor-pointer"
                            >
                              {product.name}
                            </button>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
                                {product.categories?.[0]?.name || 'Uncategorized'}
                              </span>
                              {product.isDiscountActive && (
                                <span className="rounded-full bg-[#EFF6FF] border border-blue-200 px-1.5 py-0 text-[9px] font-semibold text-[#1D4ED8]">
                                  Sale
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Price */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-xs sm:text-[13px] font-bold text-slate-900 tabular-nums">
                          {formatPrice(displayPrice)}
                        </p>
                        {product.isDiscountActive && displayPrice < product.price && (
                          <p className="text-[10px] text-slate-400 line-through tabular-nums">
                            {formatPrice(product.price)}
                          </p>
                        )}
                      </td>

                      {/* Inventory */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24">
                            <div className="flex items-center justify-between mb-1">
                              {renderStockPill(product)}
                            </div>
                            {!product.isPreorder && (
                              <div className="h-1 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    product.stockQuantity >= 10
                                      ? 'bg-emerald-500'
                                      : product.stockQuantity > 0
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${stockPercent}%` }}
                                />
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddStockClick(product)}
                            title="Add stock"
                            aria-label={`Add stock to ${product.name}`}
                            className="h-7 w-7 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-500 hover:text-[#2563EB] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Traction */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-900 tabular-nums">
                          {product.soldCount} sold
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {product.viewCount} views · {product._count.wishlistItems} saved
                        </p>
                      </td>

                      {/* Visibility */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={product.isActive}
                            onCheckedChange={() => toggleProductActive(product)}
                            className="scale-90 data-[state=checked]:bg-[#2563EB]"
                          />
                          <span
                            className={`text-[11px] font-semibold ${
                              product.isActive ? 'text-[#1D4ED8]' : 'text-slate-400'
                            }`}
                          >
                            {product.isActive ? 'Live' : 'Draft'}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/dashboard/catalogue/products/edit/${product.id}`}
                            title="Edit piece"
                            className="inline-flex items-center justify-center h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors"
                          >
                            Edit
                          </Link>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`More actions for ${product.name}`}
                                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-48 p-1.5 rounded-xl border-slate-200 shadow-lg text-xs"
                            >
                              <DropdownMenuLabel className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                                Piece Actions
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator className="my-1" />
                              <DropdownMenuItem
                                onClick={() => handleViewDetails(product)}
                                className="rounded-lg cursor-pointer py-2"
                              >
                                <Eye className="mr-2 h-3.5 w-3.5 text-[#2563EB]" />
                                <span>Inspect &amp; Stats</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleAddStockClick(product)}
                                className="rounded-lg cursor-pointer py-2"
                              >
                                <PackagePlus className="mr-2 h-3.5 w-3.5 text-slate-500" />
                                <span>Restock Units</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild className="rounded-lg cursor-pointer py-2">
                                <Link
                                  href={getStorefrontHref(product)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="mr-2 h-3.5 w-3.5 text-slate-500" />
                                  <span>View on Storefront</span>
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleDuplicateProduct(product)}
                                className="rounded-lg cursor-pointer py-2"
                              >
                                <Copy className="mr-2 h-3.5 w-3.5 text-slate-500" />
                                <span>Duplicate Piece</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="my-1" />
                              <DropdownMenuItem
                                onClick={() => handleDeleteClick(product)}
                                className="rounded-lg text-rose-600 focus:bg-rose-50 focus:text-rose-600 cursor-pointer py-2"
                              >
                                <Trash2 className="mr-2 h-3.5 w-3.5" />
                                <span>Delete Piece</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {filteredProducts.length > 0 && (
          <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-[#F8FAFC]/60 flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <p className="text-xs text-slate-500">
              Showing{' '}
              <span className="font-semibold text-slate-800">
                {safePageIndex * PAGE_SIZE + 1}–
                {Math.min((safePageIndex + 1) * PAGE_SIZE, filteredProducts.length)}
              </span>{' '}
              of <span className="font-semibold text-slate-800">{filteredProducts.length}</span>{' '}
              {filteredProducts.length === 1 ? 'piece' : 'pieces'}
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                disabled={safePageIndex === 0}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2.5 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                {safePageIndex + 1} / {pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
                disabled={safePageIndex >= pageCount - 1}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Product Inspector & Stats Dialog */}
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border-slate-200 p-0 bg-white">
          {selectedProduct && (
            <div>
              {/* Sapphire Header Strip */}
              <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-400/25 blur-2xl"
                />
                <DialogHeader className="relative z-10 text-left space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-sky-100">
                      {selectedProduct.isActive ? 'Live on Storefront' : 'Draft'}
                    </span>
                    {selectedProduct.categories?.map((cat, idx) => (
                      <span
                        key={`${cat.name}-${idx}`}
                        className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-sky-100"
                      >
                        {cat.name}
                      </span>
                    ))}
                  </div>
                  <DialogTitle className="font-serif text-xl sm:text-2xl font-normal text-white">
                    {selectedProduct.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-sky-100/80">
                    Listed {new Date(selectedProduct.createdAt).toLocaleDateString('en-GH', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </DialogDescription>
                </DialogHeader>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                  {/* Portrait Gallery */}
                  <div className="sm:col-span-5 space-y-2.5">
                    {selectedProduct.images?.length > 0 ? (
                      <>
                        <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80">
                          <Image
                            src={selectedProduct.images[currentImageIndex]}
                            alt={selectedProduct.name}
                            fill
                            sizes="280px"
                            className="object-cover"
                          />
                          {selectedProduct.images.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => setCurrentImageIndex((i) => Math.max(0, i - 1))}
                                disabled={currentImageIndex === 0}
                                aria-label="Previous image"
                                className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-slate-800 shadow-sm disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronLeft className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCurrentImageIndex((i) =>
                                    Math.min(selectedProduct.images.length - 1, i + 1)
                                  )
                                }
                                disabled={currentImageIndex === selectedProduct.images.length - 1}
                                aria-label="Next image"
                                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-slate-800 shadow-sm disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronRight className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-[#081226]/75 px-2.5 py-0.5 font-mono text-[10px] text-white">
                            {currentImageIndex + 1} / {selectedProduct.images.length}
                          </span>
                        </div>

                        {selectedProduct.images.length > 1 && (
                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {selectedProduct.images.map((img, idx) => (
                              <button
                                key={`${img}-${idx}`}
                                type="button"
                                onClick={() => setCurrentImageIndex(idx)}
                                className={`relative h-12 w-10 rounded-lg overflow-hidden shrink-0 cursor-pointer transition-all ${
                                  idx === currentImageIndex
                                    ? 'ring-2 ring-[#2563EB] ring-offset-1'
                                    : 'opacity-60 hover:opacity-100'
                                }`}
                              >
                                <Image
                                  src={img}
                                  alt={`${selectedProduct.name} ${idx + 1}`}
                                  fill
                                  sizes="40px"
                                  className="object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="aspect-[4/5] w-full rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                        No images uploaded
                      </div>
                    )}
                  </div>

                  {/* Price & Performance */}
                  <div className="sm:col-span-7 space-y-4">
                    <div className="rounded-2xl border border-blue-100 bg-[#EFF6FF]/60 p-4 flex items-center justify-between">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#2563EB]">
                          Listing Price
                        </p>
                        <p className="text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">
                          {formatPrice(
                            selectedProduct.isDiscountActive &&
                              selectedProduct.effectivePrice !== undefined
                              ? selectedProduct.effectivePrice
                              : selectedProduct.price
                          )}
                        </p>
                        {selectedProduct.isDiscountActive &&
                          selectedProduct.effectivePrice !== undefined &&
                          selectedProduct.effectivePrice < selectedProduct.price && (
                            <p className="text-xs text-slate-400 line-through">
                              {formatPrice(selectedProduct.price)}
                            </p>
                          )}
                      </div>
                      <div className="text-right">
                        {renderStockPill(selectedProduct)}
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          {selectedProduct.viewCount > 0
                            ? `${Math.min(
                                (selectedProduct.soldCount / selectedProduct.viewCount) * 100,
                                100
                              ).toFixed(1)}% view-to-sale`
                            : 'No views yet'}
                        </p>
                      </div>
                    </div>

                    {/* 4-Tile Engagement Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="font-mono text-[10px] uppercase">Views</span>
                          <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                        </div>
                        <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                          {selectedProduct.viewCount.toLocaleString()}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="font-mono text-[10px] uppercase">Sold</span>
                          <ShoppingBag className="h-3.5 w-3.5 text-[#2563EB]" />
                        </div>
                        <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                          {selectedProduct.soldCount.toLocaleString()}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="font-mono text-[10px] uppercase">Wishlists</span>
                          <Heart className="h-3.5 w-3.5 text-[#2563EB]" />
                        </div>
                        <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                          {selectedProduct._count.wishlistItems}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="font-mono text-[10px] uppercase">Reviews</span>
                          <MessageCircle className="h-3.5 w-3.5 text-[#2563EB]" />
                        </div>
                        <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                          {selectedProduct._count.reviews}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between">
                        <span className="text-slate-500">In Shopper Bags</span>
                        <span className="font-mono font-bold text-slate-900">
                          {selectedProduct._count.cartItems}
                        </span>
                      </div>
                      <div className="rounded-xl border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between">
                        <span className="text-slate-500">Order Lines</span>
                        <span className="font-mono font-bold text-slate-900">
                          {selectedProduct._count.orderItems}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                  <Link
                    href={getStorefrontHref(selectedProduct)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View Live Page</span>
                  </Link>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddStockClick(selectedProduct)}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-blue-200 bg-[#EFF6FF] hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      <span>Restock</span>
                    </button>
                    <Link
                      href={`/dashboard/catalogue/products/edit/${selectedProduct.id}`}
                      className="inline-flex items-center gap-1.5 h-9 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors"
                    >
                      <Edit className="h-3.5 w-3.5" />
                      <span>Edit Piece</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Quick Restock Dialog */}
      <Dialog open={addStockDialogOpen} onOpenChange={setAddStockDialogOpen}>
        <DialogContent className="sm:max-w-sm rounded-3xl border-slate-200 p-0 overflow-hidden bg-white">
          <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white">
            <DialogHeader className="text-left space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-sky-200">
                Inventory Restock
              </p>
              <DialogTitle className="font-serif text-xl font-normal text-white">
                Add Stock Units
              </DialogTitle>
              <DialogDescription className="text-xs text-sky-100/85 truncate">
                {productToAddStock?.name} · Currently {productToAddStock?.stockQuantity ?? 0} units
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              {[5, 10, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAddStockAmount(String(preset))}
                  className={`flex-1 h-9 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    addStockAmount === String(preset)
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-blue-200'
                  }`}
                >
                  +{preset}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="stockAmount"
                className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 mb-1.5"
              >
                Units to Add
              </label>
              <input
                id="stockAmount"
                type="number"
                min="1"
                value={addStockAmount}
                onChange={(e) => setAddStockAmount(e.target.value)}
                placeholder="Enter unit quantity"
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-sm font-semibold text-slate-900"
              />
            </div>

            {previewNewStock !== null && productToAddStock && (
              <div className="rounded-xl bg-[#EFF6FF] border border-blue-100 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-600">Updated inventory</span>
                <span className="font-mono font-bold text-[#1D4ED8]">
                  {productToAddStock.stockQuantity} → {previewNewStock} units
                </span>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddStockDialogOpen(false)}
                className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingStock || !previewNewStock}
                onClick={handleAddStockConfirm}
                className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {updatingStock ? 'Saving…' : 'Confirm Restock'}
              </button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-sm rounded-3xl border-slate-200 p-6 bg-white">
          <DialogHeader className="text-left space-y-2">
            <div className="h-10 w-10 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
              <Trash2 className="h-4 w-4" />
            </div>
            <DialogTitle className="font-serif text-xl font-normal text-slate-900">
              Delete piece?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{productToDelete?.name}</span>? This
              removes it from your catalogue and storefront.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-3">
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleting}
              className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="flex-1 h-10 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete Piece'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
