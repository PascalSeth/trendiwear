import { planAccess } from '@/lib/seller-allowances'
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { startOfUtcDay } from '@/lib/tracking';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user from database using email
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, role: true, firstName: true, lastName: true, image: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get query parameters for date filtering
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || '30d'; // 7d, 30d, 90d, 1y
    const compare = searchParams.get('compare') === 'true' && !(await planAccess(user, 'Ultra'));

    const restricted = await planAccess(user, 'paid')
    if (restricted) return restricted

    // Calculate date range
    const now = new Date();
    const startDate = new Date();

    switch (period) {
      case '7d':
        startDate.setDate(now.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(now.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(now.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        startDate.setDate(now.getDate() - 30);
    }

    // Get professional profile
    const professionalProfile = await prisma.professionalProfile.findUnique({
      where: { userId: user.id },
      select: { 
        id: true, 
        businessName: true,
        rating: true,
        specialization: {
          select: { name: true }
        }
      }
    });

    const effectiveProfile = professionalProfile
      ? { ...professionalProfile, image: user.image || '/logo3d.jpg' }
      : {
          id: user.id,
          businessName: user.role === 'SUPER_ADMIN' ? 'TrendiZip Executive Intelligence' : (user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Platform Store'),
          image: user.image || '/logo3d.jpg',
          rating: 5.0,
          specialization: { name: 'Operations & Analytics' }
        };

    // Get products owned by this professional (or all platform active products for super admin/admin)
    const productWhere: Record<string, unknown> = { isActive: true };
    if (professionalProfile) {
      productWhere.professionalId = user.id;
    }

    const products = await prisma.product.findMany({
      where: productWhere,
      select: {
        id: true,
        name: true,
        price: true,
        viewCount: true,
        wishlistCount: true,
        cartCount: true,
        soldCount: true
      }
    });

    const productIds = products.map(p => p.id);

    // Get search analytics for this professional's products
    const searchAnalytics = await prisma.userSearch.groupBy({
      by: ['searchTerm', 'category'],
      where: {
        searchedAt: {
          gte: startDate
        }
      },
      _count: {
        id: true
      },
      orderBy: {
        _count: {
          id: 'desc'
        }
      },
      take: 10
    });

    // Daily rollups (one row per product per UTC day) summed for the selected period
    const perfGroups = productIds.length > 0
      ? await prisma.productPerformance.groupBy({
          by: ['productId'],
          where: { productId: { in: productIds }, date: { gte: startOfUtcDay(startDate) } },
          _sum: { views: true, searches: true, wishlists: true, cartAdds: true }
        })
      : [];

    // Get user movements for this professional's products
    const userMovements = await prisma.userMovement.groupBy({
      by: ['action', 'targetType'],
      where: {
        action: { in: ['VIEW_PRODUCT', 'ADD_TO_WISHLIST', 'ADD_TO_CART'] },
        targetId: {
          in: productIds
        },
        createdAt: {
          gte: startDate
        }
      },
      _count: {
        id: true
      }
    });

    // Get order analytics
    const orderWhere: Record<string, unknown> = {
      // Only real, paid sales: unpaid, cancelled and refunded items never count as revenue
      status: { notIn: ['CANCELLED', 'REFUNDED'] },
      order: {
        paymentStatus: 'PAID',
        createdAt: {
          gte: startDate
        }
      }
    };
    if (professionalProfile) {
      orderWhere.professionalId = user.id;
    }

    const orders = await prisma.orderItem.findMany({
      where: orderWhere,
      include: {
        order: {
          select: {
            customerId: true,
            createdAt: true,
            totalPrice: true,
            status: true
          }
        },
        product: {
          select: {
            name: true,
            price: true
          }
        }
      }
    });

    // Calculate revenue by month for trend analysis
    const monthlyRevenue = orders.reduce((acc, item) => {
      const month = item.order.createdAt.toISOString().slice(0, 7); // YYYY-MM
      const itemRevenue = item.price * item.quantity;
      acc[month] = (acc[month] || 0) + itemRevenue;
      return acc;
    }, {} as Record<string, number>);

    // Get top products by revenue
    const topProducts = orders.reduce((acc, item) => {
      const productId = item.productId;
      if (!acc[productId]) {
        acc[productId] = {
          name: item.product.name,
          revenue: 0,
          orders: 0
        };
      }
      const itemRevenue = item.price * item.quantity;
      acc[productId].revenue += itemRevenue;
      acc[productId].orders += 1;
      return acc;
    }, {} as Record<string, { name: string; revenue: number; orders: number }>);

    const topProductsArray = Object.values(topProducts)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Funnel per product: rolled-up views/wishlists/carts + authoritative purchases from real orders
    const perfByProduct = new Map(perfGroups.map(g => [g.productId, g._sum]));
    const salesByProduct = new Map<string, { units: number; revenue: number; name: string; price: number }>();
    for (const item of orders) {
      const existing = salesByProduct.get(item.productId) || { units: 0, revenue: 0, name: item.product.name, price: item.product.price };
      existing.units += item.quantity;
      existing.revenue += item.price * item.quantity;
      salesByProduct.set(item.productId, existing);
    }
    const productById = new Map(products.map(p => [p.id, p]));
    const funnelIds = new Set([...perfByProduct.keys(), ...salesByProduct.keys()]);
    const allFunnel = [...funnelIds].map(id => {
      const perf = perfByProduct.get(id);
      const sales = salesByProduct.get(id);
      const info = productById.get(id);
      const views = perf?.views || 0;
      const purchases = sales?.units || 0;
      return {
        product: { name: info?.name || sales?.name || 'Unknown piece', price: info?.price ?? sales?.price ?? 0 },
        views,
        searches: perf?.searches || 0,
        wishlists: perf?.wishlists || 0,
        cartAdds: perf?.cartAdds || 0,
        purchases,
        revenue: sales?.revenue || 0,
        conversionRate: views > 0 ? Math.min((purchases / views) * 100, 100) : 0
      };
    });
    const productPerformance = [...allFunnel]
      .sort((a, b) => b.revenue - a.revenue || b.views - a.views)
      .slice(0, 10);

    // Period-based conversion: units sold in the window / de-duplicated product views in the window
    const totalViews = allFunnel.reduce((sum, row) => sum + row.views, 0);
    const totalCartAdds = allFunnel.reduce((sum, row) => sum + row.cartAdds, 0);
    const totalPurchases = orders.reduce((sum, item) => sum + item.quantity, 0);
    const conversionRate = totalViews > 0 ? Math.min((totalPurchases / totalViews) * 100, 100) : 0;

    // Get trending searches that might relate to this professional's products
    const trendingSearches = await prisma.trendingSearch.findMany({
      where: {
        lastSearched: {
          gte: startDate
        }
      },
      orderBy: {
        searchCount: 'desc'
      },
      take: 10
    });

    // Most viewed pieces in the period (real de-duplicated views; no estimated click numbers)
    const mostClickedProducts = allFunnel
      .filter(row => row.views > 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, 5)
      .map(row => ({
        name: row.product.name,
        views: row.views,
        cartAdds: row.cartAdds,
        purchases: row.purchases,
        ctr: row.views > 0 ? Math.min((row.purchases / row.views) * 100, 100) : 0
      }));

    // Calculate actual peak shopping hours from order data
    const orderHours = orders.map(order => {
      const hour = new Date(order.order.createdAt).getHours();
      return hour;
    });

    const hourCounts = orderHours.reduce((acc, hour) => {
      if (hour >= 6 && hour < 12) acc.morning++;
      else if (hour >= 12 && hour < 18) acc.afternoon++;
      else if (hour >= 18 && hour < 22) acc.evening++;
      else acc.night++;
      return acc;
    }, { morning: 0, afternoon: 0, evening: 0, night: 0 });

    const totalOrders = orders.length;
    const peakHours = {
      morning: totalOrders > 0 ? Math.round((hourCounts.morning / totalOrders) * 100) : 0,
      afternoon: totalOrders > 0 ? Math.round((hourCounts.afternoon / totalOrders) * 100) : 0,
      evening: totalOrders > 0 ? Math.round((hourCounts.evening / totalOrders) * 100) : 0,
      night: totalOrders > 0 ? Math.round((hourCounts.night / totalOrders) * 100) : 0
    };

    // Placeholder for seasonal insights - will be calculated after comparisonData
    let seasonalInsights: Array<{
      title: string;
      description: string;
      change: number;
      period: string;
    }> = [];

    // Add product category insights
    const categoryPerformance = await prisma.product.groupBy({
      by: ['categoryId'],
      where: {
        professionalId: user.id,
        createdAt: {
          gte: startDate
        }
      },
      _count: {
        id: true
      },
      _sum: {
        soldCount: true
      }
    });

    if (categoryPerformance.length > 0) {
      const topCategory = categoryPerformance
        .sort((a, b) => (b._sum.soldCount || 0) - (a._sum.soldCount || 0))[0];

      if (topCategory._sum.soldCount && topCategory._sum.soldCount > 0) {
        seasonalInsights.push({
          title: "Top Category Performance",
          description: `Best performing product category`,
          change: topCategory._sum.soldCount,
          period: "units sold in period"
        });
      }
    }

    // Compare with previous period if requested
    let comparisonData = null;
    if (compare) {
      const prevStartDate = new Date(startDate);
      const prevEndDate = new Date(startDate);

      if (period === '7d') {
        prevStartDate.setDate(prevStartDate.getDate() - 7);
      } else if (period === '30d') {
        prevStartDate.setDate(prevStartDate.getDate() - 30);
      } else if (period === '90d') {
        prevStartDate.setDate(prevStartDate.getDate() - 90);
      } else if (period === '1y') {
        prevStartDate.setFullYear(prevStartDate.getFullYear() - 1);
      }

      const prevOrderWhere: Record<string, unknown> = {
        status: { notIn: ['CANCELLED', 'REFUNDED'] },
        order: {
          paymentStatus: 'PAID',
          createdAt: {
            gte: prevStartDate,
            lt: prevEndDate
          }
        }
      };
      if (professionalProfile) {
        prevOrderWhere.professionalId = user.id;
      }

      const prevOrders = await prisma.orderItem.count({
        where: prevOrderWhere
      });

      const currentOrders = orders.length;
      const orderChange = prevOrders > 0 ? ((currentOrders - prevOrders) / prevOrders) * 100 : 0;

      comparisonData = {
        previousPeriod: {
          orders: prevOrders,
          period: `${prevStartDate.toISOString().slice(0, 10)} to ${prevEndDate.toISOString().slice(0, 10)}`
        },
        currentPeriod: {
          orders: currentOrders,
          period: `${startDate.toISOString().slice(0, 10)} to ${now.toISOString().slice(0, 10)}`
        },
        changes: {
          orders: orderChange
        }
      };
    }

    // Calculate seasonal insights from actual data
    seasonalInsights = [];

    // Get current period revenue vs previous period
    if (comparisonData) {
      seasonalInsights.push({
        title: "Period Performance",
        description: comparisonData.changes.orders >= 0 ? "Revenue increased this period" : "Revenue decreased this period",
        change: Math.round(comparisonData.changes.orders * 100) / 100,
        period: "vs previous period"
      });
    }

    // Calculate Q4 contribution if we're in Q4 or have historical data
    const currentQuarter = Math.floor(now.getMonth() / 3) + 1;
    if (currentQuarter === 4 || Object.keys(monthlyRevenue).length > 0) {
      const q4Months = Object.keys(monthlyRevenue).filter(month => {
        const monthNum = parseInt(month.split('-')[1], 10);
        return monthNum >= 10 && monthNum <= 12; // Oct, Nov, Dec
      });

      const q4Revenue = q4Months.reduce((sum, month) => sum + monthlyRevenue[month], 0);
      const totalRevenue = Object.values(monthlyRevenue).reduce((sum, rev) => sum + rev, 0);

      if (totalRevenue > 0) {
        const q4Percentage = (q4Revenue / totalRevenue) * 100;
        seasonalInsights.push({
          title: "Q4 Revenue Contribution",
          description: "Holiday season performance",
          change: Math.round(q4Percentage * 100) / 100,
          period: "of total revenue"
        });
      }
    }

    // Add discount analytics
    const discountAnalytics = await prisma.product.groupBy({
      by: ['professionalId'],
      where: {
        professionalId: user.id,
        OR: [
          { discountPercentage: { not: null } },
          { discountPrice: { not: null } },
          { isOnSale: true }
        ]
      },
      _count: {
        id: true
      },
      _sum: {
        soldCount: true
      }
    });

    const productsOnSale = discountAnalytics[0]?._count?.id || 0;
    const discountSales = discountAnalytics[0]?._sum?.soldCount || 0;

    // Add discount insights
    if (productsOnSale > 0) {
      seasonalInsights.push({
        title: "Products on Sale",
        description: `${productsOnSale} products currently discounted`,
        change: productsOnSale,
        period: "active discounts"
      });

      if (discountSales > 0) {
        seasonalInsights.push({
          title: "Discount Sales",
          description: "Units sold through discounts",
          change: discountSales,
          period: "discounted units"
        });
      }
    }

    // Calculate Customer Loyalty / Retention by actual customerId & distinct orders
    const customerStats = orders.reduce((acc, item) => {
      const customerId = item.order.customerId;
      if (!acc[customerId]) acc[customerId] = { revenue: 0, orderIds: new Set<string>() };
      acc[customerId].revenue += item.price * item.quantity;
      acc[customerId].orderIds.add(item.orderId);
      return acc;
    }, {} as Record<string, { revenue: number; orderIds: Set<string> }>);

    const totalCustomers = Object.keys(customerStats).length;
    const repeatCustomers = Object.values(customerStats).filter(c => c.orderIds.size > 1).length;
    const repeatCustomerRate = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;

    // Traffic attribution: normalised source stored at ingest (Internal, Direct, Instagram, WhatsApp...)
    const sourceGroups = await prisma.userMovement.groupBy({
      by: ['source'],
      where: {
        action: { in: ['VIEW_PRODUCT', 'VIEW_PROFESSIONAL'] },
        targetId: { in: professionalProfile ? [...productIds, user.id] : productIds },
        createdAt: { gte: startDate },
        source: { not: null }
      },
      _count: { id: true }
    });

    const trafficSources = sourceGroups.reduce((acc, group) => {
      if (group.source) acc[group.source] = group._count.id;
      return acc;
    }, {} as Record<string, number>);
    const trackedVisits = Object.values(trafficSources).reduce((sum, count) => sum + count, 0);
    const internalVisits = trafficSources['Internal'] || 0;

    // Storefront (profile) visits: daily rollup + distinct visitors
    const [profileDaily, profileVisitors, productVisitors] = await Promise.all([
      prisma.profileDailyStat.findMany({
        where: { professionalId: user.id, date: { gte: startOfUtcDay(startDate) } },
        orderBy: { date: 'asc' },
        select: { date: true, views: true }
      }),
      prisma.userMovement.findMany({
        where: { action: 'VIEW_PROFESSIONAL', targetId: user.id, createdAt: { gte: startDate } },
        distinct: ['visitorId'],
        select: { visitorId: true }
      }),
      productIds.length > 0
        ? prisma.userMovement.findMany({
            where: { action: 'VIEW_PRODUCT', targetId: { in: productIds }, createdAt: { gte: startDate } },
            distinct: ['visitorId'],
            select: { visitorId: true }
          })
        : Promise.resolve([])
    ]);
    const profileViews = {
      total: profileDaily.reduce((sum, row) => sum + row.views, 0),
      uniqueVisitors: profileVisitors.length,
      series: profileDaily.map(row => ({ date: row.date.toISOString().slice(0, 10), views: row.views }))
    };
    const productViews = {
      total: totalViews,
      uniqueVisitors: productVisitors.length,
      cartAdds: totalCartAdds
    };

    // Service Efficiency (Bespoke Analytics)
    const bespokeStats = await prisma.booking.findMany({
      where: {
        professionalId: user.id,
        isQuoteBased: true,
        createdAt: { gte: startDate }
      },
      select: { status: true, quoteStatus: true, paymentStatus: true }
    });

    const totalQuotesProvided = bespokeStats.filter(b => b.quoteStatus === 'QUOTE_PROVIDED').length;
    const acceptedQuotes = bespokeStats.filter(b => b.quoteStatus === 'QUOTE_PROVIDED' && (b.status === 'CONFIRMED' || b.status === 'IN_PROGRESS' || b.status === 'COMPLETED')).length;
    const quoteAcceptanceRate = totalQuotesProvided > 0 ? (acceptedQuotes / totalQuotesProvided) * 100 : 0;

    return NextResponse.json({
      period,
      dateRange: {
        start: startDate.toISOString(),
        end: now.toISOString()
      },
      overview: {
        totalProducts: products.length,
        totalRevenue: Object.values(monthlyRevenue).reduce((sum, rev) => sum + rev, 0),
        totalOrders: orders.length,
        conversionRate: Math.round(conversionRate * 100) / 100,
        avgOrderValue: orders.length > 0 ? Object.values(monthlyRevenue).reduce((sum, rev) => sum + rev, 0) / orders.length : 0,
        repeatCustomerRate: Math.round(repeatCustomerRate * 100) / 100
      },
      loyalty: {
        totalCustomers,
        repeatCustomers,
        repeatCustomerRate,
        clv: totalCustomers > 0 ? Object.values(customerStats).reduce((sum, c) => sum + c.revenue, 0) / totalCustomers : 0
      },
      attribution: {
        trafficSources,
        internalPercentage: trackedVisits > 0 ? (internalVisits / trackedVisits) * 100 : 0
      },
      profileViews,
      productViews,
      efficiency: {
        totalQuotesProvided,
        acceptedQuotes,
        quoteAcceptanceRate: Math.round(quoteAcceptanceRate * 100) / 100
      },
      topProducts: topProductsArray,
      monthlyRevenue,
      searchAnalytics,
      userMovements,
      trendingSearches,
      productPerformance,
      comparison: comparisonData,
      mostClickedProducts,
      peakHours,
      seasonalInsights,
      profile: {
        businessName: effectiveProfile.businessName,
        image: effectiveProfile.image,
        rating: effectiveProfile.rating,
        specialization: effectiveProfile.specialization?.name || 'Operations & Analytics'
      }
    });

  } catch (error) {
    console.error('Error fetching professional analytics:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}