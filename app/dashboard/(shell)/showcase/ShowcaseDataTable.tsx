'use client';

import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Eye, Heart, MoreHorizontal, Package, ShoppingBag, Trash2 } from 'lucide-react';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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
      businessName?: string;
    };
  };
  submittedForShowcase: boolean;
  isShowcaseApproved: boolean;
  isPreorder?: boolean;
  submittedAt: string | null;
  approvedAt: string | null;
  showcaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  _count: {
    wishlistItems: number;
    orderItems: number;
    reviews: number;
  };
  averageRating: number;
}

interface ShowcaseDataTableProps {
  products: ShowcaseProduct[];
  onRemove: (productId: string) => void;
  loading: boolean;
  currentUserId?: string;
  userRole?: string;
}

const formatPrice = (price: number, currency?: string) => {
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'GH₵';
  return `${sym} ${Number(price).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function ShowcaseDataTable({
  products,
  onRemove,
  loading,
  currentUserId,
  userRole,
}: ShowcaseDataTableProps) {
  const [removing, setRemoving] = useState<string | null>(null);

  const handleRemove = async (productId: string) => {
    setRemoving(productId);
    try {
      const response = await fetch(`/api/showcase-products?productId=${productId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to remove product from showcase');

      toast.success('Product removed from showcase');
      onRemove(productId);
    } catch {
      toast.error('Failed to remove product from showcase');
    } finally {
      setRemoving(null);
    }
  };

  if (loading) {
    return (
      <>
        <LoadingMarker />
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 space-y-3 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.08)]">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-slate-50 animate-pulse" />
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_30px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-[#F8FAFC] border-b border-slate-100">
            <TableRow className="hover:bg-transparent border-none">
              <TableHead className="h-10 px-4 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Piece
              </TableHead>
              <TableHead className="h-10 px-4 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Studio
              </TableHead>
              <TableHead className="h-10 px-4 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Category
              </TableHead>
              <TableHead className="h-10 px-4 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Price
              </TableHead>
              <TableHead className="h-10 px-4 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Traction
              </TableHead>
              <TableHead className="h-10 px-4 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Status
              </TableHead>
              <TableHead className="h-10 px-4 w-[70px] font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-44 text-center">
                  <div className="flex flex-col items-center justify-center space-y-1.5">
                    <span className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-1">
                      <Package className="h-5 w-5" />
                    </span>
                    <p className="text-sm font-semibold text-slate-800">No products in showcase</p>
                    <p className="text-xs text-slate-500">
                      Add featured pieces to highlight them on the storefront.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => (
                <TableRow
                  key={product.id}
                  className="border-b border-slate-100 hover:bg-[#EFF6FF]/40 transition-colors"
                >
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-10 rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
                        <Image
                          src={product.images[0] || '/placeholder-product.jpg'}
                          alt={product.name}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-xs text-slate-900 truncate max-w-[200px]">
                            {product.name}
                          </span>
                          {product.isPreorder && (
                            <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2 py-0.5 text-[9px] font-semibold text-[#1D4ED8]">
                              Pre-order
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {product._count.reviews} reviews
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-700">
                        {product.professional.professionalProfile?.businessName ||
                          `${product.professional.firstName} ${product.professional.lastName}`}
                      </span>
                      {product.professional.id === currentUserId && (
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                          Owner
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      {product.categories?.[0]?.name || 'Uncategorized'}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3 font-bold text-xs text-slate-900 tabular-nums whitespace-nowrap">
                    {formatPrice(product.price, product.currency)}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span className="inline-flex items-center gap-1" title="Wishlists">
                        <Heart className="h-3.5 w-3.5 text-rose-500" />
                        {product._count.wishlistItems}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Orders">
                        <ShoppingBag className="h-3.5 w-3.5 text-[#2563EB]" />
                        {product._count.orderItems}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          product.showcaseStatus === 'APPROVED'
                            ? 'bg-emerald-50 border border-emerald-200/80 text-emerald-700'
                            : product.showcaseStatus === 'PENDING'
                            ? 'bg-amber-50 border border-amber-200/80 text-amber-700'
                            : 'bg-rose-50 border border-rose-200/80 text-rose-700'
                        }`}
                      >
                        {product.showcaseStatus}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {product.showcaseStatus === 'APPROVED' && product.approvedAt
                          ? new Date(product.approvedAt).toLocaleDateString()
                          : product.submittedAt
                          ? new Date(product.submittedAt).toLocaleDateString()
                          : '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for ${product.name}`}
                          className="h-8 w-8 rounded-full hover:bg-[#EFF6FF] text-slate-500 hover:text-[#2563EB] inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 rounded-2xl p-1.5">
                        <DropdownMenuItem
                          onClick={() => window.open(`/product/${product.id}`, '_blank')}
                          className="rounded-xl text-xs cursor-pointer"
                        >
                          <Eye className="mr-2 h-3.5 w-3.5" />
                          View Product
                        </DropdownMenuItem>
                        {(userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') && (
                          <DropdownMenuItem
                            onClick={() => handleRemove(product.id)}
                            disabled={removing === product.id}
                            className="rounded-xl text-xs text-rose-600 focus:text-rose-600 focus:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="mr-2 h-3.5 w-3.5" />
                            Remove from Showcase
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
