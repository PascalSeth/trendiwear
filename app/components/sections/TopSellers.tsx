"use client";

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Star } from 'lucide-react';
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
  actualSales?: number | null;
  completedOrders?: number | null;
  rating?: number | null;
  slug?: string | null;
  specialization?: { name: string } | null;
  user?: { firstName: string; lastName: string; image?: string | null } | null;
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
    <div className="relative w-[108px] sm:w-[122px] text-center text-white select-none drop-shadow-[0_14px_26px_rgba(24,10,14,0.48)]">
      {/* Top Hollow Keyhole Cap */}
      <svg
        viewBox="0 0 140 66"
        className="block w-full h-auto"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 0 66 L 0 62 A 70 62 0 0 1 140 62 L 140 66 Z M 70 14 A 21 21 0 1 0 70 56 A 21 21 0 1 0 70 14 Z"
          fill="rgba(107, 29, 47, 0.92)"
        />
        <path
          d="M 0.75 66 L 0.75 62 A 69.25 61.25 0 0 1 139.25 62 L 139.25 66"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.25"
          fill="none"
        />
        <circle
          cx="70"
          cy="35"
          r="21"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1"
          fill="none"
        />
      </svg>

      {/* Compact Solid Frosted Wine Body */}
      <div className="relative overflow-hidden bg-[#6B1D2F]/92 backdrop-blur-xl border-x border-b border-white/45 rounded-b-xl px-2 pt-0.5 pb-2 shadow-[inset_0_-8px_16px_rgba(20,4,9,0.35)]">
        <span className="inline-block text-[8px] font-mono uppercase tracking-[0.16em] text-rose-100">
          #{rank} Studio
        </span>
        <h3 className="font-serif text-[11.5px] sm:text-xs font-medium text-white truncate leading-tight">
          {name}
        </h3>
        <p className="text-[8.5px] text-rose-100/85 truncate">
          {profession}
        </p>

        <div className="mt-1 pt-1 border-t border-white/20 flex items-center justify-center gap-1 text-[9px] sm:text-[9.5px] font-semibold text-white">
          <span>{totalSales.toLocaleString()} sales</span>
          {rating ? (
            <>
              <span className="text-white/40">•</span>
              <span className="inline-flex items-center gap-0.5 text-amber-200">
                <Star size={8} className="fill-amber-200 text-amber-200" />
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
  const stageRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();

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
      imageUrl: prof.user?.image || 'https://images.pexels.com/photos/3760854/pexels-photo-3760854.jpeg',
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
  const activeSeller = count > 0 ? topSellers[activeIndex % count] : null;

  const handlePrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const handleNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (reducedMotion || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      stageRef.current.style.setProperty('--ts-x', `${x.toFixed(1)}%`);
      stageRef.current.style.setProperty('--ts-y', `${y.toFixed(1)}%`);
    },
    [reducedMotion]
  );

  const handleMouseLeave = useCallback(() => {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--ts-x', '50%');
    stageRef.current.style.setProperty('--ts-y', '42%');
  }, []);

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
      ref={stageRef}
      aria-label="Top Sellers Showcase"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
      style={
        {
          '--ts-x': '50%',
          '--ts-y': '42%',
        } as React.CSSProperties
      }
      className="relative bg-[#E7DCE1] text-stone-900 pt-7 sm:pt-9 pb-0 overflow-hidden select-none border-t border-stone-200/80"
    >
      {/* Light Ambient Studio Base Shading */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 35%, rgba(255, 255, 255, 0.72) 0%, rgba(235, 223, 228, 0.85) 55%, rgba(212, 194, 202, 0.8) 100%)',
        }}
      />

      {/* Cursor-Reactive Soft Warm Studio Light */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        style={{
          background:
            'radial-gradient(460px circle at var(--ts-x) var(--ts-y), rgba(255, 255, 255, 0.7), rgba(107, 29, 47, 0.08) 42%, transparent 72%)',
        }}
      />

      {/* Multi-Layer Volumetric Slanted Spotlight Beams */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, x: -35 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 pointer-events-none overflow-hidden"
      >
        {/* Sharp Narrow Diagonal Spotlight Shaft from Top-Left */}
        <motion.div
          animate={reducedMotion ? undefined : { opacity: [0.82, 1, 0.82] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-y-0 inset-x-[-10%] bg-gradient-to-b from-white via-white/85 to-white/10"
          style={{
            clipPath: 'polygon(14% 0%, 28% 0%, 58% 100%, 42% 100%)',
          }}
        />
        {/* Soft Rose-Wine Caustic Edge Glow Beside Key Beam */}
        <div
          className="absolute inset-y-0 inset-x-[-10%] blur-2xl opacity-45"
          style={{
            background:
              'linear-gradient(165deg, rgba(168, 42, 72, 0.16) 0%, rgba(255, 255, 255, 0.5) 45%, transparent 80%)',
            clipPath: 'polygon(22% 0%, 40% 0%, 66% 100%, 44% 100%)',
          }}
        />
        {/* Opposing Rim Beam Creating the Centered V-Facet at the Top */}
        <div
          className="absolute inset-y-0 inset-x-[-10%] bg-gradient-to-b from-white/80 via-white/35 to-transparent"
          style={{
            clipPath: 'polygon(70% 0%, 82% 0%, 56% 100%, 46% 100%)',
          }}
        />
      </motion.div>

      {/* Subtle Masked Studio Dot Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage: 'radial-gradient(rgba(107, 29, 47, 0.45) 0.75px, transparent 0.75px)',
          backgroundSize: '20px 20px',
          maskImage: 'radial-gradient(ellipse 70% 65% at 50% 65%, black 15%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 65% at 50% 65%, black 15%, transparent 80%)',
        }}
      />

      {/* Oversized Translucent Editorial Watermark Overlapped by the Arches */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-12 sm:bottom-16 flex items-center justify-center overflow-hidden"
      >
        <span className="font-serif italic text-[110px] sm:text-[155px] lg:text-[190px] leading-none tracking-tight text-[#6B1D2F]/[0.055]">
          {activeSeller ? `0${activeSeller.rank}`.slice(-2) : '01'}
        </span>
      </div>

      {/* Soft Wine-Rose Halo Behind Center Arch */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 h-[220px] w-[300px] sm:h-[260px] sm:w-[380px] rounded-full blur-3xl opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 255, 255, 0.9) 0%, rgba(168, 42, 72, 0.24) 48%, transparent 75%)',
        }}
      />

      <div className="relative z-10 max-w-[1440px] mx-auto px-2 sm:px-6 lg:px-8">
        {/* Centered Editorial Copy + Crisp White Pill CTA */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-md mx-auto mb-4 sm:mb-5 px-4"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#6B1D2F]/15 bg-white/75 backdrop-blur-md px-2.5 py-0.5 mb-1.5 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6B1D2F]" />
            <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#6B1D2F] font-semibold">
              Top Sellers
            </span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-stone-900 mb-1">
            Creators shaping <em className="italic text-[#6B1D2F]">individual</em> style.
          </h2>
          <p className="text-[11px] sm:text-xs text-stone-600 leading-relaxed mb-3">
            Individual style aspirations, tailored by Ghana&apos;s top studios. Discover today!
          </p>

          <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} className="inline-block">
            <Link
              href="/top-sellers"
              className="inline-flex items-center gap-2 pl-3.5 pr-1 py-1 rounded-full bg-white text-stone-900 border border-white shadow-[0_10px_24px_-8px_rgba(107,29,47,0.28)] hover:border-[#6B1D2F]/35 transition-all text-[11px] font-semibold group"
            >
              <span>See rankings</span>
              <span className="w-6 h-6 rounded-full bg-[#6B1D2F] group-hover:bg-[#521422] text-white flex items-center justify-center transition-colors">
                <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          </motion.div>
        </motion.header>

        {/* Loading Arches */}
        {loading && (
          <>
            <LoadingMarker />
            <div className="flex items-end justify-center -space-x-3 sm:-space-x-5 lg:-space-x-6 pt-2 -mb-6">
              {[-2, -1, 0, 1, 2].map((offset) => {
                const tilt = offset * 5.2;
                const yShift = Math.abs(offset) * 12;
                return (
                  <div
                    key={offset}
                    style={{ transform: `translateY(${yShift}px) rotate(${tilt}deg)` }}
                    className={cn(
                      'rounded-t-full overflow-hidden bg-white/80 shrink-0 origin-bottom ring-2 ring-white/90',
                      Math.abs(offset) === 2 && 'hidden md:block w-[125px] lg:w-[148px] xl:w-[164px] h-[205px] lg:h-[225px] xl:h-[240px] z-0',
                      Math.abs(offset) === 1 && 'w-[25vw] max-w-[120px] sm:w-[150px] sm:max-w-none lg:w-[168px] xl:w-[182px] h-[195px] sm:h-[235px] lg:h-[260px] xl:h-[275px] z-10',
                      offset === 0 && 'w-[42vw] max-w-[165px] sm:w-[180px] sm:max-w-none lg:w-[196px] xl:w-[210px] h-[225px] sm:h-[265px] lg:h-[290px] xl:h-[305px] z-20'
                    )}
                  >
                    <Skeleton className="w-full h-full bg-stone-200/60" />
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Empty State */}
        {!loading && count === 0 && (
          <div className="py-16 text-center text-xs text-stone-500">
            No top sellers recorded yet.
          </div>
        )}

        {/* Overlapping Fanned 5-Arch Responsive Panorama */}
        {!loading && count > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative flex items-end justify-center pt-3 sm:pt-4"
          >
            {/* Left Minimal Arrow */}
            {count > 1 && (
              <motion.button
                type="button"
                onClick={handlePrev}
                whileHover={{ scale: 1.1, x: -2 }}
                whileTap={{ scale: 0.92 }}
                aria-label="Previous seller"
                className="absolute left-2 sm:left-[12%] lg:left-[18%] bottom-6 sm:bottom-8 z-40 p-2 rounded-full bg-white/90 hover:bg-[#6B1D2F] text-stone-900 hover:text-white backdrop-blur-xl shadow-[0_10px_24px_-6px_rgba(107,29,47,0.3)] border border-white transition-colors"
              >
                <ArrowLeft size={14} strokeWidth={2} />
              </motion.button>
            )}

            {/* Right Minimal Arrow */}
            {count > 1 && (
              <motion.button
                type="button"
                onClick={handleNext}
                whileHover={{ scale: 1.1, x: 2 }}
                whileTap={{ scale: 0.92 }}
                aria-label="Next seller"
                className="absolute right-2 sm:right-[12%] lg:right-[18%] bottom-6 sm:bottom-8 z-40 p-2 rounded-full bg-white/90 hover:bg-[#6B1D2F] text-stone-900 hover:text-white backdrop-blur-xl shadow-[0_10px_24px_-6px_rgba(107,29,47,0.3)] border border-white transition-colors"
              >
                <ArrowRight size={14} strokeWidth={2} />
              </motion.button>
            )}

            {/* Overlapping Fanned Arch Stage — Compact & Flush Bottom Edge */}
            <div className="flex items-end justify-center -space-x-3 sm:-space-x-5 lg:-space-x-6 xl:-space-x-7 w-full -mb-5 sm:-mb-6 pb-1">
              <AnimatePresence mode="popLayout" initial={false}>
                {visibleOffsets.map((offset) => {
                  const sellerIndex = (activeIndex + offset + count) % count;
                  const seller = topSellers[sellerIndex];
                  const isCenter = offset === 0;
                  const isInnerSide = Math.abs(offset) === 1;

                  const tiltDeg = offset === 0 ? 0 : offset * 5.8;
                  const verticalDrop = Math.abs(offset) === 0 ? 0 : Math.abs(offset) === 1 ? 14 : 30;

                  const archSizing = isCenter
                    ? 'w-[44vw] max-w-[172px] sm:w-[186px] sm:max-w-none lg:w-[202px] xl:w-[216px] h-[230px] sm:h-[270px] lg:h-[296px] xl:h-[310px] z-30'
                    : isInnerSide
                      ? 'w-[28vw] max-w-[126px] sm:w-[154px] sm:max-w-none lg:w-[172px] xl:w-[186px] h-[196px] sm:h-[236px] lg:h-[262px] xl:h-[276px] z-20'
                      : 'hidden md:block md:w-[130px] lg:w-[152px] xl:w-[166px] h-[206px] lg:h-[228px] xl:h-[242px] z-10';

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
                      whileHover={isCenter ? { y: verticalDrop - 7 } : { y: verticalDrop - 5 }}
                      className={cn('relative shrink-0 origin-bottom group', archSizing)}
                    >
                      {isCenter ? (
                        <div className="relative w-full h-full">
                          {/* Overlapping Floating Top-Right Visit / Rank Pill */}
                          <motion.div
                            key={`crest-${seller.id}`}
                            initial={{ opacity: 0, scale: 0.9, y: 6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.08 }}
                            className="pointer-events-none absolute -top-2.5 -right-2 sm:-right-3.5 z-40 inline-flex items-center gap-1 rounded-full border border-white bg-[#6B1D2F] px-2.5 py-1 text-[9px] font-semibold text-white shadow-[0_10px_22px_-6px_rgba(107,29,47,0.55)]"
                          >
                            <span className="font-mono tracking-wider">#{seller.rank}</span>
                            <ArrowUpRight size={10} className="text-rose-200" />
                          </motion.div>

                          <Link
                            href={`/tz/${seller.slug}`}
                            className={cn(
                              'block relative w-full h-full rounded-t-full overflow-hidden shadow-[0_-12px_42px_-8px_rgba(107,29,47,0.42),0_22px_36px_-12px_rgba(24,10,14,0.38)] ring-[3.5px] ring-white',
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
                            {/* Diagonal Specular Glass Highlight */}
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.06] to-white/25"
                              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 38%, 0 68%)' }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#1A050B]/70 via-transparent to-transparent pointer-events-none" />

                            {/* Centered Hollow Keyhole Tag */}
                            <motion.div
                              key={`keyhole-${seller.id}`}
                              initial={{ opacity: 0, y: 12, scale: 0.92 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                              className="absolute bottom-7 sm:bottom-8 left-1/2 -translate-x-1/2"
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
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveIndex(sellerIndex)}
                          aria-label={`Spotlight ${seller.name}`}
                          className={cn(
                            'block relative w-full h-full rounded-t-full overflow-hidden text-left transition-all duration-300 shadow-[0_14px_30px_-10px_rgba(28,25,23,0.42)] ring-2 ring-white/90 hover:ring-white',
                            seller.bgTone
                          )}
                        >
                          <Image
                            src={seller.imageUrl}
                            alt={seller.name}
                            fill
                            sizes="(max-width: 640px) 30vw, 240px"
                            className="object-cover object-top brightness-[0.88] transition-all duration-500 group-hover:scale-105 group-hover:brightness-100"
                          />
                          {/* Subtle Specular Edge Sheen */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-[#18050A]/85"
                          />

                          {/* Visible Name & Rank Label Inside Safe Area Above Bottom Bleed */}
                          <div
                            className={cn(
                              'absolute inset-x-2.5 sm:inset-x-4 text-white drop-shadow',
                              isInnerSide ? 'bottom-9 sm:bottom-11' : 'bottom-14 lg:bottom-[60px]'
                            )}
                          >
                            <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#6B1D2F]/90 backdrop-blur-md border border-white/25 text-[8.5px] sm:text-[9px] font-mono uppercase tracking-wider text-rose-100 mb-0.5">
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
