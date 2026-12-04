'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { WishlistButton } from '@/components/ui/wishlist-button';
import { AddToCartButton } from '@/components/ui/add-to-cart-button';
import { Skeleton } from '@/components/ui/skeleton';

interface APIProduct {
  id: string;
  name: string;
  price: number;
  currency: string;
  images: string[];
  description: string | null;
  tags: string[];
  isTrendiZip: boolean;
  categories: { id: string; name: string }[];
  professional: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
    professionalProfile?: {
      businessName?: string;
      businessImage?: string;
      rating?: number;
      totalReviews?: number;
      slug?: string;
    };
  };
  _count: { wishlistItems: number; orderItems: number; reviews: number };
  isPreorder: boolean;
  averageRating: number;
}

function mapProduct(p: APIProduct) {
  const official = p.isTrendiZip || p.professional?.role === 'SUPER_ADMIN';
  const profile = p.professional?.professionalProfile;
  const sellerId = profile?.slug || p.professional?.id;
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    currency: p.currency || 'GHS',
    image: p.images?.[0] || '/placeholder.jpg',
    category: p.categories?.[0]?.name || 'Fashion',
    description: p.description || '',
    rating: p.averageRating || 0,
    reviews: p._count?.reviews || 0,
    badge: p.isPreorder ? 'Pre-order' : p.tags?.[0],
    seller: official
      ? 'TrendiZip'
      : profile?.businessName ||
        `${p.professional?.firstName || ''} ${p.professional?.lastName || ''}`.trim() ||
        'Seller',
    sellerImage: official ? '/logo3d.jpg' : profile?.businessImage || '/placeholder-avatar.jpg',
    sellerUrl: official ? '/' : sellerId ? `/tz/${sellerId}` : null,
    official,
  };
}

type Product = ReturnType<typeof mapProduct>;
const formatCount = (n: number) => String(n).padStart(2, '0');

