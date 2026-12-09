// lib/ai/google-trends.ts
// Live, localized Google search & fashion news signals — zero API keys required.

export interface LocationContext {
  label: string;
  city: string;
  country: string;
  countryCode: string; // ISO-2 e.g. GH, NG, GB, US
  currency: string;
}

export interface GoogleSearchSuggestion {
  term: string;
  seed: string;
  source: 'google_search' | 'google_trends';
  traffic?: string;
}

export interface GoogleFashionHeadline {
  title: string;
  source: string;
  link: string;
  publishedAt: string;
}

export interface LocalizedGooglePulse {
  location: LocationContext;
  liveSearches: GoogleSearchSuggestion[];
  fashionHeadlines: GoogleFashionHeadline[];
  fetchedAt: string;
  liveConnected: boolean;
}

export const PRESET_LOCATIONS: LocationContext[] = [
  { label: 'Accra, Ghana', city: 'Accra', country: 'Ghana', countryCode: 'GH', currency: 'GH₵' },
  { label: 'Kumasi, Ghana', city: 'Kumasi', country: 'Ghana', countryCode: 'GH', currency: 'GH₵' },
  { label: 'Takoradi, Ghana', city: 'Takoradi', country: 'Ghana', countryCode: 'GH', currency: 'GH₵' },
  { label: 'Lagos, Nigeria', city: 'Lagos', country: 'Nigeria', countryCode: 'NG', currency: 'GH₵' },
  { label: 'Abuja, Nigeria', city: 'Abuja', country: 'Nigeria', countryCode: 'NG', currency: 'GH₵' },
  { label: 'London, UK', city: 'London', country: 'United Kingdom', countryCode: 'GB', currency: 'GH₵' },
  { label: 'New York, USA', city: 'New York', country: 'United States', countryCode: 'US', currency: 'GH₵' },
  { label: 'Nairobi, Kenya', city: 'Nairobi', country: 'Kenya', countryCode: 'KE', currency: 'GH₵' },
  { label: 'Johannesburg, SA', city: 'Johannesburg', country: 'South Africa', countryCode: 'ZA', currency: 'GH₵' },
];

const COUNTRY_LOOKUP: Array<{ keywords: string[]; country: string; code: string }> = [
  { keywords: ['ghana', 'accra', 'kumasi', 'takoradi', 'tamale', 'tema', 'cape coast', 'gh'], country: 'Ghana', code: 'GH' },
  { keywords: ['nigeria', 'lagos', 'abuja', 'port harcourt', 'ibadan', 'ng'], country: 'Nigeria', code: 'NG' },
  { keywords: ['uk', 'united kingdom', 'london', 'manchester', 'birmingham', 'gb'], country: 'United Kingdom', code: 'GB' },
  { keywords: ['usa', 'united states', 'new york', 'atlanta', 'houston', 'los angeles', 'us'], country: 'United States', code: 'US' },
  { keywords: ['kenya', 'nairobi', 'mombasa', 'ke'], country: 'Kenya', code: 'KE' },
  { keywords: ['south africa', 'johannesburg', 'cape town', 'durban', 'za'], country: 'South Africa', code: 'ZA' },
  { keywords: ['canada', 'toronto', 'vancouver', 'montreal', 'ca'], country: 'Canada', code: 'CA' },
  { keywords: ['france', 'paris', 'fr'], country: 'France', code: 'FR' },
];

