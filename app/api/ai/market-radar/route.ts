import { type NextRequest, NextResponse } from 'next/server';
import { withAllowance } from '@/lib/seller-allowances';
import { requireAuth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { generateText, extractJSON } from '@/lib/ai/provider';
import { getOccasionsForContext } from '@/lib/ai/market-radar/calendar-occasions';
import {
  fetchLocalizedGooglePulse,
  type LocalizedGooglePulse,
} from '@/lib/ai/google-trends';

export interface MarketPulseResponse {
  studio: {
    businessName: string;
    specialization: string;
    storeLocation: string | null;
    activeListings: number;
    topViewedPiece: string | null;
  };
  googlePulse: LocalizedGooglePulse;
  unmetSearches: Array<{
    term: string;
    count: number;
    avgResults: number;
    category: string | null;
  }>;
  trendingSearches: Array<{
    term: string;
    count: number;
    category: string | null;
  }>;
  visualTrends: Array<{
    id: string;
    title: string;
    eventName: string;
    imageUrl: string;
    likes: number;
    views: number;
    totalPrice: number | null;
    tags: string[];
  }>;
  categoryBenchmarks: Array<{
    name: string;
    avgPrice: number;
    listings: number;
    totalSold: number;
  }>;
  upcomingOccasions: Array<{
    name: string;
    window: string;
    daysAway: number;
    category: string;
    tip: string;
  }>;
  updatedAt: string;
}

export interface ColorSwatch {
  name: string;
  hex: string;
}

export interface DropRecommendation {
  id: string;
  title: string;
  role: string; // Hero Piece, Everyday Bestseller, Quick-Cash Entry, Statement Look, Matching Add-On, VIP Bespoke
  sourceTag: string; // Google Live, TrendiZip Gap, Local Event
  category: string;
  whyNow: string;
  fabric: string;
  priceMinGhs: number;
  priceMaxGhs: number;
  targetBuyer: string;
  sizes: string[];
  studioPrompt: string;
  imageUrl: string;
  demandSignal: string;
}

export interface DropAdvisorResponse {
  question: string;
  locationLabel: string;
  collectionName: string;
  headline: string;
  verdict: string;
  launchPlan: string;
  palette: ColorSwatch[];
  drops: DropRecommendation[];
  generatedAt: string;
}

const FALLBACK_VISUALS = [
  {
    id: 'preset-1',
    title: 'Tailored Ivory Studio Midi',
    eventName: 'Bridal & Brunch',
    imageUrl: '/studio-presets/models/black-female.jpg',
    likes: 0,
    views: 0,
    totalPrice: 420,
    tags: ['minimalist', 'linen', 'accra'],
  },
  {
    id: 'preset-2',
    title: 'Relaxed Linen Menswear Edit',
    eventName: 'Weekend Smart',
    imageUrl: '/studio-presets/models/black-male.jpg',
    likes: 0,
    views: 0,
    totalPrice: 360,
    tags: ['menswear', 'linen', 'tailored'],
  },
  {
    id: 'preset-3',
    title: 'Coordinated Couple Tailoring',
    eventName: 'Occasionwear',
    imageUrl: '/studio-presets/models/editorial-duo.jpg',
    likes: 0,
    views: 0,
    totalPrice: 780,
    tags: ['duo', 'bespoke', 'ceremony'],
  },
  {
    id: 'preset-4',
    title: 'Structured Blazer Silhouette',
    eventName: 'Executive Edit',
    imageUrl: '/studio-presets/models/product-only.jpg',
    likes: 0,
    views: 0,
    totalPrice: 490,
    tags: ['blazer', 'tailoring', 'workwear'],
  },
  {
    id: 'preset-5',
    title: 'Soft Resort Capsule Dress',
    eventName: 'Coastal Escape',
    imageUrl: '/studio-presets/models/mixed-female.jpg',
    likes: 0,
    views: 0,
    totalPrice: 380,
    tags: ['resort', 'dress', 'daywear'],
  },
  {
    id: 'preset-6',
    title: 'Minimalist Gallery Dress',
    eventName: 'Editorial Daywear',
    imageUrl: '/studio-presets/models/white-female.jpg',
    likes: 0,
    views: 0,
    totalPrice: 410,
    tags: ['minimalist', 'midi', 'modern'],
  },
];

async function collectLiveMarketPulse(
  userId: string,
  requestedLocation?: string | null
): Promise<MarketPulseResponse> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const now = new Date();

  const [
    profile,
    myProducts,
    recentLowResultSearches,
    trendingRows,
    outfits,
    topProducts,
  ] = await Promise.all([
    prisma.professionalProfile.findUnique({
      where: { userId },
      select: {
        businessName: true,
        location: true,
        specialization: { select: { name: true } },
      },
    }),
    prisma.product.findMany({
      where: { professionalId: userId, isDeleted: false, isActive: true },
      select: { id: true, name: true, price: true, viewCount: true, soldCount: true },
      orderBy: { viewCount: 'desc' },
      take: 40,
    }),
    prisma.userSearch.findMany({
      where: {
        searchedAt: { gte: thirtyDaysAgo },
        resultsCount: { lte: 2 },
      },
      select: { searchTerm: true, resultsCount: true, category: true },
      orderBy: { searchedAt: 'desc' },
      take: 120,
    }),
    prisma.trendingSearch.findMany({
      orderBy: { searchCount: 'desc' },
      take: 10,
      select: { searchTerm: true, searchCount: true, category: true },
    }),
    prisma.outfitInspiration.findMany({
      where: { isActive: true },
      orderBy: [{ isFeatured: 'desc' }, { likes: 'desc' }, { views: 'desc' }],
      take: 6,
      select: {
        id: true,
        title: true,
        outfitImageUrl: true,
        likes: true,
        views: true,
        totalPrice: true,
        tags: true,
        event: { select: { name: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true, isDeleted: false },
      select: {
        price: true,
        soldCount: true,
        categories: { select: { name: true } },
      },
      orderBy: { soldCount: 'desc' },
      take: 120,
    }),
  ]);

  const effectiveLocation = requestedLocation?.trim() || profile?.location || 'Accra, Ghana';
  const googlePulse = await fetchLocalizedGooglePulse(
    effectiveLocation,
    profile?.specialization?.name
  );

  // Aggregate unmet TrendiZip searches
  const unmetMap = new Map<
    string,
    { term: string; count: number; totalResults: number; category: string | null }
  >();
  for (const s of recentLowResultSearches) {
    const key = s.searchTerm.trim().toLowerCase();
    if (!key || key.length < 2) continue;
    const prev = unmetMap.get(key);
    if (prev) {
      prev.count += 1;
      prev.totalResults += s.resultsCount;
    } else {
      unmetMap.set(key, {
        term: s.searchTerm.trim(),
        count: 1,
        totalResults: s.resultsCount,
        category: s.category,
      });
    }
  }
  const unmetSearches = Array.from(unmetMap.values())
    .map((v) => ({
      term: v.term,
      count: v.count,
      avgResults: Math.round((v.totalResults / v.count) * 10) / 10,
      category: v.category,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const trendingSearches = trendingRows.map((r) => ({
    term: r.searchTerm,
    count: r.searchCount,
    category: r.category,
  }));

  // Visual trend board
  const dbVisuals = outfits
    .filter((o) => Boolean(o.outfitImageUrl))
    .map((o) => ({
      id: o.id,
      title: o.title,
      eventName: o.event?.name || 'Editorial',
      imageUrl: o.outfitImageUrl,
      likes: o.likes,
      views: o.views,
      totalPrice: o.totalPrice,
      tags: o.tags || [],
    }));
  const visualTrends =
    dbVisuals.length >= 6
      ? dbVisuals.slice(0, 6)
      : [...dbVisuals, ...FALLBACK_VISUALS.slice(0, 6 - dbVisuals.length)];

  // Real category price sweet spots
  const catMap = new Map<string, { sumPrice: number; listings: number; totalSold: number }>();
  for (const prod of topProducts) {
    const catName = prod.categories?.[0]?.name || 'General Apparel';
    const prev = catMap.get(catName) || { sumPrice: 0, listings: 0, totalSold: 0 };
    prev.sumPrice += prod.price;
    prev.listings += 1;
    prev.totalSold += prod.soldCount || 0;
    catMap.set(catName, prev);
  }
  const categoryBenchmarks = Array.from(catMap.entries())
    .map(([name, st]) => ({
      name,
      avgPrice: Math.round(st.sumPrice / Math.max(st.listings, 1)),
      listings: st.listings,
      totalSold: st.totalSold,
    }))
    .sort((a, b) => b.totalSold - a.totalSold || b.listings - a.listings)
    .slice(0, 5);

  // Localized upcoming fashion calendar
  const calendarCountry = googlePulse.location.countryCode || 'GH';
  const sellNowOccasions = getOccasionsForContext(now, 'sell-now', calendarCountry);
  const prepNextOccasions = getOccasionsForContext(now, 'prepare-next', calendarCountry);
  const seenOccIds = new Set<string>();
  const mergedOccasions = [...sellNowOccasions, ...prepNextOccasions].filter((o) => {
    if (seenOccIds.has(o.id)) return false;
    seenOccIds.add(o.id);
    return true;
  });

  const fmtShortDate = (iso: string) => {
    const d = new Date(`${iso}T00:00:00Z`);
    return d.toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  };

  const upcomingOccasions = mergedOccasions.slice(0, 4).map((o) => {
    const startMs = new Date(`${o.startDate}T00:00:00Z`).getTime();
    const daysAway = Math.max(0, Math.round((startMs - now.getTime()) / 86400000));
    const windowLabel =
      o.startDate === o.endDate
        ? fmtShortDate(o.startDate)
        : `${fmtShortDate(o.startDate)} – ${fmtShortDate(o.endDate)}`;
    return {
      name: o.name,
      window: windowLabel,
      daysAway,
      category: o.category.replace(/_/g, ' '),
      tip: o.clothingImplications || o.description || 'Prep lookbook photos 2 weeks ahead of peak demand.',
    };
  });

  return {
    studio: {
      businessName: profile?.businessName || 'Your Studio',
      specialization: profile?.specialization?.name || 'Fashion Studio',
      storeLocation: profile?.location || null,
      activeListings: myProducts.length,
      topViewedPiece: myProducts[0]?.name || null,
    },
    googlePulse,
    unmetSearches,
    trendingSearches,
    visualTrends,
    categoryBenchmarks,
    upcomingOccasions,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * GET /api/ai/market-radar — Instant, free Live Market Pulse (Google + TrendiZip) localized to city/country.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const locationParam = searchParams.get('location');
    const pulse = await collectLiveMarketPulse(user.id, locationParam);
    return NextResponse.json(pulse);
  } catch (error: unknown) {
    console.error('[Market Pulse GET Error]:', error);
    const message = error instanceof Error ? error.message : 'Unable to load market pulse';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * POST /api/ai/market-radar — Creative Drop & Capsule Builder (4–8+ flexible pieces, localized to Google + TrendiZip).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
    const locationParam = typeof body.location === 'string' ? body.location.trim() : undefined;
    const requestedCount = Number(body.count);
    const dropCount = Number.isFinite(requestedCount)
      ? Math.min(8, Math.max(4, Math.round(requestedCount)))
      : 6;
    const excludeTitles: string[] = Array.isArray(body.excludeTitles)
      ? body.excludeTitles.filter((t: unknown): t is string => typeof t === 'string').slice(0, 24)
      : [];

    const user = await requireAuth();

    return await withAllowance('reports', async () => {
      const pulse = await collectLiveMarketPulse(user.id, locationParam);
      const loc = pulse.googlePulse.location;
      const question =
        rawQuestion ||
        `Build a ${dropCount}-piece capsule drop for ${pulse.studio.businessName} in ${loc.label}`;

      const topGoogle = pulse.googlePulse.liveSearches
        .slice(0, 10)
        .map((s) => `"${s.term}"${s.traffic ? ` (${s.traffic})` : ''}`)
        .join(', ');
      const topNews = pulse.googlePulse.fashionHeadlines
        .slice(0, 4)
        .map((n) => `"${n.title}" (${n.source})`)
        .join(' | ');
      const topUnmet = pulse.unmetSearches
        .slice(0, 6)
        .map((s) => `"${s.term}" (${s.count}x, ${s.avgResults} results)`)
        .join(', ');
      const topTrending = pulse.trendingSearches
        .slice(0, 6)
        .map((s) => `"${s.term}" (${s.count} searches)`)
        .join(', ');
      const benchmarks = pulse.categoryBenchmarks
        .map((c) => `${c.name}: avg GH₵${c.avgPrice}`)
        .join(', ');
      const occasions = pulse.upcomingOccasions
        .map((o) => `${o.name} (${o.window}, ${o.daysAway}d away)`)
        .join(', ');

      const excludeInstruction =
        excludeTitles.length > 0
          ? `DO NOT repeat or closely copy any of these already-suggested pieces: ${excludeTitles.join(', ')}. Invent completely fresh silhouettes, fabrics, and angles.`
          : '';

      const prompt = `You are a sharp, creative fashion director and merchandiser advising "${pulse.studio.businessName}" (specialization: ${pulse.studio.specialization}, active listings: ${pulse.studio.activeListings}, top-viewed item: ${pulse.studio.topViewedPiece || 'none yet'}) targeting shoppers in ${loc.label}.

LIVE GOOGLE SIGNALS IN ${loc.label.toUpperCase()}:
- Live Google searches people are typing: ${topGoogle || 'none captured'}
- Local Google fashion headlines: ${topNews || 'none captured'}

LIVE TRENDIZIP SIGNALS:
- Unmet buyer searches (<=2 results): ${topUnmet || 'none recorded'}
- Top platform searches: ${topTrending || 'none recorded'}
- Category price benchmarks: ${benchmarks || 'GH₵250 - GH₵850'}
- Upcoming calendar windows: ${occasions || 'Everyday city & weekend wear'}

SELLER REQUEST: "${question}"
${excludeInstruction}

Return STRICT JSON ONLY (no markdown, no backticks) designing a cohesive ${dropCount}-piece drop/capsule.
Mix piece roles creatively across: "Hero Piece", "Everyday Bestseller", "Quick-Cash Entry", "Statement Look", "Matching Add-On", "VIP Bespoke".
Use plain, clear English with zero corporate jargon.

{
  "collectionName": "Creative 2-4 word capsule name inspired by ${loc.city}",
  "headline": "Punchy 1-line creative direction (max 12 words)",
  "verdict": "2 simple sentences explaining why this drop will sell in ${loc.label} right now, referencing real Google or TrendiZip demand.",
  "launchPlan": "1 practical sentence on when and how to release this drop (e.g., teaser + pre-order + weekend release).",
  "palette": [
    { "name": "Color Name", "hex": "#HEXCODE" },
    { "name": "Color Name", "hex": "#HEXCODE" },
    { "name": "Color Name", "hex": "#HEXCODE" },
    { "name": "Color Name", "hex": "#HEXCODE" }
  ],
  "drops": [
    {
      "title": "Specific garment name (e.g., 'Structured Ivory Linen Wrap Midi')",
      "role": "Hero Piece | Everyday Bestseller | Quick-Cash Entry | Statement Look | Matching Add-On | VIP Bespoke",
      "sourceTag": "Google Live | TrendiZip Gap | Local Event",
      "category": "Category name",
      "whyNow": "1 clear sentence on why buyers in ${loc.city} want this now",
      "fabric": "Specific fabric & finish",
      "priceMinGhs": 280,
      "priceMaxGhs": 420,
      "targetBuyer": "Specific buyer persona in ${loc.city}",
      "sizes": ["S", "M", "L", "XL"],
      "studioPrompt": "Detailed art-directed Fashion Studio photoshoot prompt describing model, pose, garment, lighting, and ${loc.city}-inspired editorial backdrop",
      "demandSignal": "Short badge e.g. 'Trending on Google in ${loc.city}' or 'Unmet TrendiZip search'"
    }
  ]
}
Include EXACTLY ${dropCount} distinct items in "drops".`;

      const visualPool = pulse.visualTrends.map((v) => v.imageUrl);
      const ROLES = [
        'Hero Piece',
        'Everyday Bestseller',
        'Quick-Cash Entry',
        'Statement Look',
        'Matching Add-On',
        'VIP Bespoke',
        'Weekend Edit',
        'Limited Edition',
      ];

      let parsed: {
        collectionName?: string;
        headline?: string;
        verdict?: string;
        launchPlan?: string;
        palette?: Array<{ name?: string; hex?: string }>;
        drops?: Array<Partial<DropRecommendation>>;
      } | null = null;

      try {
        const raw = await generateText(
          prompt,
          'You are a sharp, creative fashion director and merchandiser. Return strict valid JSON only.',
          { temperature: 0.55, maxTokens: 2400 }
        );
        parsed = extractJSON(raw);
      } catch (aiErr) {
        console.warn('[Market Drop Advisor AI fallback]:', aiErr);
      }

      const baseAvg = pulse.categoryBenchmarks[0]?.avgPrice || 380;
      const topGoogleTerm = pulse.googlePulse.liveSearches[0]?.term || `Trending ${loc.city} style`;
      const topGapTerm = pulse.unmetSearches[0]?.term || pulse.trendingSearches[0]?.term || 'Tailored Linen Set';
      const nextEventName = pulse.upcomingOccasions[0]?.name || `${loc.city} Weekend & Event Season`;

      const fallbackPool: Array<Omit<DropRecommendation, 'id' | 'imageUrl'>> = [
        {
          title: `Signature ${topGapTerm} Hero Edition`,
          role: 'Hero Piece',
          sourceTag: 'TrendiZip Gap',
          category: pulse.categoryBenchmarks[0]?.name || 'Ready-to-Wear',
          whyNow: `Shoppers are searching "${topGapTerm}" with very few options available right now.`,
          fabric: 'Breathable structured cotton-linen blend with clean lining',
          priceMinGhs: Math.round(baseAvg * 0.95),
          priceMaxGhs: Math.round(baseAvg * 1.25),
          targetBuyer: `Style-conscious shoppers in ${loc.city} looking for a standout piece`,
          sizes: ['S', 'M', 'L', 'XL'],
          studioPrompt: `Editorial studio fashion lookbook photograph of a tailored ${topGapTerm} on a confident model, warm sunlit architectural backdrop inspired by ${loc.city}, crisp natural daylight, luxury magazine finish`,
          demandSignal: `Unmet search: ${topGapTerm}`,
        },
        {
          title: `${loc.city} Everyday Relaxed Two-Piece`,
          role: 'Everyday Bestseller',
          sourceTag: 'Google Live',
          category: 'Sets & Co-ords',
          whyNow: `Live Google searches around "${topGoogleTerm}" show strong everyday demand in ${loc.city}.`,
          fabric: 'Soft washed linen with hidden side pockets',
          priceMinGhs: Math.round(baseAvg * 0.8),
          priceMaxGhs: Math.round(baseAvg * 1.05),
          targetBuyer: `Young professionals in ${loc.city} dressing from office to dinner`,
          sizes: ['XS', 'S', 'M', 'L', 'XL'],
          studioPrompt: `Minimalist fashion campaign shot of a relaxed ivory and sand two-piece co-ord set, soft golden daylight, clean boutique interior, effortless posture`,
          demandSignal: `Google live in ${loc.city}`,
        },
        {
          title: `Quick-Cash Ribbed Resort Tank & Wrap`,
          role: 'Quick-Cash Entry',
          sourceTag: 'Google Live',
          category: 'Essentials',
          whyNow: `Lower-priced entry pieces convert first-time buyers fast and grow repeat customers.`,
          fabric: 'Heavyweight stretch cotton rib with neat bound edges',
          priceMinGhs: Math.max(120, Math.round(baseAvg * 0.45)),
          priceMaxGhs: Math.max(210, Math.round(baseAvg * 0.65)),
          targetBuyer: 'First-time shoppers discovering your brand on mobile',
          sizes: ['XS', 'S', 'M', 'L', 'XL'],
          studioPrompt: `Clean bright e-commerce studio shot of a sculpted cotton rib top and wrap skirt in warm neutral tones, crisp shadows, high-end lookbook lighting`,
          demandSignal: 'Fast-turn entry price',
        },
        {
          title: `${nextEventName} Statement Silhouette`,
          role: 'Statement Look',
          sourceTag: 'Local Event',
          category: 'Occasionwear',
          whyNow: `Built for ${nextEventName} — shoppers start ordering statement outfits 2–4 weeks early.`,
          fabric: 'Structured satin crepe with subtle architectural drape',
          priceMinGhs: Math.round(baseAvg * 1.2),
          priceMaxGhs: Math.round(baseAvg * 1.6),
          targetBuyer: `Wedding, brunch, and evening guests in ${loc.label}`,
          sizes: ['S', 'M', 'L', 'XL', 'Custom'],
          studioPrompt: `High-fashion editorial portrait of a sculptural occasionwear silhouette in deep sapphire and warm gold tones, luxury gallery lighting, sharp fabric sheen`,
          demandSignal: nextEventName,
        },
        {
          title: `Coordinated Headwrap & Structured Tote Add-On`,
          role: 'Matching Add-On',
          sourceTag: 'TrendiZip Gap',
          category: 'Accessories',
          whyNow: `Easy basket-booster that pairs directly with the hero pieces in this capsule.`,
          fabric: 'Matching capsule offcut textile + stiffened canvas',
          priceMinGhs: 95,
          priceMaxGhs: 180,
          targetBuyer: 'Existing buyers adding a finishing touch at checkout',
          sizes: ['One Size'],
          studioPrompt: `Luxury flat-lay and still-life product photography of a structured fabric tote bag and matching silk-blend wrap on warm travertine stone, soft directional studio light`,
          demandSignal: 'High-margin basket add-on',
        },
        {
          title: `VIP Made-to-Measure Tailored Blazer Set`,
          role: 'VIP Bespoke',
          sourceTag: 'Google Live',
          category: 'Tailoring',
          whyNow: `Captures high-ticket clients in ${loc.city} willing to pay extra for custom fit.`,
          fabric: 'Medium-weight suiting wool-blend with satin piping',
          priceMinGhs: Math.round(baseAvg * 1.5),
          priceMaxGhs: Math.round(baseAvg * 2.1),
          targetBuyer: `Executives, grooms, and VIP event hosts in ${loc.label}`,
          sizes: ['M', 'L', 'XL', 'Custom'],
          studioPrompt: `Editorial menswear and womenswear tailoring portrait of a sharp double-breasted blazer set, warm sunlit gallery wall, ultra-clean luxury campaign lighting`,
          demandSignal: `High-ticket ${loc.city} demand`,
        },
        {
          title: `Breezy Weekend Resort Shirt Dress`,
          role: 'Weekend Edit',
          sourceTag: 'Google Live',
          category: 'Daywear',
          whyNow: `Effortless warm-weather silhouette that sells year-round across ${loc.country}.`,
          fabric: 'Crisp organic cotton poplin with mother-of-pearl buttons',
          priceMinGhs: Math.round(baseAvg * 0.75),
          priceMaxGhs: Math.round(baseAvg * 1.0),
          targetBuyer: 'Weekend brunch and travel shoppers',
          sizes: ['XS', 'S', 'M', 'L', 'XL'],
          studioPrompt: `Sunlit coastal resort fashion photograph of a crisp cotton poplin shirt dress with cinch belt, golden hour light, editorial movement`,
          demandSignal: 'Year-round warm-weather staple',
        },
        {
          title: `Numbered Limited-Run Atelier Piece`,
          role: 'Limited Edition',
          sourceTag: 'Local Event',
          category: 'Capsule Exclusive',
          whyNow: `A small batch of 10–15 numbered pieces creates urgency and drives social shares.`,
          fabric: 'Hand-finished woven accent panel on tailored drape',
          priceMinGhs: Math.round(baseAvg * 1.4),
          priceMaxGhs: Math.round(baseAvg * 1.85),
          targetBuyer: 'Loyal brand followers and fashion collectors',
          sizes: ['S', 'M', 'L', 'Custom'],
          studioPrompt: `Vogue-style studio portrait of a limited-edition hand-finished atelier garment with subtle woven texture, dramatic softbox lighting, rich color depth`,
          demandSignal: 'Scarcity & hype driver',
        },
      ].filter((item) => !excludeTitles.some((ex) => ex.toLowerCase() === item.title.toLowerCase()));

      const fallbackDrops: DropRecommendation[] = fallbackPool
        .slice(0, dropCount)
        .map((item, idx) => ({
          ...item,
          id: `drop-${Date.now()}-${idx + 1}`,
          imageUrl: visualPool[idx % Math.max(visualPool.length, 1)] || FALLBACK_VISUALS[idx % FALLBACK_VISUALS.length].imageUrl,
        }));

      const rawDrops =
        Array.isArray(parsed?.drops) && parsed.drops.length > 0 ? parsed.drops : fallbackDrops;

      const drops: DropRecommendation[] = rawDrops.slice(0, dropCount).map((d, idx) => ({
        id: `drop-${Date.now()}-${idx + 1}`,
        title: d.title || fallbackDrops[idx]?.title || `Capsule Piece ${idx + 1}`,
        role: d.role || ROLES[idx % ROLES.length],
        sourceTag: d.sourceTag || (idx % 2 === 0 ? 'Google Live' : 'TrendiZip Gap'),
        category: d.category || pulse.categoryBenchmarks[0]?.name || 'Apparel',
        whyNow: d.whyNow || fallbackDrops[idx]?.whyNow || 'Strong local buyer interest right now.',
        fabric: d.fabric || 'Breathable structured linen-cotton blend',
        priceMinGhs: Number(d.priceMinGhs) || Math.round(baseAvg * 0.85),
        priceMaxGhs: Number(d.priceMaxGhs) || Math.round(baseAvg * 1.25),
        targetBuyer: d.targetBuyer || `${loc.city} modern fashion shoppers`,
        sizes: Array.isArray(d.sizes) && d.sizes.length > 0 ? d.sizes : ['S', 'M', 'L', 'XL'],
        studioPrompt:
          d.studioPrompt ||
          `Editorial studio fashion lookbook photograph of ${d.title || 'this garment'}, warm natural daylight, luxury boutique backdrop`,
        imageUrl: visualPool[idx % Math.max(visualPool.length, 1)] || FALLBACK_VISUALS[idx % FALLBACK_VISUALS.length].imageUrl,
        demandSignal: d.demandSignal || `Live signal in ${loc.city}`,
      }));

      const defaultPalette: ColorSwatch[] = [
        { name: 'Warm Ivory', hex: '#F4EFE6' },
        { name: 'Deep Sapphire', hex: '#1D4ED8' },
        { name: 'Terracotta Sand', hex: '#C28562' },
        { name: 'Espresso Ink', hex: '#1E293B' },
      ];

      const palette: ColorSwatch[] =
        Array.isArray(parsed?.palette) && parsed.palette.length >= 3
          ? parsed.palette.slice(0, 4).map((p, i) => ({
              name: p.name || defaultPalette[i]?.name || 'Accent',
              hex:
                typeof p.hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(p.hex.trim())
                  ? p.hex.trim()
                  : defaultPalette[i]?.hex || '#2563EB',
            }))
          : defaultPalette;

      const response: DropAdvisorResponse = {
        question,
        locationLabel: loc.label,
        collectionName: parsed?.collectionName || `${loc.city} Smart Capsule`,
        headline: parsed?.headline || `A ${drops.length}-piece drop built for ${loc.label} right now`,
        verdict:
          parsed?.verdict ||
          `Combines what buyers in ${loc.label} are typing on Google with real TrendiZip demand gaps — giving you a balanced mix of hero looks, everyday sellers, and quick-cash pieces.`,
        launchPlan:
          parsed?.launchPlan ||
          `Shoot the Hero Piece first in Fashion Studio, tease it 5 days before payday, and open pre-orders for the VIP piece while stocking sizes S–XL on your Everyday Bestsellers.`,
        palette,
        drops,
        generatedAt: new Date().toISOString(),
      };

      return NextResponse.json(response);
    });
  } catch (error: unknown) {
    console.error('[Market Drop Advisor POST Error]:', error);
    const message = error instanceof Error ? error.message : 'Unable to generate drop plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
