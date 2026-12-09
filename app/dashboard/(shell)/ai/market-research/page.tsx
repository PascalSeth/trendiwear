'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Compass,
  MapPin,
  Globe,
  TrendingUp,
  Flame,
  Calendar,
  Bookmark,
  Camera,
  Plus,
  RefreshCw,
  Send,
  ArrowUpRight,
  ExternalLink,
  Layers,
  Search,
  X,
  Check,
  ChevronDown,
  Newspaper,
  Tag,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type {
  MarketPulseResponse,
  DropAdvisorResponse,
  DropRecommendation,
} from '@/app/api/ai/market-radar/route';
import { PRESET_LOCATIONS } from '@/lib/ai/google-trends';

const SAVED_DROPS_KEY = 'tz_market_radar_saved_drops_v2';

const DROP_SIZES: Array<{ count: number; label: string; sub: string }> = [
  { count: 4, label: '4 Pieces', sub: 'Quick Drop' },
  { count: 6, label: '6 Pieces', sub: 'Full Capsule' },
  { count: 8, label: '8 Pieces', sub: 'Season Line' },
];

function roleBadgeClass(role: string): string {
  const r = role.toLowerCase();
  if (r.includes('hero')) return 'bg-blue-600 text-white';
  if (r.includes('everyday') || r.includes('bestseller')) return 'bg-emerald-600 text-white';
  if (r.includes('quick') || r.includes('entry')) return 'bg-amber-500 text-white';
  if (r.includes('statement')) return 'bg-indigo-600 text-white';
  if (r.includes('vip') || r.includes('bespoke')) return 'bg-slate-900 text-white';
  return 'bg-sky-600 text-white';
}

