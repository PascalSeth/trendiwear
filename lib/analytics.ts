import { prisma } from './prisma';

/**
 * Search tracking only. Views, profile visits, cart and wishlist events live in lib/tracking.ts.
 */
export class AnalyticsTracker {
  static async trackSearch(
    userId: string | null,
    searchTerm: string,
    category?: string,
    resultsCount: number = 0,
    sessionId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const term = searchTerm.trim().toLowerCase().slice(0, 120);
    if (!term) return;

    try {
      await prisma.userSearch.create({
        data: { userId, searchTerm: term, category, resultsCount, sessionId, ipAddress, userAgent },
      });

      await prisma.trendingSearch.upsert({
        where: { searchTerm: term },
        update: { searchCount: { increment: 1 } },
        create: { searchTerm: term, category },
      });
    } catch (error) {
      console.error('Error tracking search:', error);
    }
  }
}