export default function LuxuryShowcase({ initialProducts }: { initialProducts?: APIProduct[] }) {
  const [products, setProducts] = useState<Product[]>(() => initialProducts?.map(mapProduct) || []);
  const [loading, setLoading] = useState(!initialProducts?.length);
  const [error, setError] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [request, setRequest] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (initialProducts?.length) {
      setProducts(initialProducts.map(mapProduct));
      setLoading(false);
      setError(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    async function load() {
      try {
        const response = await fetch('/api/showcase-products', { signal: controller.signal });
        if (!response.ok) throw new Error('Failed to fetch showcase products');
        const data: APIProduct[] = await response.json();
        if (!controller.signal.aborted) setProducts(data.map(mapProduct));
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error('Error fetching showcase products:', err);
          setError(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [initialProducts, request]);

  const move = useCallback(
    (delta: number) => {
      if (products.length > 1) setCurrentIndex((i) => (i + delta + products.length) % products.length);
    },
    [products.length]
  );

  useEffect(() => {
    if (loading || !autoplay || hovered || focused || reducedMotion || products.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) move(1);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [loading, autoplay, hovered, focused, reducedMotion, products.length, move]);

  const index = products.length ? currentIndex % products.length : 0;
  const product = products[index];
  const previews = Array.from({ length: Math.min(products.length, 4) }, (_, offset) => {
    const i = (Math.floor(index / 4) * 4 + offset) % products.length;
    return { item: products[i], i };
  });

  // Next 2 items for the mini "Next Looks" cards on the right
  const nextLooks =
    products.length > 1
      ? [1, 2]
          .filter((offset) => offset < products.length)
          .map((offset) => {
            const i = (index + offset) % products.length;
            return { item: products[i], i };
          })
      : [];

  const manualMove = (delta: number) => {
    setAutoplay(false);
    move(delta);
  };
  const selectProduct = (i: number) => {
    setAutoplay(false);
    setCurrentIndex(i);
  };

  return (
    <section
      aria-label="TrendiZip fashion showcase"
      className="mx-auto w-full max-w-[1440px] px-3 pt-[64px] pb-3 sm:px-5 sm:pt-[70px] lg:px-8"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      {loading && <LoadingMarker />}

      {/* ── MAIN ROUNDED DARK WINE CAMPAIGN STAGE ── */}
      <div className="relative overflow-hidden rounded-[22px] bg-[#16060B] text-white shadow-[0_24px_55px_-25px_rgba(107,29,47,0.45)] sm:rounded-[26px]">
        {/* Atmospheric Radial Wine Glow & Watermark */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px] sm:rounded-[30px]">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 46% 45%, rgba(168, 42, 72, 0.72) 0%, rgba(92, 22, 40, 0.85) 36%, #1B070D 74%, #120408 100%)',
            }}
          />
          <div
            className="absolute inset-y-0 inset-x-[-10%] bg-gradient-to-b from-white/[0.08] via-white/[0.02] to-transparent"
            style={{ clipPath: 'polygon(20% 0%, 34% 0%, 62% 100%, 36% 100%)' }}
          />
          <div className="absolute right-[12%] top-1/2 -translate-y-1/2 font-black text-[130px] lg:text-[180px] leading-none tracking-tighter text-white/[0.03] select-none hidden lg:block">
            TZ
          </div>
        </div>

        <div className="relative z-10 grid min-w-0 grid-cols-1 lg:grid-cols-[auto_minmax(0,0.85fr)_minmax(0,1fr)_minmax(310px,0.95fr)] items-stretch">

          {/* ── 1. LEFT VERTICAL THUMBNAIL RAIL + VERTICAL TITLE ── */}
          <div className="hidden lg:flex items-center gap-2.5 border-r border-white/10 py-4 pl-4 pr-3">
            {products.length > 1 && !loading && (
              <nav aria-label="Choose a featured product" className="flex flex-col gap-2">
                {previews.map(({ item, i }) => {
                  const isActive = i === index;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => selectProduct(i)}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={`Show ${item.name}`}
                      title={item.name}
                      className="group flex flex-col items-start gap-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-300 rounded-md"
                    >
                      <span
                        className={`text-[8.5px] font-mono font-semibold tabular-nums ${
                          isActive ? 'text-rose-200' : 'text-white/45 group-hover:text-white/80'
                        }`}
                      >
                        {formatCount(i + 1)}
                      </span>
                      <span
                        className={`relative block h-9 w-9 overflow-hidden rounded-lg border transition-all ${
                          isActive
                            ? 'border-rose-300 ring-2 ring-rose-300/35 bg-white/15 scale-105'
                            : 'border-white/15 bg-white/5 opacity-70 group-hover:opacity-100 group-hover:border-white/50'
                        }`}
                      >
                        <Image src={item.image} alt="" fill sizes="36px" className="object-cover" />
                      </span>
                    </button>
                  );
                })}
              </nav>
            )}

            <div className="flex h-full flex-col items-center justify-between py-1">
              <span className="[writing-mode:vertical-rl] rotate-180 text-2xl font-black uppercase tracking-[-0.04em] text-white/90 leading-none">
                SHOWCASE
              </span>
              <span className="text-[8px] font-mono uppercase tracking-[0.2em] text-white/40 [writing-mode:vertical-rl] rotate-180">
                Accra · GH
              </span>
            </div>
          </div>

          {/* ── 2. EDITORIAL COPY + TRENDING AVATAR PILL ── */}
          <div className="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:py-5 lg:px-5">
            <div>
              <span className="text-[9.5px] font-mono font-semibold uppercase tracking-[0.22em] text-rose-300 block mb-1.5">
                New Arrivals
              </span>
              <h1 className="font-serif text-xl sm:text-2xl lg:text-[28px] font-normal leading-[1.08] tracking-tight text-white">
                Styles for{' '}
                <em className="italic text-rose-200">Every</em> Vibe
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-white/75 max-w-[240px]">
                Classic, bespoke, or contemporary — discover handcrafted pieces tailored to turn heads.
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <Link
                  href="/shopping"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#7F1D32] hover:bg-[#99243D] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md transition-all group"
                >
                  <span>Shop Now</span>
                  <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                    <ArrowRight size={10} />
                  </span>
                </Link>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors"
                >
                  <span>Discover</span>
                </Link>
              </div>
            </div>

            {/* Bottom-Left Trending Looks Avatar Cluster */}
            {products.length > 0 && !loading && (
              <div className="hidden sm:inline-flex items-center gap-2.5 self-start rounded-xl border border-white/15 bg-white/[0.06] backdrop-blur-md px-3 py-2">
                <div className="flex -space-x-2">
                  {previews.slice(0, 3).map(({ item, i }) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => selectProduct(i)}
                      aria-label={`Select ${item.name}`}
                      className="relative h-7 w-7 overflow-hidden rounded-full border-2 border-[#2D0A14] bg-white/10 hover:scale-110 transition-transform"
                    >
                      <Image src={item.image} alt="" fill sizes="28px" className="object-cover" />
                    </button>
                  ))}
                </div>
                <div className="leading-tight">
                  <p className="text-[10.5px] font-semibold text-white">Trending Looks</p>
                  <p className="text-[9.5px] text-rose-200/80">{products.length} curated pieces</p>
                </div>
              </div>
            )}
          </div>

          {/* ── 3. CENTER HERO PRODUCT SPOTLIGHT ── */}
          <div className="relative flex items-center justify-center px-4 py-3 lg:py-4">
            <div className="relative w-full max-w-[260px] sm:max-w-[290px] lg:max-w-none h-[210px] sm:h-[250px] lg:h-[300px] rounded-t-full rounded-b-[22px] overflow-hidden border border-white/20 bg-gradient-to-b from-[#6B1D2F]/55 via-[#3B0D19]/75 to-[#1A060C]/90 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.55)]">
              {/* Soft Floor Shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[10%] bottom-4 h-8 rounded-full bg-black/60 blur-xl"
              />

              {loading ? (
                <Skeleton className="absolute inset-4 rounded-t-full rounded-b-2xl bg-white/15" />
              ) : product ? (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.95, y: reducedMotion ? 0 : 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.97 }}
                    transition={{ duration: reducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="relative h-full w-full p-4 sm:p-5"
                  >
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      priority
                      sizes="(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 32vw"
                      className="object-contain drop-shadow-[0_22px_32px_rgba(10,2,5,0.65)]"
                    />
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="grid h-full place-items-center px-6 text-center text-xs text-rose-100/70">
                  More style is on the way.
                </div>
              )}

              {product && !loading && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 rounded-full border border-white/20 bg-black/45 px-3 py-1 text-[10px] font-mono font-medium tabular-nums text-white backdrop-blur-md">
                  {formatCount(index + 1)} / {formatCount(products.length)}
                </div>
              )}
            </div>
          </div>

          {/* ── 4. RIGHT INTERACTIVE PRODUCT PANEL ── */}
          <div className="flex min-w-0 flex-col justify-between gap-2.5 border-t border-white/10 bg-black/25 p-4 sm:p-5 lg:border-t-0 lg:border-l lg:rounded-r-[26px]">
            {loading ? (
              <div aria-busy="true" className="flex min-h-[260px] flex-col justify-center gap-3.5">
                <Skeleton className="h-5 w-24 bg-white/15 rounded-full" />
                <Skeleton className="h-8 w-36 bg-white/15" />
                <Skeleton className="h-6 w-4/5 bg-white/15" />
                <Skeleton className="h-11 w-full bg-white/15 rounded-full" />
              </div>
            ) : !product ? (
              <div className="flex min-h-[240px] flex-col justify-center gap-2">
                <h2 className="font-serif text-xl text-white">
                  {error ? 'Couldn’t load the drop.' : 'The next drop awaits.'}
                </h2>
                <p className="text-xs text-white/65">
                  {error ? 'Please try again.' : 'Featured pieces will appear here.'}
                </p>
                {error && (
                  <button
                    type="button"
                    onClick={() => setRequest((n) => n + 1)}
                    className="mt-2 self-start rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#6B1D2F]"
                  >
                    Try again
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="min-w-0" aria-live={autoplay && !reducedMotion ? 'off' : 'polite'}>
                  {/* Badge & Rating Row */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/35 bg-[#7F1D32]/50 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-rose-100">
                      {product.badge || 'New Arrival'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-white/85">
                      {product.rating > 0 ? (
                        <>
                          <Star size={12} className="fill-rose-300 text-rose-300" />
                          <span>{product.rating.toFixed(1)}</span>
                          <span className="text-[10px] text-white/50">({product.reviews})</span>
                        </>
                      ) : product.reviews ? (
                        `${product.reviews} reviews`
                      ) : (
                        <span className="text-[10px] uppercase tracking-wider text-rose-200/80">
                          {product.category}
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Price & Name */}
                  <motion.div
                    key={product.id}
                    initial={{ opacity: reducedMotion ? 1 : 0.45 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: reducedMotion ? 0 : 0.25 }}
                  >
                    <div className="text-2xl sm:text-[28px] font-bold tracking-tight text-white tabular-nums leading-none">
                      <span className="mr-1 text-xs font-medium text-rose-200">{product.currency}</span>
                      {product.price.toFixed(2)}
                    </div>
                    <h2
                      title={product.name}
                      className="mt-1.5 line-clamp-1 font-serif text-lg sm:text-xl text-white/95"
                    >
                      {product.name}
                    </h2>
                  </motion.div>

                  {/* Seller Info */}
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-white/25 bg-white/10">
                        <Image src={product.sellerImage} alt="" fill sizes="28px" className="object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{product.seller}</p>
                        <p className="text-[9.5px] text-white/55">
                          {product.official ? 'Official Store' : 'Verified Studio'}
                        </p>
                      </div>
                    </div>
                    {product.sellerUrl && (
                      <Link
                        href={product.sellerUrl}
                        className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-rose-200 hover:text-white transition-colors"
                      >
                        <span>Store</span>
                        <ArrowUpRight size={12} />
                      </Link>
                    )}
                  </div>

                  {/* Add to Cart + Wishlist Row */}
                  <div className="mt-3.5 flex items-center gap-2">
                    <div className="flex-1">
                      <AddToCartButton
                        key={product.id}
                        productId={product.id}
                        variant="primary"
                        className="!flex !min-h-10 !w-full !items-center !justify-center !gap-2 !rounded-full !border-0 !bg-white !px-4 !py-2 !text-xs !font-bold !text-[#6B1D2F] !shadow-md !transition-all hover:!bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      />
                    </div>
                    <WishlistButton
                      key={`wish-${product.id}`}
                      productId={product.id}
                      variant="inline"
                      size="sm"
                      className="!grid !h-10 !w-10 !shrink-0 !place-items-center !rounded-full !border !border-white/25 !bg-white/10 !text-white hover:!bg-[#7F1D32] hover:!border-rose-300/40 !transition-colors"
                    />
                  </div>

                  {/* 3 Feature Badges Row */}
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-center">
                    <div className="flex flex-col items-center gap-0.5">
                      <Sparkles size={12} className="text-rose-200" />
                      <span className="text-[9px] leading-tight text-white/75">Unique Designs</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <Award size={12} className="text-rose-200" />
                      <span className="text-[9px] leading-tight text-white/75">Tailored Quality</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <ShieldCheck size={12} className="text-rose-200" />
                      <span className="text-[9px] leading-tight text-white/75">Verified Makers</span>
                    </div>
                  </div>
                </div>

                {/* 2 Mini Next-Look Cards + Carousel Controls */}
                {products.length > 1 && (
                  <div className="space-y-2 border-t border-white/10 pt-2.5">
                    {nextLooks.length > 0 && (
                      <div className="hidden sm:grid grid-cols-2 gap-2">
                        {nextLooks.map(({ item, i }) => (
                          <button
                            type="button"
                            key={item.id}
                            onClick={() => selectProduct(i)}
                            className="group relative flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] p-1 text-left transition-all"
                          >
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md bg-white/10">
                              <Image src={item.image} alt="" fill sizes="32px" className="object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[10px] font-semibold text-white">{item.name}</p>
                              <p className="text-[9px] text-rose-200/80 tabular-nums">
                                {item.currency} {item.price.toFixed(0)}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      {/* Mobile Thumbnail Strip */}
                      <div className="flex items-center gap-1.5 lg:hidden">
                        {previews.map(({ item, i }) => (
                          <button
                            type="button"
                            key={item.id}
                            aria-label={`Show ${item.name}`}
                            aria-current={i === index ? 'true' : undefined}
                            onClick={() => selectProduct(i)}
                            className={`relative h-8 w-8 shrink-0 overflow-hidden rounded-md border ${
                              i === index ? 'border-rose-300 ring-1 ring-rose-300' : 'border-white/20 opacity-70'
                            }`}
                          >
                            <Image src={item.image} alt="" fill sizes="32px" className="object-cover" />
                          </button>
                        ))}
                      </div>

                      {/* Desktop Next Item Progress */}
                      <div className="hidden lg:flex flex-1 items-center gap-2 text-[9.5px] font-mono uppercase tracking-wider text-white/65">
                        <span className="shrink-0">Next Item</span>
                        <span className="h-px flex-1 bg-white/20 overflow-hidden">
                          <span
                            className="block h-full bg-rose-300 transition-all duration-300"
                            style={{ width: `${((index + 1) / products.length) * 100}%` }}
                          />
                        </span>
                        <span className="tabular-nums text-white/90">
                          {formatCount(index + 1)} / {formatCount(products.length)}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!!reducedMotion}
                          onClick={() => setAutoplay((a) => !a)}
                          aria-label={autoplay && !reducedMotion ? 'Pause slideshow' : 'Play slideshow'}
                          className="grid h-8 w-7 place-items-center rounded-full text-white/60 hover:text-white disabled:opacity-35"
                        >
                          {autoplay && !reducedMotion ? <Pause size={13} /> : <Play size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => manualMove(-1)}
                          aria-label="Previous product"
                          className="grid h-8 w-8 place-items-center rounded-full border border-white/25 text-white hover:bg-white/15 transition-colors"
                        >
                          <ChevronLeft size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => manualMove(1)}
                          aria-label="Next product"
                          className="grid h-8 w-8 place-items-center rounded-full bg-white text-[#6B1D2F] hover:bg-rose-50 transition-colors shadow-sm"
                        >
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