export default function MarketRadarPage() {
  const [pulse, setPulse] = useState<MarketPulseResponse | null>(null);
  const [loadingPulse, setLoadingPulse] = useState(true);
  const [pulseError, setPulseError] = useState<string | null>(null);

  // Location state
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [locationOpen, setLocationOpen] = useState(false);
  const [customLocationInput, setCustomLocationInput] = useState('');
  const locationMenuRef = useRef<HTMLDivElement>(null);

  // Demand tabs
  const [demandTab, setDemandTab] = useState<'google' | 'gaps' | 'trending'>('google');

  // Drop Advisor state
  const [question, setQuestion] = useState('');
  const [dropCount, setDropCount] = useState<number>(6);
  const [advisor, setAdvisor] = useState<DropAdvisorResponse | null>(null);
  const [asking, setAsking] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);

  // Saved Shortlist drawer
  const [savedDrops, setSavedDrops] = useState<DropRecommendation[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const advisorSectionRef = useRef<HTMLDivElement>(null);

  // Close location popover on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (locationMenuRef.current && !locationMenuRef.current.contains(e.target as Node)) {
        setLocationOpen(false);
      }
    }
    if (locationOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [locationOpen]);

  // Load saved drops from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_DROPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedDrops(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistSaved = (next: DropRecommendation[]) => {
    setSavedDrops(next);
    try {
      localStorage.setItem(SAVED_DROPS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleSaveDrop = (drop: DropRecommendation) => {
    const exists = savedDrops.some((d) => d.title === drop.title);
    if (exists) {
      persistSaved(savedDrops.filter((d) => d.title !== drop.title));
    } else {
      persistSaved([drop, ...savedDrops]);
    }
  };

  const fetchPulse = useCallback(async (locOverride?: string) => {
    setLoadingPulse(true);
    setPulseError(null);
    try {
      const loc = locOverride !== undefined ? locOverride : selectedLocation;
      const qs = loc ? `?location=${encodeURIComponent(loc)}` : '';
      const res = await fetch(`/api/ai/market-radar${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load live market data');
      setPulse(data);
      if (!loc && data?.googlePulse?.location?.label) {
        setSelectedLocation(data.googlePulse.location.label);
      }
    } catch (err: unknown) {
      setPulseError(err instanceof Error ? err.message : 'Unable to reach market feed');
    } finally {
      setLoadingPulse(false);
    }
  }, [selectedLocation]);

  useEffect(() => {
    fetchPulse('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectLocation = (locLabel: string) => {
    const clean = locLabel.trim();
    if (!clean) return;
    setSelectedLocation(clean);
    setCustomLocationInput('');
    setLocationOpen(false);
    fetchPulse(clean);
  };

  const askDropAdvisor = async (customPrompt?: string, countOverride?: number) => {
    const q = (customPrompt ?? question).trim();
    const targetCount = countOverride ?? dropCount;
    setAsking(true);
    setAdvisorError(null);
    if (customPrompt) setQuestion(customPrompt);

    try {
      const res = await fetch('/api/ai/market-radar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q || undefined,
          location: selectedLocation || pulse?.googlePulse?.location?.label,
          count: targetCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate drop ideas');
      }
      setAdvisor(data);
      setTimeout(() => {
        advisorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err: unknown) {
      setAdvisorError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setAsking(false);
    }
  };

  const handleLoadMoreDrops = async () => {
    if (!advisor || loadingMore) return;
    setLoadingMore(true);
    setAdvisorError(null);
    try {
      const existingTitles = advisor.drops.map((d) => d.title);
      const res = await fetch('/api/ai/market-radar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: `${advisor.question} — give 4 completely new, different pieces to expand this capsule`,
          location: selectedLocation || advisor.locationLabel,
          count: 4,
          excludeTitles: existingTitles,
        }),
      });
      const data: DropAdvisorResponse & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load more ideas');

      const seen = new Set(existingTitles.map((t) => t.toLowerCase()));
      const fresh = (data.drops || []).filter((d) => !seen.has(d.title.toLowerCase()));
      setAdvisor((prev) =>
        prev
          ? {
              ...prev,
              drops: [...prev.drops, ...fresh],
              generatedAt: data.generatedAt,
            }
          : data
      );
    } catch (err: unknown) {
      setAdvisorError(err instanceof Error ? err.message : 'Could not load more ideas');
    } finally {
      setLoadingMore(false);
    }
  };

  const activeLocationLabel =
    selectedLocation || pulse?.googlePulse?.location?.label || 'Accra, Ghana';
  const activeCity = pulse?.googlePulse?.location?.city || activeLocationLabel.split(',')[0] || 'Accra';

  const quickQuestions = [
    `What should I drop next in ${activeCity}?`,
    `Build a wedding & event capsule for ${activeCity}`,
    `Fast-selling everyday pieces under GH₵350`,
  ];

  const buildDraftUrl = (drop: DropRecommendation) => {
    const midPrice = Math.round((drop.priceMinGhs + drop.priceMaxGhs) / 2);
    const params = new URLSearchParams({
      name: drop.title,
      price: String(midPrice),
      desc: `${drop.whyNow} Target buyer: ${drop.targetBuyer}. Recommended sizes: ${drop.sizes.join(', ')}.`,
      material: drop.fabric,
    });
    return `/dashboard/catalogue/products/add-product?${params.toString()}`;
  };

  const buildStudioUrl = (drop: DropRecommendation) => {
    const params = new URLSearchParams({ prompt: drop.studioPrompt });
    return `/dashboard/ai/visual-studio?${params.toString()}`;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-6">
        {/* ── 1. SAPPHIRE BLUE-GLOW MASTHEAD ──────────────────────────────────── */}
        <div className="relative overflow-visible rounded-3xl bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-6 sm:p-8 text-white shadow-[0_24px_60px_-20px_rgba(37,99,235,0.45)]">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <div className="absolute -top-24 -right-16 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
            <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-blue-300/15 blur-3xl" />
          </div>

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-semibold tracking-wide text-blue-100">
                  <Compass className="w-3.5 h-3.5 text-sky-300" />
                  Market Radar
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-300/30 px-2.5 py-1 text-[11px] font-medium text-emerald-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  Google + TrendiZip Live
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                See what buyers in {activeCity} want — and build your next drop
              </h1>
              <p className="text-sm text-blue-100/90 leading-relaxed">
                Live Google searches, local fashion news, and TrendiZip buyer gaps in one place. Pick any city, build a 4 to 8+ piece drop, and send any piece straight to Fashion Studio or Add Product.
              </p>
            </div>

            {/* Right Controls: Location Switcher + Shortlist + Refresh */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Location Picker */}
              <div className="relative" ref={locationMenuRef}>
                <button
                  type="button"
                  onClick={() => setLocationOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 hover:bg-blue-50 px-3.5 py-2.5 text-xs font-semibold shadow-sm transition-colors"
                >
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="max-w-[160px] truncate">{activeLocationLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {locationOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-3 z-50">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1 mb-2">
                      Switch City or Country
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSelectLocation(customLocationInput);
                      }}
                      className="flex items-center gap-1.5 mb-2.5"
                    >
                      <input
                        type="text"
                        value={customLocationInput}
                        onChange={(e) => setCustomLocationInput(e.target.value)}
                        placeholder="Type any city (e.g. Tamale, Paris)"
                        className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                      />
                      <button
                        type="submit"
                        disabled={!customLocationInput.trim()}
                        className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white px-2.5 py-1.5 text-xs font-semibold"
                      >
                        Go
                      </button>
                    </form>

                    <div className="grid grid-cols-1 gap-0.5 max-h-56 overflow-y-auto">
                      {PRESET_LOCATIONS.map((loc) => {
                        const isCurrent =
                          loc.label.toLowerCase() === activeLocationLabel.toLowerCase();
                        return (
                          <button
                            key={loc.label}
                            type="button"
                            onClick={() => handleSelectLocation(loc.label)}
                            className={cn(
                              'flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors',
                              isCurrent
                                ? 'bg-blue-50 text-blue-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <Globe className="w-3.5 h-3.5 text-slate-400" />
                              {loc.label}
                            </span>
                            {isCurrent && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Saved Shortlist Button */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-md px-3.5 py-2.5 text-xs font-semibold text-white transition-colors"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Shortlist
                {savedDrops.length > 0 && (
                  <span className="ml-0.5 rounded-full bg-white text-blue-700 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                    {savedDrops.length}
                  </span>
                )}
              </button>

              {/* Refresh */}
              <button
                type="button"
                onClick={() => fetchPulse(activeLocationLabel)}
                disabled={loadingPulse}
                className="inline-flex items-center justify-center rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-md p-2.5 text-white transition-colors disabled:opacity-50"
                title="Refresh live Google & TrendiZip data"
              >
                <RefreshCw className={cn('w-4 h-4', loadingPulse && 'animate-spin')} />
              </button>
            </div>
          </div>
        </div>

        {/* ── 2. LIVE PULSE KPI STRIP ─────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Google Searches ({activeCity})</span>
              <Globe className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {loadingPulse ? '—' : pulse?.googlePulse?.liveSearches?.length ?? 0}
              </span>
              <span className="text-xs text-emerald-600 font-medium">live terms</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 truncate">
              {pulse?.googlePulse?.liveSearches?.[0]?.term || 'Checking Google right now...'}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>TrendiZip Buyer Gaps</span>
              <Search className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {loadingPulse ? '—' : pulse?.unmetSearches?.length ?? 0}
              </span>
              <span className="text-xs text-slate-500">low-supply terms</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 truncate">
              {pulse?.unmetSearches?.[0]?.term
                ? `Top gap: "${pulse.unmetSearches[0].term}"`
                : 'No zero-result gaps in last 30d'}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Next Buying Peak</span>
              <Calendar className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {loadingPulse
                  ? '—'
                  : pulse?.upcomingOccasions?.[0]
                    ? `${pulse.upcomingOccasions[0].daysAway}d`
                    : 'Now'}
              </span>
              <span className="text-xs text-slate-500">
                {pulse?.upcomingOccasions?.[0]?.window || 'Everyday season'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 truncate">
              {pulse?.upcomingOccasions?.[0]?.name || `${activeCity} everyday demand`}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Your Store</span>
              <Layers className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {loadingPulse ? '—' : pulse?.studio?.activeListings ?? 0}
              </span>
              <span className="text-xs text-slate-500">active items</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 truncate">
              {pulse?.studio?.topViewedPiece
                ? `Most viewed: ${pulse.studio.topViewedPiece}`
                : pulse?.studio?.businessName || 'Ready to launch'}
            </p>
          </div>
        </div>

        {pulseError && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 flex items-center justify-between">
            <span>{pulseError}</span>
            <button
              type="button"
              onClick={() => fetchPulse(activeLocationLabel)}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── 3. CREATIVE DROP & CAPSULE BUILDER (FLEXIBLE 4 / 6 / 8+ PIECES) ─── */}
        <div
          ref={advisorSectionRef}
          className="rounded-3xl bg-white border border-blue-200/70 shadow-[0_14px_40px_-18px_rgba(37,99,235,0.2)] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Drop &amp; Capsule Builder
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ask for any style, budget, or event in <span className="font-semibold text-slate-700">{activeLocationLabel}</span>. Pick how big you want your drop — and add more pieces anytime.
              </p>
            </div>

            {/* Flexible Drop Count Selector */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
              {DROP_SIZES.map((opt) => {
                const active = dropCount === opt.count;
                return (
                  <button
                    key={opt.count}
                    type="button"
                    onClick={() => setDropCount(opt.count)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prompt Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askDropAdvisor();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="relative flex-1">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ask anything... e.g. "Build a ${dropCount}-piece weekend linen drop for ${activeCity}"`}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={asking}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-60 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition-all shrink-0"
            >
              {asking ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Building {dropCount} pieces...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Build {dropCount}-Piece Drop
                </>
              )}
            </button>
          </form>

          {/* Quick Questions */}
          <div className="flex flex-wrap items-center gap-2">
            {quickQuestions.map((qq) => (
              <button
                key={qq}
                type="button"
                disabled={asking}
                onClick={() => askDropAdvisor(qq)}
                className="rounded-full bg-blue-50/80 hover:bg-blue-100 border border-blue-200/70 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors"
              >
                {qq}
              </button>
            ))}
          </div>

          {advisorError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700">
              {advisorError}
            </div>
          )}

          {/* Generated Creative Capsule Output */}
          {advisor && (
            <div className="pt-3 border-t border-slate-100 space-y-5">
              {/* Creative Direction + Palette Banner */}
              <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-[#102555] to-[#1D4ED8] text-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
                      {advisor.collectionName}
                    </span>
                    <span className="text-[11px] text-blue-200">
                      {advisor.locationLabel} · {advisor.drops.length} pieces
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{advisor.headline}</h3>
                  <p className="text-xs text-blue-100/90 leading-relaxed">{advisor.verdict}</p>
                  <p className="text-xs text-sky-200/95 pt-1">
                    <span className="font-semibold text-white">Launch tip:</span> {advisor.launchPlan}
                  </p>
                </div>

                {/* Color Palette Swatches */}
                {advisor.palette && advisor.palette.length > 0 && (
                  <div className="shrink-0 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-200 mb-2">
                      Capsule Colors
                    </p>
                    <div className="flex items-center gap-3">
                      {advisor.palette.map((swatch, idx) => (
                        <div key={`${swatch.hex}-${idx}`} className="flex flex-col items-center gap-1">
                          <span
                            className="h-8 w-8 rounded-full border-2 border-white/70 shadow-sm"
                            style={{ backgroundColor: swatch.hex }}
                            title={`${swatch.name} (${swatch.hex})`}
                          />
                          <span className="text-[10px] text-blue-100 max-w-[56px] truncate">
                            {swatch.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Drop Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {advisor.drops.map((drop) => {
                  const isSaved = savedDrops.some((s) => s.title === drop.title);
                  return (
                    <div
                      key={drop.id}
                      className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden flex flex-col shadow-sm hover:shadow-md hover:border-blue-300 transition-all"
                    >
                      {/* Visual Top */}
                      <div className="relative h-44 bg-slate-100 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={drop.imageUrl}
                          alt={drop.title}
                          className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />

                        {/* Role + Source badges */}
                        <div className="absolute top-2.5 left-2.5 right-12 flex flex-wrap gap-1.5">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide shadow-sm',
                              roleBadgeClass(drop.role)
                            )}
                          >
                            {drop.role}
                          </span>
                          <span className="rounded-full bg-white/90 backdrop-blur-sm text-slate-800 px-2 py-0.5 text-[10px] font-semibold">
                            {drop.sourceTag}
                          </span>
                        </div>

                        {/* Save toggle */}
                        <button
                          type="button"
                          onClick={() => toggleSaveDrop(drop)}
                          className={cn(
                            'absolute top-2.5 right-2.5 h-8 w-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors',
                            isSaved
                              ? 'bg-blue-600 text-white'
                              : 'bg-black/40 text-white hover:bg-black/65'
                          )}
                          title={isSaved ? 'Remove from Shortlist' : 'Save to Shortlist'}
                        >
                          <Bookmark className={cn('w-3.5 h-3.5', isSaved && 'fill-current')} />
                        </button>

                        {/* Price overlay */}
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
                          <span className="text-xs font-medium text-blue-100 truncate pr-2">
                            {drop.demandSignal}
                          </span>
                          <span className="text-sm font-bold tabular-nums shrink-0">
                            GH₵{drop.priceMinGhs}–{drop.priceMaxGhs}
                          </span>
                        </div>
                      </div>

                      {/* Details */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1.5">
                          <h4 className="text-sm font-bold text-slate-900 leading-snug">
                            {drop.title}
                          </h4>
                          <p className="text-xs text-slate-600 leading-relaxed">{drop.whyNow}</p>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                          <div className="flex items-start gap-1.5">
                            <span className="font-semibold text-slate-800 shrink-0">Fabric:</span>
                            <span>{drop.fabric}</span>
                          </div>
                          <div className="flex items-start gap-1.5">
                            <span className="font-semibold text-slate-800 shrink-0">Buyer:</span>
                            <span>{drop.targetBuyer}</span>
                          </div>
                          <div className="flex items-center gap-1 flex-wrap pt-0.5">
                            {drop.sizes.map((sz) => (
                              <span
                                key={sz}
                                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                              >
                                {sz}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Link
                            href={buildDraftUrl(drop)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 text-xs font-semibold transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Draft Listing
                          </Link>
                          <Link
                            href={buildStudioUrl(drop)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 py-2 px-3 text-xs font-semibold transition-colors"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            Shoot
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Endless Expand Button */}
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleLoadMoreDrops}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 px-5 py-2.5 text-xs font-semibold text-blue-700 transition-colors disabled:opacity-60"
                >
                  {loadingMore ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Creating 4 more fresh pieces...
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Add 4 More Fresh Ideas to This Capsule
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── 4. LIVE BUYER DEMAND (GOOGLE + TRENDIZIP) & LOCAL NEWS / CALENDAR ─ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 cols: Live Search Demand */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  What People Are Searching Right Now
                </h2>
                <p className="text-xs text-slate-500">
                  Click any search term to build a drop around it
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
                <button
                  type="button"
                  onClick={() => setDemandTab('google')}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    demandTab === 'google'
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  Google ({activeCity})
                </button>
                <button
                  type="button"
                  onClick={() => setDemandTab('gaps')}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    demandTab === 'gaps'
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  TrendiZip Gaps
                </button>
                <button
                  type="button"
                  onClick={() => setDemandTab('trending')}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    demandTab === 'trending'
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  Top Searches
                </button>
              </div>
            </div>

            {loadingPulse ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : demandTab === 'google' ? (
              pulse?.googlePulse?.liveSearches && pulse.googlePulse.liveSearches.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {pulse.googlePulse.liveSearches.map((item, idx) => (
                    <button
                      key={`${item.term}-${idx}`}
                      type="button"
                      onClick={() =>
                        askDropAdvisor(`Build a drop for "${item.term}" in ${activeLocationLabel}`)
                      }
                      className="w-full py-3 px-2.5 -mx-2.5 rounded-xl hover:bg-blue-50/60 flex items-center justify-between gap-3 text-left transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-6 w-6 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-blue-700">
                            {item.term}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.source === 'google_trends'
                              ? `Trending on Google today${item.traffic ? ` · ${item.traffic} searches` : ''}`
                              : `Live Google search in ${activeCity}`}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 group-hover:bg-blue-600 group-hover:text-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shrink-0 transition-colors">
                        Plan Drop
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Could not reach live Google suggestions right now. Try Refresh or switch city.
                </div>
              )
            ) : demandTab === 'gaps' ? (
              pulse?.unmetSearches && pulse.unmetSearches.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {pulse.unmetSearches.map((gap, idx) => (
                    <button
                      key={`${gap.term}-${idx}`}
                      type="button"
                      onClick={() =>
                        askDropAdvisor(
                          `Fill the TrendiZip buyer gap for "${gap.term}" in ${activeLocationLabel}`
                        )
                      }
                      className="w-full py-3 px-2.5 -mx-2.5 rounded-xl hover:bg-blue-50/60 flex items-center justify-between gap-3 text-left transition-colors group"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-blue-700">
                          {gap.term}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Searched <span className="font-semibold text-slate-700">{gap.count}x</span> · only{' '}
                          <span className="font-semibold text-rose-600">{gap.avgResults}</span> results found
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 group-hover:bg-blue-600 group-hover:text-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 shrink-0 transition-colors">
                        Fill Gap
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No low-result TrendiZip searches recorded in the last 30 days. Check the{' '}
                  <button
                    type="button"
                    onClick={() => setDemandTab('google')}
                    className="font-semibold text-blue-600 underline"
                  >
                    Google ({activeCity})
                  </button>{' '}
                  tab for live public demand.
                </div>
              )
            ) : pulse?.trendingSearches && pulse.trendingSearches.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {pulse.trendingSearches.map((t, idx) => (
                  <button
                    key={`${t.term}-${idx}`}
                    type="button"
                    onClick={() =>
                      askDropAdvisor(`Create a drop around "${t.term}" for ${activeLocationLabel}`)
                    }
                    className="w-full py-3 px-2.5 -mx-2.5 rounded-xl hover:bg-blue-50/60 flex items-center justify-between gap-3 text-left transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Flame className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-blue-700">
                          {t.term}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {t.count} searches on TrendiZip
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 group-hover:bg-blue-600 group-hover:text-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shrink-0 transition-colors">
                      Plan Drop
                      <ArrowUpRight className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No platform trending searches yet.
              </div>
            )}
          </div>

          {/* Right 5 cols: Local Google Fashion News + Calendar + Price Benchmarks */}
          <div className="lg:col-span-5 space-y-5">
            {/* Local Fashion Headlines (Google News) */}
            <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Newspaper className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Local Fashion Buzz ({activeCity})
                  </h3>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Google News
                </span>
              </div>

              {loadingPulse ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : pulse?.googlePulse?.fashionHeadlines &&
                pulse.googlePulse.fashionHeadlines.length > 0 ? (
                <div className="space-y-2.5">
                  {pulse.googlePulse.fashionHeadlines.map((news, idx) => (
                    <div
                      key={`${news.link}-${idx}`}
                      className="rounded-xl bg-slate-50/80 hover:bg-blue-50/50 border border-slate-100 p-3 transition-colors"
                    >
                      <a
                        href={news.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-slate-900 hover:text-blue-700 leading-snug flex items-start justify-between gap-2"
                      >
                        <span>{news.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      </a>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>{news.source}</span>
                        <button
                          type="button"
                          onClick={() =>
                            askDropAdvisor(
                              `Design a drop inspired by this local fashion story: "${news.title}"`
                            )
                          }
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          Use as inspiration
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No recent fashion headlines found for {activeLocationLabel}.
                </p>
              )}
            </div>

            {/* Upcoming Events + Category Prices */}
            <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Upcoming Buying Windows
                </h3>
              </div>

              {pulse?.upcomingOccasions && pulse.upcomingOccasions.length > 0 ? (
                <div className="space-y-2.5">
                  {pulse.upcomingOccasions.map((occ) => (
                    <button
                      key={occ.name}
                      type="button"
                      onClick={() =>
                        askDropAdvisor(
                          `Build a ${occ.name} capsule drop for ${activeLocationLabel}`
                        )
                      }
                      className="w-full text-left rounded-xl border border-slate-100 bg-slate-50/70 hover:border-blue-200 hover:bg-blue-50/40 p-3 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{occ.name}</span>
                        <span className="rounded-full bg-blue-100 text-blue-700 px-2 py-0.5 text-[10px] font-bold tabular-nums shrink-0">
                          {occ.daysAway === 0 ? 'Now' : `In ${occ.daysAway}d`} · {occ.window}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{occ.tip}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Focus on everyday staples and weekend event wear this month.
                </p>
              )}

              {/* Category Price Benchmarks */}
              {pulse?.categoryBenchmarks && pulse.categoryBenchmarks.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Tag className="w-3.5 h-3.5 text-blue-600" />
                    Average Prices Selling on TrendiZip
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {pulse.categoryBenchmarks.map((cat) => (
                      <div
                        key={cat.name}
                        className="flex items-center justify-between text-xs py-1"
                      >
                        <span className="text-slate-700 font-medium truncate pr-2">{cat.name}</span>
                        <span className="font-bold text-slate-900 tabular-nums shrink-0">
                          GH₵{cat.avgPrice}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── 5. VISUAL TREND BOARD ───────────────────────────────────────────── */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Visual Trend Board</h2>
              <p className="text-xs text-slate-500">
                Tap any look to generate a matching {dropCount}-piece drop for {activeCity}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600">
              <TrendingUp className="w-3.5 h-3.5" />
              Tap to build
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {(pulse?.visualTrends || []).map((look) => (
              <button
                key={look.id}
                type="button"
                onClick={() =>
                  askDropAdvisor(
                    `Create a ${dropCount}-piece drop inspired by "${look.title}" (${look.eventName}) for shoppers in ${activeLocationLabel}`
                  )
                }
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-slate-200 text-left shadow-sm hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={look.imageUrl}
                  alt={look.title}
                  className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                <span className="absolute top-2 left-2 rounded-full bg-white/90 backdrop-blur-sm px-2 py-0.5 text-[10px] font-semibold text-slate-800">
                  {look.eventName}
                </span>
                <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                  <p className="text-xs font-bold leading-snug line-clamp-2">{look.title}</p>
                  {look.totalPrice ? (
                    <p className="text-[10px] text-blue-200 font-semibold mt-0.5 tabular-nums">
                      ~GH₵{look.totalPrice}
                    </p>
                  ) : null}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── SAVED SHORTLIST DRAWER ────────────────────────────────────────────── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Saved Drop Shortlist</h3>
                <p className="text-xs text-slate-500">
                  {savedDrops.length} saved piece{savedDrops.length === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {savedDrops.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  Bookmark any Drop Card to keep it here for later.
                </div>
              ) : (
                savedDrops.map((drop) => (
                  <div
                    key={drop.title}
                    className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={cn(
                            'inline-block rounded-full px-2 py-0.5 text-[10px] font-bold mb-1',
                            roleBadgeClass(drop.role || 'Hero Piece')
                          )}
                        >
                          {drop.role || 'Saved Piece'}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900">{drop.title}</h4>
                        <p className="text-xs font-semibold text-blue-600 tabular-nums">
                          GH₵{drop.priceMinGhs}–{drop.priceMaxGhs}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleSaveDrop(drop)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Remove"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">{drop.whyNow}</p>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Link
                        href={buildDraftUrl(drop)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Draft Listing
                      </Link>
                      <Link
                        href={buildStudioUrl(drop)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 py-2 px-3 text-xs font-semibold"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Shoot
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
