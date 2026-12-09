'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Scissors,
  ShieldCheck,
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
    image?: string | null;
    role: string;
    professionalProfile?: {
      businessName?: string;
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
    sellerImage: official ? '/logo3d.jpg' : p.professional?.image || '/placeholder-avatar.jpg',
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
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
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

  const handleStageMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (reducedMotion || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      stageRef.current.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
      stageRef.current.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
    },
    [reducedMotion]
  );

  const handleStageMouseLeave = useCallback(() => {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--spot-x', '48%');
    stageRef.current.style.setProperty('--spot-y', '40%');
  }, []);

  const index = products.length ? currentIndex % products.length : 0;
  const product = products[index];
  const prevIndex = products.length > 1 ? (index - 1 + products.length) % products.length : -1;
  const nextIndex = products.length > 1 ? (index + 1) % products.length : -1;
  const prevProduct = prevIndex >= 0 ? products[prevIndex] : null;
  const nextProduct = nextIndex >= 0 && nextIndex !== prevIndex ? products[nextIndex] : null;

  const previews = Array.from({ length: Math.min(products.length, 4) }, (_, offset) => {
    const i = (Math.floor(index / 4) * 4 + offset) % products.length;
    return { item: products[i], i };
  });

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

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) > 40) {
      manualMove(diff > 0 ? 1 : -1);
    }
  };

  return (
    <section
      aria-label="TrendiZip fashion showcase"
      className="mx-auto w-full max-w-[1440px] px-3 pt-[64px] pb-4 sm:px-5 sm:pt-[70px] lg:px-8"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        handleStageMouseLeave();
      }}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      {loading && <LoadingMarker />}

      {/* ── MAIN ROUNDED VELVET WINE CAMPAIGN STAGE ── */}
      <div
        ref={stageRef}
        onMouseMove={handleStageMouseMove}
        style={
          {
            '--spot-x': '48%',
            '--spot-y': '40%',
          } as React.CSSProperties
        }
        className="relative overflow-hidden rounded-[24px] border border-white/15 bg-[#120408] text-white shadow-[0_30px_70px_-24px_rgba(107,29,47,0.58),inset_0_1px_0_rgba(255,255,255,0.22)] sm:rounded-[28px]"
      >
        {/* ── MULTI-LAYER VOLUMETRIC LIGHTING & ATMOSPHERE ── */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px] sm:rounded-[28px]"
        >
          {/* Base Velvet Wine Gradient */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 85% at 48% 42%, rgba(168, 42, 72, 0.72) 0%, rgba(107, 29, 47, 0.78) 32%, rgba(36, 9, 17, 0.94) 68%, #100307 100%)',
            }}
          />

          {/* Cursor-Reactive Soft Studio Glow */}
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{
              background:
                'radial-gradient(520px circle at var(--spot-x) var(--spot-y), rgba(253, 164, 175, 0.20), rgba(168, 42, 72, 0.14) 38%, transparent 72%)',
            }}
          />

          {/* Primary Slanted Overhead Key Spotlight Beam */}
          <div
            className="absolute -top-12 left-[18%] h-[130%] w-[52%] opacity-80 blur-2xl"
            style={{
              background:
                'linear-gradient(162deg, rgba(255, 228, 232, 0.22) 0%, rgba(244, 114, 142, 0.12) 38%, transparent 74%)',
              clipPath: 'polygon(18% 0%, 44% 0%, 84% 100%, 34% 100%)',
            }}
          />

          {/* Secondary Rim-Light Beam from Top-Right */}
          <div
            className="absolute -top-10 right-[14%] h-[115%] w-[36%] opacity-55 blur-2xl"
            style={{
              background:
                'linear-gradient(205deg, rgba(255, 241, 242, 0.16) 0%, rgba(168, 42, 72, 0.10) 45%, transparent 75%)',
              clipPath: 'polygon(52% 0%, 74% 0%, 42% 100%, 8% 100%)',
            }}
          />

          {/* Subtle Studio Micro-Dot Grid Texture */}
          <div
            className="absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255, 228, 232, 0.55) 0.75px, transparent 0.75px)',
              backgroundSize: '18px 18px',
              maskImage: 'radial-gradient(ellipse 75% 75% at 50% 45%, black 20%, transparent 80%)',
              WebkitMaskImage: 'radial-gradient(ellipse 75% 75% at 50% 45%, black 20%, transparent 80%)',
            }}
          />

          {/* Top Edge Specular Rim Light */}
          <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-rose-200/50 to-transparent" />

          {/* Oversized Translucent Editorial Watermark (Overlapped by Hero Arch) */}
          <div className="hidden lg:flex pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 items-center justify-center select-none">
            <span className="font-serif text-[145px] xl:text-[185px] font-normal italic leading-none tracking-tight text-white/[0.045]">
              {product ? formatCount(index + 1) : 'TZ'}
            </span>
          </div>
          <div className="hidden lg:block pointer-events-none absolute right-[28%] bottom-2 font-black text-[92px] xl:text-[112px] leading-none tracking-[-0.06em] text-white/[0.03] select-none">
            TRENDIZIP
          </div>
        </div>

        {/* ── MOBILE COMPACT LUXURY HERO (< lg) ── */}
        <div className="relative z-10 flex flex-col gap-3 p-3.5 sm:p-4 lg:hidden">
          {/* Row 1: Compact Editorial Header */}
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[9px] font-mono font-semibold uppercase tracking-[0.18em] text-rose-200/90">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-300 shadow-[0_0_8px_rgba(253,164,175,0.95)]" />
                <span>Featured Drop</span>
              </div>
              <h2 className="mt-0.5 font-serif text-[22px] sm:text-2xl font-normal leading-tight tracking-tight text-white">
                Styles for{' '}
                <em className="italic text-transparent bg-clip-text bg-gradient-to-r from-rose-100 via-rose-200 to-white">
                  Every
                </em>{' '}
                Vibe
              </h2>
            </div>
            <Link
              href="/shopping"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition-colors"
            >
              <span>Shop All</span>
              <ArrowRight size={11} />
            </Link>
          </div>

          {/* Row 2: Swipeable Spotlight Product Stage (~255px tall) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative h-[250px] sm:h-[290px] w-full overflow-hidden rounded-[20px] border border-white/20 bg-gradient-to-b from-[#6B1D2F]/55 via-[#2B0913]/85 to-[#120307] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.7)]"
          >
            {/* Soft Studio Overhead Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 left-1/2 h-[65%] w-[80%] -translate-x-1/2 opacity-70 blur-2xl"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 0%, rgba(255, 228, 232, 0.32) 0%, rgba(244, 114, 142, 0.14) 50%, transparent 80%)',
              }}
            />

            {loading ? (
              <Skeleton className="absolute inset-0 bg-white/10" />
            ) : product ? (
              <>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`mobile-${product.id}`}
                    initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.98 }}
                    transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="relative h-full w-full p-3 pb-16"
                  >
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      priority
                      sizes="(max-width: 640px) 92vw, 600px"
                      className="object-contain object-center drop-shadow-[0_18px_28px_rgba(0,0,0,0.7)]"
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Bottom Gradient Scrim for Crisp Text Legibility */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0D0205] via-[#0D0205]/80 to-transparent"
                />

                {/* Top Overlay: Badge + Wishlist */}
                <div className="absolute inset-x-2.5 top-2.5 z-20 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#1B060C]/75 px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-rose-100 backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-300" />
                    <span className="max-w-[120px] truncate">{product.badge || product.category}</span>
                  </span>
                  <WishlistButton
                    key={`m-wish-${product.id}`}
                    productId={product.id}
                    variant="inline"
                    size="sm"
                    className="!grid !h-8 !w-8 !shrink-0 !place-items-center !rounded-full !border !border-white/25 !bg-[#1B060C]/70 !text-white backdrop-blur-md hover:!bg-[#7F1D32]"
                  />
                </div>

                {/* Left / Right Tap Chevrons */}
                {products.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => manualMove(-1)}
                      aria-label="Previous product"
                      className="absolute left-2 top-1/2 -translate-y-1/2 z-20 grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md active:scale-95"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => manualMove(1)}
                      aria-label="Next product"
                      className="absolute right-2 top-1/2 -translate-y-1/2 z-20 grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md active:scale-95"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}

                {/* Bottom Product Info Overlay */}
                <div className="absolute inset-x-3 bottom-2.5 z-20 flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-rose-200/90">
                      <span className="relative h-4 w-4 shrink-0 overflow-hidden rounded-full border border-white/30 bg-white/10">
                        <Image src={product.sellerImage} alt="" fill sizes="16px" className="object-cover" />
                      </span>
                      <span className="truncate font-medium">{product.seller}</span>
                      {product.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-white/90 shrink-0">
                          <Star size={9} className="fill-rose-300 text-rose-300" />
                          {product.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 truncate font-serif text-base sm:text-lg text-white">
                      {product.name}
                    </h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-lg sm:text-xl font-bold tracking-tight text-white tabular-nums leading-none">
                      <span className="mr-0.5 text-[10px] font-medium text-rose-200">
                        {product.currency}
                      </span>
                      {product.price.toFixed(0)}
                    </div>
                    <span className="text-[9px] font-mono text-white/55 tabular-nums">
                      {formatCount(index + 1)}/{formatCount(products.length)}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid h-full place-items-center px-6 text-center text-xs text-rose-100/75">
                {error ? (
                  <button
                    type="button"
                    onClick={() => setRequest((n) => n + 1)}
                    className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#6B1D2F]"
                  >
                    Try again
                  </button>
                ) : (
                  'Featured pieces will appear here.'
                )}
              </div>
            )}
          </div>

          {/* Row 3: Compact Primary CTA + Thumbnail Rail */}
          {product && !loading && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <AddToCartButton
                    key={`m-cart-${product.id}`}
                    productId={product.id}
                    variant="primary"
                    className="!flex !min-h-10 !w-full !items-center !justify-center !gap-2 !rounded-full !border-0 !bg-white !px-4 !py-2 !text-xs !font-bold !text-[#6B1D2F] !shadow-[0_10px_24px_-8px_rgba(255,255,255,0.4)]"
                  />
                </div>
                {product.sellerUrl ? (
                  <Link
                    href={product.sellerUrl}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/[0.08] px-3.5 text-xs font-semibold text-white backdrop-blur-md"
                  >
                    <span>Store</span>
                    <ArrowUpRight size={13} />
                  </Link>
                ) : (
                  <Link
                    href="/discover"
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/[0.08] px-3.5 text-xs font-semibold text-white backdrop-blur-md"
                  >
                    <span>Discover</span>
                  </Link>
                )}
              </div>

              {/* Sleek Thumbnail Strip + Progress */}
              {products.length > 1 && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {previews.map(({ item, i }) => (
                      <button
                        type="button"
                        key={`m-thumb-${item.id}`}
                        aria-label={`Show ${item.name}`}
                        aria-current={i === index ? 'true' : undefined}
                        onClick={() => selectProduct(i)}
                        className={`relative h-8 w-8 shrink-0 overflow-hidden rounded-lg border transition-all ${
                          i === index
                            ? 'border-rose-300 ring-1 ring-rose-300/60 scale-105 opacity-100'
                            : 'border-white/15 opacity-55'
                        }`}
                      >
                        <Image src={item.image} alt="" fill sizes="32px" className="object-cover" />
                      </button>
                    ))}
                  </div>
                  <Link
                    href="/discover"
                    className="text-[11px] font-medium text-rose-200/85 hover:text-white shrink-0"
                  >
                    Explore looks →
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── MAIN DESKTOP CONTENT GRID (lg+) ── */}
        <div className="relative z-10 hidden lg:grid min-w-0 lg:grid-cols-[auto_minmax(0,0.82fr)_minmax(0,1.08fr)_minmax(300px,0.92fr)] items-stretch">
          {/* ── 1. LEFT VERTICAL THUMBNAIL RAIL + VERTICAL TITLE ── */}
          <div className="hidden lg:flex items-center gap-2.5 py-5 pl-4 pr-2">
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
                      className="group relative flex flex-col items-start gap-0.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-300"
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-2.5 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-rose-300 shadow-[0_0_10px_rgba(253,164,175,0.9)]"
                        />
                      )}
                      <span
                        className={`text-[8.5px] font-mono font-semibold tabular-nums transition-colors ${
                          isActive ? 'text-rose-200' : 'text-white/40 group-hover:text-white/80'
                        }`}
                      >
                        {formatCount(i + 1)}
                      </span>
                      <span
                        className={`relative block h-9 w-9 overflow-hidden rounded-lg border transition-all duration-300 ${
                          isActive
                            ? 'border-rose-200 ring-2 ring-rose-300/35 bg-white/15 scale-105 shadow-[0_6px_18px_rgba(244,114,142,0.35)]'
                            : 'border-white/15 bg-white/5 opacity-65 group-hover:opacity-100 group-hover:border-white/45 group-hover:scale-105'
                        }`}
                      >
                        <Image src={item.image} alt="" fill sizes="36px" className="object-cover" />
                      </span>
                    </button>
                  );
                })}
              </nav>
            )}

            <div className="flex h-full flex-col items-center justify-between border-r border-white/10 py-1 pr-2.5">
              <span className="[writing-mode:vertical-rl] rotate-180 text-xl font-black uppercase tracking-[-0.03em] text-white/85 leading-none">
                SHOWCASE
              </span>
              <span className="h-10 w-px bg-gradient-to-b from-transparent via-rose-300/45 to-transparent" />
              <span className="text-[8px] font-mono uppercase tracking-[0.22em] text-rose-200/55 [writing-mode:vertical-rl] rotate-180">
                Accra · GH
              </span>
            </div>
          </div>

          {/* ── 2. EDITORIAL COPY + OVERLAPPING TRENDING CLUSTER ── */}
          <div className="relative z-20 flex flex-col justify-between gap-4 p-4 sm:p-5 lg:py-6 lg:pl-4 lg:pr-0">
            <div>
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-rose-200/20 bg-white/[0.06] px-2.5 py-0.5 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-300 shadow-[0_0_8px_rgba(253,164,175,0.95)]" />
                <span className="text-[9px] font-mono font-semibold uppercase tracking-[0.2em] text-rose-100">
                  New Arrivals
                </span>
              </div>

              <h1 className="font-serif text-2xl sm:text-[28px] lg:text-[32px] font-normal leading-[1.06] tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.4)]">
                Styles for{' '}
                <em className="italic text-transparent bg-clip-text bg-gradient-to-r from-rose-100 via-rose-200 to-white">
                  Every
                </em>{' '}
                Vibe
              </h1>

              <p className="mt-2.5 text-xs leading-relaxed text-white/75 max-w-[245px]">
                Classic, bespoke, or contemporary — discover handcrafted pieces tailored to turn heads.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href="/shopping"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-rose-50 px-4 py-1.5 text-xs font-bold text-[#6B1D2F] shadow-[0_10px_24px_-8px_rgba(255,255,255,0.45)] transition-all hover:-translate-y-0.5 group"
                >
                  <span>Shop Now</span>
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#6B1D2F] text-white transition-transform group-hover:translate-x-0.5">
                    <ArrowRight size={10} />
                  </span>
                </Link>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/[0.07] hover:bg-white/[0.15] px-3.5 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md transition-all hover:border-rose-200/40"
                >
                  <span>Discover</span>
                </Link>
              </div>
            </div>

            {/* Bottom-Left Glass Avatar Pill */}
            {products.length > 0 && !loading && (
              <div className="hidden sm:inline-flex items-center gap-2.5 self-start rounded-2xl border border-white/15 bg-white/[0.07] px-3 py-2 backdrop-blur-xl shadow-[0_12px_28px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)]">
                <div className="flex -space-x-2">
                  {previews.slice(0, 3).map(({ item, i }) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => selectProduct(i)}
                      aria-label={`Select ${item.name}`}
                      className="relative h-7 w-7 overflow-hidden rounded-full border-2 border-[#260711] bg-white/10 transition-transform hover:z-10 hover:scale-110"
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

          {/* ── 3. CENTER OVERLAPPING 3D HERO SPOTLIGHT STAGE ── */}
          <div className="relative flex items-center justify-center px-6 py-4 sm:py-5 lg:px-2 lg:py-5">
            {/* Ambient Breathing Halo Behind the Arch */}
            <motion.div
              aria-hidden="true"
              animate={
                reducedMotion
                  ? undefined
                  : {
                      scale: [1, 1.07, 1],
                      opacity: [0.55, 0.8, 0.55],
                    }
              }
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute h-[210px] w-[210px] sm:h-[250px] sm:w-[250px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(244, 114, 142, 0.42) 0%, rgba(127, 29, 50, 0.35) 55%, transparent 75%)',
              }}
            />

            {/* Fanned Overlapping Stage Wrapper */}
            <div className="relative flex w-full max-w-[270px] sm:max-w-[300px] lg:max-w-[320px] items-center justify-center">
              {/* Left Peeking Background Arch (Previous Look) */}
              {prevProduct && !loading && (
                <button
                  type="button"
                  onClick={() => selectProduct(prevIndex)}
                  aria-label={`Previous look: ${prevProduct.name}`}
                  className="group absolute -left-5 sm:-left-9 top-6 z-0 hidden sm:block h-[185px] w-[115px] lg:h-[215px] lg:w-[130px] -rotate-6 overflow-hidden rounded-t-full rounded-b-[18px] border border-white/15 bg-[#2A0913]/80 shadow-[0_18px_36px_rgba(0,0,0,0.55)] transition-all duration-300 hover:-translate-x-1.5 hover:-rotate-[8deg] hover:border-rose-200/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-300"
                >
                  <Image
                    src={prevProduct.image}
                    alt=""
                    fill
                    sizes="130px"
                    className="object-cover opacity-55 transition-all duration-300 group-hover:scale-105 group-hover:opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#16040A]/90 via-[#4A1121]/30 to-transparent" />
                </button>
              )}

              {/* Right Peeking Background Arch (Next Look) */}
              {nextProduct && !loading && (
                <button
                  type="button"
                  onClick={() => selectProduct(nextIndex)}
                  aria-label={`Next look: ${nextProduct.name}`}
                  className="group absolute -right-5 sm:-right-9 top-6 z-0 hidden sm:block h-[185px] w-[115px] lg:h-[215px] lg:w-[130px] rotate-6 overflow-hidden rounded-t-full rounded-b-[18px] border border-white/15 bg-[#2A0913]/80 shadow-[0_18px_36px_rgba(0,0,0,0.55)] transition-all duration-300 hover:translate-x-1.5 hover:rotate-[8deg] hover:border-rose-200/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-300"
                >
                  <Image
                    src={nextProduct.image}
                    alt=""
                    fill
                    sizes="130px"
                    className="object-cover opacity-55 transition-all duration-300 group-hover:scale-105 group-hover:opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#16040A]/90 via-[#4A1121]/30 to-transparent" />
                </button>
              )}

              {/* ── PRIMARY CENTER ARCH SPOTLIGHT ── */}
              <div className="relative z-10 w-[225px] sm:w-[245px] lg:w-[265px] h-[235px] sm:h-[270px] lg:h-[310px] rounded-t-full rounded-b-[24px] overflow-hidden border border-white/25 bg-gradient-to-b from-[#8A233C]/65 via-[#430E1C]/85 to-[#16050A]/95 shadow-[0_26px_55px_-14px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.35)]">
                {/* Internal Overhead Spotlight Cone */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-6 left-1/2 h-[75%] w-[85%] -translate-x-1/2 opacity-75 blur-xl"
                  style={{
                    background:
                      'radial-gradient(ellipse at 50% 0%, rgba(255, 232, 236, 0.35) 0%, rgba(244, 114, 142, 0.14) 48%, transparent 78%)',
                  }}
                />

                {/* Diagonal Glass Specular Sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.06] to-white/[0.14]"
                  style={{ clipPath: 'polygon(0 0, 100% 0, 100% 42%, 0 72%)' }}
                />

                {/* Pedestal Floor Glow & Contact Shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[14%] bottom-4 h-7 rounded-full bg-black/75 blur-lg"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[24%] bottom-3 h-2 rounded-full bg-rose-300/35 blur-md"
                />

                {loading ? (
                  <Skeleton className="absolute inset-4 rounded-t-full rounded-b-2xl bg-white/15" />
                ) : product ? (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={product.id}
                      initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.94, y: reducedMotion ? 0 : 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.96, y: reducedMotion ? 0 : -6 }}
                      transition={{ duration: reducedMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
                      className="relative h-full w-full p-4 sm:p-5"
                    >
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        priority
                        sizes="(max-width: 640px) 75vw, (max-width: 1024px) 40vw, 280px"
                        className="object-contain drop-shadow-[0_24px_34px_rgba(8,2,4,0.75)]"
                      />
                    </motion.div>
                  </AnimatePresence>
                ) : (
                  <div className="grid h-full place-items-center px-6 text-center text-xs text-rose-100/70">
                    More style is on the way.
                  </div>
                )}
              </div>

              {/* ── OVERLAPPING FLOATING GLASS ACCENTS ON THE ARCH ── */}
              {product && !loading && (
                <>
                  {/* Top-Left Overlapping Category/Drop Pill */}
                  <div className="pointer-events-none absolute -left-2 sm:-left-4 top-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#1E070E]/75 px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-rose-100 backdrop-blur-xl shadow-[0_10px_25px_rgba(0,0,0,0.45)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-300 shadow-[0_0_8px_rgba(253,164,175,0.9)]" />
                    <span className="max-w-[100px] truncate">{product.badge || product.category}</span>
                  </div>

                  {/* Bottom-Right Overlapping Rating / Maker Chip */}
                  <div className="pointer-events-none absolute -right-2 sm:-right-5 bottom-9 z-20 hidden sm:flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.12] px-2.5 py-1.5 backdrop-blur-xl shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.25)]">
                    <div className="relative h-5 w-5 overflow-hidden rounded-full border border-white/40 bg-white/10">
                      <Image src={product.sellerImage} alt="" fill sizes="20px" className="object-cover" />
                    </div>
                    <div className="leading-tight">
                      <p className="max-w-[84px] truncate text-[9.5px] font-semibold text-white">
                        {product.seller}
                      </p>
                      <p className="flex items-center gap-0.5 text-[8.5px] text-rose-200">
                        {product.rating > 0 ? (
                          <>
                            <Star size={8} className="fill-rose-300 text-rose-300" />
                            <span>{product.rating.toFixed(1)}</span>
                          </>
                        ) : (
                          <span>{product.official ? 'Official' : 'Atelier'}</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Bottom-Center Overlapping Slide Counter Pill */}
                  <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-20 rounded-full border border-white/25 bg-[#1B060C]/85 px-3 py-1 text-[10px] font-mono font-semibold tabular-nums text-white backdrop-blur-xl shadow-[0_8px_20px_rgba(0,0,0,0.55)]">
                    {formatCount(index + 1)} <span className="text-rose-300/70">/</span>{' '}
                    {formatCount(products.length)}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* ── 4. RIGHT FLOATING FROSTED-GLASS PRODUCT PANEL ── */}
          <div className="relative z-20 flex min-w-0 flex-col justify-between p-3 sm:p-4 lg:py-4 lg:pr-4 lg:pl-1">
            <div className="relative flex h-full min-w-0 flex-col justify-between gap-2.5 overflow-hidden rounded-[20px] border border-white/15 bg-gradient-to-b from-white/[0.09] via-white/[0.04] to-black/35 p-4 backdrop-blur-xl shadow-[0_20px_45px_-16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]">
              {/* Top Specular Hairline Inside Card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-rose-200/45 to-transparent"
              />

              {loading ? (
                <div aria-busy="true" className="flex min-h-[250px] flex-col justify-center gap-3.5">
                  <Skeleton className="h-5 w-24 rounded-full bg-white/15" />
                  <Skeleton className="h-8 w-36 bg-white/15" />
                  <Skeleton className="h-6 w-4/5 bg-white/15" />
                  <Skeleton className="h-11 w-full rounded-full bg-white/15" />
                </div>
              ) : !product ? (
                <div className="flex min-h-[230px] flex-col justify-center gap-2">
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
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/35 bg-[#7F1D32]/60 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-rose-100">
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
                      initial={{ opacity: reducedMotion ? 1 : 0.45, y: reducedMotion ? 0 : 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.25 }}
                    >
                      <div className="text-2xl sm:text-[27px] font-bold tracking-tight text-white tabular-nums leading-none">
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
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2">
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
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] px-2.5 py-1 text-[10.5px] font-semibold text-rose-100 hover:text-white transition-colors"
                        >
                          <span>Store</span>
                          <ArrowUpRight size={11} />
                        </Link>
                      )}
                    </div>

                    {/* Add to Cart + Wishlist Row */}
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex-1">
                        <AddToCartButton
                          key={product.id}
                          productId={product.id}
                          variant="primary"
                          className="!flex !min-h-10 !w-full !items-center !justify-center !gap-2 !rounded-full !border-0 !bg-white !px-4 !py-2 !text-xs !font-bold !text-[#6B1D2F] !shadow-[0_10px_24px_-8px_rgba(255,255,255,0.4)] !transition-all hover:!bg-rose-50 hover:!-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        />
                      </div>
                      <WishlistButton
                        key={`wish-${product.id}`}
                        productId={product.id}
                        variant="inline"
                        size="sm"
                        className="!grid !h-10 !w-10 !shrink-0 !place-items-center !rounded-full !border !border-white/25 !bg-white/10 !text-white hover:!bg-[#7F1D32] hover:!border-rose-300/50 !transition-all"
                      />
                    </div>

                    {/* 3 Feature Badges Row */}
                    <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2.5 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <Scissors size={11} className="text-rose-200" />
                        <span className="text-[9px] leading-tight text-white/75">Unique Designs</span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <Award size={11} className="text-rose-200" />
                        <span className="text-[9px] leading-tight text-white/75">Tailored Quality</span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <ShieldCheck size={11} className="text-rose-200" />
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
                              className="group relative flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.12] hover:border-rose-200/35 p-1.5 text-left transition-all hover:-translate-y-0.5"
                            >
                              <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-white/10">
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
                          <span className="shrink-0">Next</span>
                          <span className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/15">
                            <span
                              className="block h-full rounded-full bg-gradient-to-r from-rose-300 to-white transition-all duration-300"
                              style={{ width: `${((index + 1) / products.length) * 100}%` }}
                            />
                          </span>
                          <span className="tabular-nums text-white/90">
                            {formatCount(index + 1)}/{formatCount(products.length)}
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
                            className="grid h-8 w-8 place-items-center rounded-full bg-white text-[#6B1D2F] hover:bg-rose-50 transition-colors shadow-[0_6px_16px_-4px_rgba(255,255,255,0.45)]"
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
      </div>
    </section>
  );
}
