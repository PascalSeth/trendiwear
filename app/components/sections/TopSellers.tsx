"use client";

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

type TopSeller = {
  id: string;
  rank: number;
  name: string;
  profession: string;
  imageUrl: string;
  bgTone: string;
  totalSales: number;
  rating: number | null;
  slug: string;
};

interface RawProfessionalProfile {
  id: string;
  businessName?: string | null;
  businessImage?: string | null;
  actualSales?: number | null;
  completedOrders?: number | null;
  rating?: number | null;
  slug?: string | null;
  specialization?: { name: string } | null;
  user?: { firstName: string; lastName: string; profileImage?: string | null } | null;
}

const ARCH_BACKDROPS = [
  'bg-[#B8451B]', // Burnt Terracotta
  'bg-[#D4D5D3]', // Studio Stone Gray
  'bg-[#42A4AF]', // Editorial Teal
  'bg-[#E7A61A]', // Marigold Yellow
  'bg-[#E57397]', // Flamingo Rose
  'bg-[#6B1D2F]', // TrendiZip Wine
];

function KeyholeBadge({
  rank,
  name,
  profession,
  totalSales,
  rating,
}: {
  rank: number;
  name: string;
  profession: string;
  totalSales: number;
  rating: number | null;
}) {
  return (
    <div className="relative w-[120px] sm:w-[142px] text-center text-white select-none drop-shadow-[0_12px_28px_rgba(24,10,14,0.4)]">
      {/* Top Hollow Keyhole Cap (Zero Distortion) */}
      <svg
        viewBox="0 0 140 76"
        className="block w-full h-auto"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 0 76 L 0 70 A 70 70 0 0 1 140 70 L 140 76 Z M 70 16 A 23 23 0 1 0 70 62 A 23 23 0 1 0 70 16 Z"
          fill="rgba(107, 29, 47, 0.9)"
        />
        <path
          d="M 0.75 76 L 0.75 70 A 69.25 69.25 0 0 1 139.25 70 L 139.25 76"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.2"
          fill="none"
        />
      </svg>

      {/* Solid Frosted Wine Body Holding Rank & Studio Details */}
      <div className="bg-[#6B1D2F]/90 backdrop-blur-md border-x border-b border-white/45 rounded-b-2xl px-2.5 pt-0.5 pb-2.5 sm:pb-3">
        <span className="inline-block text-[9px] font-mono uppercase tracking-[0.18em] text-rose-100">
          #{rank} Top Studio
        </span>
        <h3 className="font-serif text-[13px] sm:text-sm font-medium text-white truncate leading-tight mt-0.5">
          {name}
        </h3>
        <p className="text-[9.5px] text-rose-100/85 truncate mt-0.5">
          {profession}
        </p>

        <div className="mt-1.5 pt-1.5 border-t border-white/20 flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-white">
          <span>{totalSales.toLocaleString()} sales</span>
          {rating ? (
            <>
              <span className="text-white/40">•</span>
              <span className="inline-flex items-center gap-0.5 text-amber-200">
                <Star size={9} className="fill-amber-200 text-amber-200" />
                {Number(rating).toFixed(1)}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TopSellers({ initialSellers }: { initialSellers?: RawProfessionalProfile[] }) {
  const [topSellers, setTopSellers] = useState<TopSeller[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const transformSellers = useCallback((data: RawProfessionalProfile[]) => {
    const sorted = data
      .slice()
      .sort((a, b) => {
        const aSales = a.actualSales ?? a.completedOrders ?? 0;
        const bSales = b.actualSales ?? b.completedOrders ?? 0;
        if (bSales !== aSales) return bSales - aSales;
        return (b.rating ?? 0) - (a.rating ?? 0);
      })
      .slice(0, 10);

    return sorted.map((prof, index) => ({
      id: prof.id,
      rank: index + 1,
      name: prof.businessName || `${prof.user?.firstName ?? ''} ${prof.user?.lastName ?? ''}`.trim() || 'TrendiZip Studio',
      profession: prof.specialization?.name || 'Fashion Designer',
      imageUrl: prof.businessImage || prof.user?.profileImage || 'https://images.pexels.com/photos/3760854/pexels-photo-3760854.jpeg',
      bgTone: ARCH_BACKDROPS[index % ARCH_BACKDROPS.length],
      totalSales: prof.actualSales ?? prof.completedOrders ?? 0,
      rating: prof.rating ?? null,
      slug: prof.slug || prof.id,
    }));
  }, []);

  useEffect(() => {
    if (initialSellers && initialSellers.length > 0) {
      setTopSellers(transformSellers(initialSellers));
      setLoading(false);
      return;
    }
    const fetchTopSellers = async () => {
      try {
        const response = await fetch('/api/professional-profiles?public=true');
        if (response.ok) {
          const data = await response.json();
          setTopSellers(transformSellers(data));
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchTopSellers();
  }, [initialSellers, transformSellers]);

  const count = topSellers.length;

  const handlePrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const handleNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const visibleOffsets = count >= 5
    ? [-2, -1, 0, 1, 2]
    : count >= 3
      ? [-1, 0, 1]
      : count === 2
        ? [0, 1]
        : count === 1
          ? [0]
          : [];

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handlePrev();
      else handleNext();
    }
    touchStartX.current = null;
  };

  return (
    <section
      aria-label="Top Sellers Showcase"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
      className="relative bg-[#E6DCE0] text-stone-900 pt-10 sm:pt-14 pb-0 overflow-hidden select-none border-t border-stone-200/70"
    >
      {/* Light Ambient Base Shading */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(215, 200, 206, 0.55) 0%, rgba(242, 236, 239, 0.9) 100%)',
        }}
      />

      {/* Narrow, Sharply Slanted Stage Spotlight Beams (Matching Reference Diagonal Plane) */}
      <motion.div
        initial={{ opacity: 0, x: -45 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 pointer-events-none overflow-hidden"
      >
        {/* Sharp Narrow Diagonal Spotlight Shaft from Top-Left */}
        <motion.div
          animate={{ opacity: [0.8, 0.98, 0.8] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-y-0 inset-x-[-10%] bg-gradient-to-b from-white via-white/85 to-white/10"
          style={{
            clipPath: 'polygon(14% 0%, 28% 0%, 58% 100%, 42% 100%)',
          }}
        />
        {/* Subtle Opposing Rim Beam Creating the Centered V-Facet at the Top */}
        <div
          className="absolute inset-y-0 inset-x-[-10%] bg-gradient-to-b from-white/75 via-white/35 to-transparent"
          style={{
            clipPath: 'polygon(70% 0%, 82% 0%, 56% 100%, 46% 100%)',
          }}
        />
      </motion.div>

      <div className="relative z-10 max-w-[1440px] mx-auto px-2 sm:px-6 lg:px-8">
        {/* Centered Editorial Copy + Crisp White Pill CTA */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-md mx-auto mb-7 sm:mb-9 px-4"
        >
          <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#6B1D2F] font-semibold block mb-1.5">
            Top Sellers
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-normal tracking-tight text-stone-900 mb-1.5">
            Creators shaping <em className="italic text-[#6B1D2F]">individual</em> style.
          </h2>
          <p className="text-xs text-stone-600 leading-relaxed mb-4">
            Individual style aspirations, tailored by Ghana&apos;s top studios. Discover today!
          </p>

          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="inline-block">
            <Link
              href="/top-sellers"
              className="inline-flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full bg-white text-stone-900 border border-stone-200/80 shadow-[0_10px_28px_-10px_rgba(107,29,47,0.28)] hover:border-[#6B1D2F]/35 transition-all text-xs font-semibold group"
            >
              <span>See rankings</span>
              <span className="w-7 h-7 rounded-full bg-[#6B1D2F] group-hover:bg-[#521422] text-white flex items-center justify-center transition-colors">
                <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          </motion.div>
        </motion.header>

        {/* Loading Arches */}
        {loading && <><LoadingMarker /><div className="flex items-end justify-center gap-2 sm:gap-4 lg:gap-5 pt-4 -mb-8">
            {[-2, -1, 0, 1, 2].map((offset) => {
              const tilt = offset * 5.5;
              const yShift = Math.abs(offset) * 18;
              return (
                <div
                  key={offset}
                  style={{ transform: `translateY(${yShift}px) rotate(${tilt}deg)` }}
                  className={cn(
                    'rounded-t-full overflow-hidden bg-white/75 shrink-0 origin-bottom',
                    Math.abs(offset) === 2 && 'hidden md:block w-[155px] lg:w-[190px] xl:w-[215px] h-[250px] lg:h-[300px]',
                    Math.abs(offset) === 1 && 'w-[30vw] max-w-[155px] sm:w-[185px] sm:max-w-none lg:w-[215px] xl:w-[240px] h-[230px] sm:h-[310px] lg:h-[345px]',
                    offset === 0 && 'w-[46vw] max-w-[205px] sm:w-[220px] sm:max-w-none lg:w-[245px] xl:w-[270px] h-[275px] sm:h-[360px] lg:h-[395px]'
                  )}
                >
                  <Skeleton className="w-full h-full bg-stone-200/60" />
                </div>
              );
            })}
          </div></>}

        {/* Empty State */}
        {!loading && count === 0 && (
          <div className="py-16 text-center text-xs text-stone-500">
            No top sellers recorded yet.
          </div>
        )}

        {/* Fanned 5-Arch Responsive Panorama */}
        {!loading && count > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative flex items-end justify-center pt-4 sm:pt-6"
          >
            {/* Left Minimal Arrow (Mirrors Reference Placement) */}
            {count > 1 && (
              <motion.button
                type="button"
                onClick={handlePrev}
                whileHover={{ scale: 1.15, x: -2 }}
                whileTap={{ scale: 0.9 }}
                aria-label="Previous seller"
                className="absolute left-2 sm:left-[12%] lg:left-[14%] bottom-7 sm:bottom-10 z-30 p-2 rounded-full bg-white/85 sm:bg-white/75 hover:bg-[#6B1D2F] text-stone-900 hover:text-white backdrop-blur-md shadow-md border border-white/70 transition-colors"
              >
                <ArrowLeft size={16} strokeWidth={2} />
              </motion.button>
            )}

            {/* Right Minimal Arrow */}
            {count > 1 && (
              <motion.button
                type="button"
                onClick={handleNext}
                whileHover={{ scale: 1.15, x: 2 }}
                whileTap={{ scale: 0.9 }}
                aria-label="Next seller"
                className="absolute right-2 sm:right-[12%] lg:right-[14%] bottom-7 sm:bottom-10 z-30 p-2 rounded-full bg-white/85 sm:bg-white/75 hover:bg-[#6B1D2F] text-stone-900 hover:text-white backdrop-blur-md shadow-md border border-white/70 transition-colors"
              >
                <ArrowRight size={16} strokeWidth={2} />
              </motion.button>
            )}

            {/* Fanned Arch Stage — Flush Bottom Edge */}
            <div className="flex items-end justify-center gap-1.5 sm:gap-3 lg:gap-4 xl:gap-5 w-full -mb-7 sm:-mb-9 pb-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {visibleOffsets.map((offset) => {
                  const sellerIndex = (activeIndex + offset + count) % count;
                  const seller = topSellers[sellerIndex];
                  const isCenter = offset === 0;
                  const isInnerSide = Math.abs(offset) === 1;

                  const tiltDeg = offset === 0 ? 0 : offset * 5.8;
                  const verticalDrop = Math.abs(offset) === 0 ? 0 : Math.abs(offset) === 1 ? 16 : 40;

                  const archSizing = isCenter
                    ? 'w-[46vw] max-w-[205px] sm:w-[225px] sm:max-w-none lg:w-[248px] xl:w-[272px] h-[285px] sm:h-[365px] lg:h-[400px] xl:h-[420px] z-20'
                    : isInnerSide
                      ? 'w-[28vw] max-w-[150px] sm:w-[190px] sm:max-w-none lg:w-[218px] xl:w-[240px] h-[250px] sm:h-[330px] lg:h-[360px] xl:h-[380px] z-10'
                      : 'hidden md:block md:w-[155px] lg:w-[192px] xl:w-[216px] h-[265px] lg:h-[310px] xl:h-[330px] z-0';

                  return (
                    <motion.div
                      key={`${offset}-${seller.id}`}
                      layout
                      initial={{ opacity: 0.35, y: verticalDrop + 24, rotate: tiltDeg, scale: 0.94 }}
                      animate={{
                        opacity: 1,
                        y: verticalDrop,
                        rotate: tiltDeg,
                        scale: 1,
                      }}
                      exit={{ opacity: 0.25, y: verticalDrop + 20, rotate: tiltDeg, scale: 0.92 }}
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 25,
                      }}
                      whileHover={isCenter ? { y: verticalDrop - 6 } : { y: verticalDrop - 4 }}
                      className={cn('relative shrink-0 origin-bottom group', archSizing)}
                    >
                      {isCenter ? (
                        <Link
                          href={`/tz/${seller.slug}`}
                          className={cn(
                            'block relative w-full h-full rounded-t-full overflow-hidden shadow-[0_-10px_40px_-10px_rgba(107,29,47,0.3)] ring-4 ring-white',
                            seller.bgTone
                          )}
                        >
                          <Image
                            src={seller.imageUrl}
                            alt={seller.name}
                            fill
                            sizes="(max-width: 640px) 50vw, 280px"
                            className="object-cover object-top transition-transform duration-700 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />

                          {/* Centered Hollow Keyhole Tag */}
                          <motion.div
                            key={`keyhole-${seller.id}`}
                            initial={{ opacity: 0, y: 12, scale: 0.92 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                            className="absolute bottom-10 sm:bottom-12 left-1/2 -translate-x-1/2"
                          >
                            <KeyholeBadge
                              rank={seller.rank}
                              name={seller.name}
                              profession={seller.profession}
                              totalSales={seller.totalSales}
                              rating={seller.rating}
                            />
                          </motion.div>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveIndex(sellerIndex)}
                          aria-label={`Spotlight ${seller.name}`}
                          className={cn(
                            'block relative w-full h-full rounded-t-full overflow-hidden text-left transition-all duration-300 shadow-[0_8px_24px_-10px_rgba(28,25,23,0.3)] ring-2 ring-white/85 hover:ring-white',
                            seller.bgTone
                          )}
                        >
                          <Image
                            src={seller.imageUrl}
                            alt={seller.name}
                            fill
                            sizes="(max-width: 640px) 30vw, 240px"
                            className="object-cover object-top transition-transform duration-700 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

                          {/* Visible Name & Rank Label Inside Safe Area Above Bottom Bleed */}
                          <div
                            className={cn(
                              'absolute inset-x-2 sm:inset-x-4 text-white drop-shadow',
                              isInnerSide ? 'bottom-14 sm:bottom-[68px]' : 'bottom-[90px] lg:bottom-[96px]'
                            )}
                          >
                            <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#6B1D2F]/85 backdrop-blur-xs text-[8.5px] sm:text-[9px] font-mono uppercase tracking-wider text-rose-100 mb-0.5">
                              #{seller.rank}
                            </span>
                            <span className="text-[11px] sm:text-xs font-semibold truncate block leading-tight">
                              {seller.name}
                            </span>
                          </div>
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}

export default TopSellers;