export function resolveLocationContext(raw?: string | null): LocationContext {
  const cleaned = (raw || '').trim();
  if (!cleaned) return PRESET_LOCATIONS[0];

  const lower = cleaned.toLowerCase();
  const exactPreset = PRESET_LOCATIONS.find(
    (p) =>
      p.label.toLowerCase() === lower ||
      p.city.toLowerCase() === lower
  );
  if (exactPreset) return exactPreset;

  const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
  const city = parts[0] || 'Accra';

  for (const entry of COUNTRY_LOOKUP) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      const label =
        city.toLowerCase() === entry.country.toLowerCase()
          ? entry.country
          : `${city}, ${entry.country}`;
      return {
        label,
        city,
        country: entry.country,
        countryCode: entry.code,
        currency: 'GH₵',
      };
    }
  }

  const country = parts[1] || 'Ghana';
  return {
    label: parts.length > 1 ? `${city}, ${country}` : `${city}, Ghana`,
    city,
    country,
    countryCode: 'GH',
    currency: 'GH₵',
  };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TrendiZipMarketPulse/1.0)',
        Accept: 'application/json, application/xml, text/xml, */*',
      },
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGoogleAutocomplete(
  seed: string,
  countryCode: string
): Promise<GoogleSearchSuggestion[]> {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=${encodeURIComponent(
      countryCode
    )}&q=${encodeURIComponent(seed)}`;
    const res = await fetchWithTimeout(url, 3200);
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[1])) return [];

    return (data[1] as unknown[])
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 2)
      .slice(0, 5)
      .map((term) => ({
        term: term.trim(),
        seed,
        source: 'google_search' as const,
      }));
  } catch {
    return [];
  }
}

async function fetchGoogleDailyTrends(countryCode: string): Promise<GoogleSearchSuggestion[]> {
  try {
    const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(countryCode)}`;
    const res = await fetchWithTimeout(url, 3500);
    if (!res.ok) return [];
    const xml = await res.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

    const results: GoogleSearchSuggestion[] = [];
    for (const item of itemMatches.slice(0, 10)) {
      const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/);
      const trafficMatch = item.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/);
      if (!titleMatch?.[1]) continue;
      const term = decodeXmlEntities(titleMatch[1]);
      if (!term) continue;
      results.push({
        term,
        seed: 'Google Trends Today',
        source: 'google_trends',
        traffic: trafficMatch?.[1] ? decodeXmlEntities(trafficMatch[1]) : undefined,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchGoogleFashionNews(
  location: LocationContext
): Promise<GoogleFashionHeadline[]> {
  try {
    const query = `fashion OR clothing OR designer OR style "${location.city}" OR "${location.country}"`;
    const cc = location.countryCode.toUpperCase();
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=en-${cc}&gl=${cc}&ceid=${cc}:en`;
    const res = await fetchWithTimeout(url, 3800);
    if (!res.ok) return [];
    const xml = await res.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

    const headlines: GoogleFashionHeadline[] = [];
    for (const item of itemMatches.slice(0, 6)) {
      const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = item.match(/<link>([\s\S]*?)<\/link>/);
      const sourceMatch = item.match(/<source[^>]*>([\s\S]*?)<\/source>/);
      const pubDateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      if (!titleMatch?.[1] || !linkMatch?.[1]) continue;

      const rawTitle = decodeXmlEntities(titleMatch[1]);
      const sourceName = sourceMatch?.[1]
        ? decodeXmlEntities(sourceMatch[1])
        : 'Google News';
      // Remove trailing " - Source" if already shown separately
      const cleanTitle = rawTitle.endsWith(` - ${sourceName}`)
        ? rawTitle.slice(0, -(sourceName.length + 3))
        : rawTitle;

      headlines.push({
        title: cleanTitle,
        source: sourceName,
        link: decodeXmlEntities(linkMatch[1]),
        publishedAt: pubDateMatch?.[1] ? decodeXmlEntities(pubDateMatch[1]) : '',
      });
    }
    return headlines;
  } catch {
    return [];
  }
}

export async function fetchLocalizedGooglePulse(
  rawLocation?: string | null,
  specialization?: string | null
): Promise<LocalizedGooglePulse> {
  const location = resolveLocationContext(rawLocation);
  const spec = (specialization || '').trim();
  const year = new Date().getFullYear();

  const seeds = [
    `trending fashion ${location.country} ${year}`,
    `popular dresses ${location.city}`,
    `wedding guest outfit ${location.country}`,
    `menswear styles ${location.country}`,
    spec && spec.toLowerCase() !== 'fashion studio'
      ? `${spec} styles ${location.country}`
      : `streetwear brands ${location.city}`,
  ];

  const [autocompleteResults, dailyTrends, fashionHeadlines] = await Promise.all([
    Promise.all(seeds.map((s) => fetchGoogleAutocomplete(s, location.countryCode))),
    fetchGoogleDailyTrends(location.countryCode),
    fetchGoogleFashionNews(location),
  ]);

  // Deduplicate live Google searches cleanly
  const seen = new Set<string>();
  const liveSearches: GoogleSearchSuggestion[] = [];

  for (const batch of autocompleteResults) {
    for (const item of batch) {
      const key = item.term.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      liveSearches.push(item);
    }
  }

  // Add top 4 daily trends from Google Trends RSS (if any)
  for (const trend of dailyTrends.slice(0, 4)) {
    const key = trend.term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    liveSearches.push(trend);
  }

  return {
    location,
    liveSearches: liveSearches.slice(0, 14),
    fashionHeadlines: fashionHeadlines.slice(0, 5),
    fetchedAt: new Date().toISOString(),
    liveConnected: liveSearches.length > 0 || fashionHeadlines.length > 0,
  };
}
