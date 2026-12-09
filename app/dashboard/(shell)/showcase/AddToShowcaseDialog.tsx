'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Package, Plus, Search, X } from 'lucide-react';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface Product {
  id: string;
  name: string;
  price: number;
  currency: string;
  images: string[];
  categories: {
    name: string;
  }[];
  professional: {
    firstName: string;
    lastName: string;
    professionalProfile?: {
      businessName?: string;
    };
  };
  isActive: boolean;
  isInStock: boolean;
  isShowcaseApproved: boolean;
  isPreorder?: boolean;
}

interface AddToShowcaseDialogProps {
  onAdd: (productId: string) => void;
  userRole: string;
}

const formatPrice = (price: number, currency?: string) => {
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'GH₵';
  return `${sym} ${Number(price).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function AddToShowcaseDialog({ onAdd, userRole }: AddToShowcaseDialogProps) {
  const isProfessional = userRole === 'PROFESSIONAL';
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        dashboard: 'true',
        limit: '50',
      });
      if (search) {
        params.set('search', search);
      }

      const response = await fetch(`/api/products?${params}`);
      if (!response.ok) throw new Error('Failed to fetch products');

      const data = await response.json();
      const availableProducts = (data.products || []).filter(
        (p: Product) => p.isActive && p.isInStock && !p.isShowcaseApproved
      );
      setProducts(availableProducts);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (open) {
      fetchProducts();
    }
  }, [open, fetchProducts]);

  const handleAdd = async (productId: string) => {
    setAdding(productId);
    try {
      const response = await fetch('/api/showcase-products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId }),
      });

      if (!response.ok) throw new Error('Failed to add product to showcase');

      toast.success(
        isProfessional ? 'Showcase request submitted' : 'Product added to showcase'
      );
      onAdd(productId);
      setOpen(false);
    } catch {
      toast.error('Failed to add product to showcase');
    } finally {
      setAdding(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{isProfessional ? 'Request Showcase' : 'Add Product to Showcase'}</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[82vh] rounded-3xl border-slate-200 p-0 overflow-hidden flex flex-col">
        <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white shrink-0">
          <DialogHeader>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-200">
              Editorial Showcase
            </p>
            <DialogTitle className="font-serif text-xl text-white mt-0.5">
              {isProfessional ? 'Request Showcase Feature' : 'Add Product to Showcase'}
            </DialogTitle>
            <DialogDescription className="text-xs text-sky-100/85 mt-1">
              {isProfessional
                ? 'Choose an active, in-stock piece to submit for editorial review.'
                : 'Select an active, in-stock piece not already featured in the showcase.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-5 space-y-4 overflow-hidden flex flex-col flex-1">
          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search products by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F8FAFC] border border-slate-200/90 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="overflow-y-auto pr-1 space-y-2.5 flex-1">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <LoadingMarker />
              </div>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <span className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-2">
                  <Package className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-slate-800">
                  No eligible products found
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only live, in-stock pieces not yet in the showcase appear here.
                </p>
              </div>
            ) : (
              products.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] hover:border-blue-200 hover:bg-[#EFF6FF]/40 p-3.5 transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative h-16 w-14 rounded-xl overflow-hidden border border-slate-200/80 bg-white shrink-0">
                      <Image
                        src={product.images[0] || '/placeholder-product.jpg'}
                        alt={product.name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                          {product.name}
                        </h4>
                        {product.isPreorder && (
                          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2 py-0.5 text-[9px] font-semibold text-[#1D4ED8] shrink-0">
                            Pre-order
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        by{' '}
                        {product.professional.professionalProfile?.businessName ||
                          `${product.professional.firstName} ${product.professional.lastName}`}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {product.categories?.slice(0, 2).map((cat, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center rounded-full bg-white border border-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            {cat.name}
                          </span>
                        ))}
                        <span className="text-xs font-bold text-slate-900 tabular-nums ml-1">
                          {formatPrice(product.price, product.currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdd(product.id)}
                    disabled={adding === product.id}
                    className="h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-50 self-end sm:self-center shrink-0"
                  >
                    {adding === product.id
                      ? 'Processing…'
                      : isProfessional
                      ? 'Submit Request'
                      : 'Add to Showcase'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
