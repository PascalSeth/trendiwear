import { prisma } from "@/lib/prisma";
import Image from "next/image";
import Link from "next/link";
import { Role, ProfessionalProfile } from "@prisma/client";
import SuperAdminDashboard from "@/app/dashboard/components/SuperAdminDashboard";
import SetupGuide from "@/app/dashboard/components/SetupGuide";
import { MerchantWalletOverview } from "@/app/dashboard/components/MerchantWalletOverview";
import { CopyStudioLinkButton } from "@/app/dashboard/components/CopyStudioLinkButton";
import { getAuthSession } from "@/lib/auth";
import { getCurrencySymbolFromCode } from "@/lib/currency";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Aperture,
  BarChart3,
  Calendar,
  CheckCircle2,
  DollarSign,
  Eye,
  Heart,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Star,
  Store,
  TrendingUp,
  Truck,
} from "lucide-react";

interface CataloguePiece {
  id: string;
  name: string;
  image: string | null;
  price: number;
  views: number;
  wishlists: number;
  sold: number;
  stock: number;
  isPreorder: boolean;
}

interface RecentOrderItem {
  id: string;
  orderId: string;
  shortId: string;
  productName: string;
  productImage: string | null;
  customerName: string;
  customerImage: string | null;
  quantity: number;
  size: string | null;
  color: string | null;
  amount: number;
  status: string;
  createdAt: Date;
}

interface UpcomingBookingItem {
  id: string;
  customerName: string;
  serviceName: string;
  bookingDate: Date;
  status: string;
}

interface DailyPoint {
  label: string;
  revenue: number;
  orders: number;
}

interface DashboardData {
  metrics: {
    totalRevenue: number;
    escrowBalance: number;
    completedOrders: number;
    avgRating: number;
    totalReviews: number;
    activeCustomers: number;
    orderChange: number;
    totalProductsCount: number;
    totalServicesCount: number;
    totalViews: number;
    totalSavesAndCarts: number;
  };
  pipeline: {
    toShip: number;
    inTransit: number;
    deliveredAllTime: number;
    pendingBookings: number;
    lowStock: number;
  };
  setupStatus: {
    hasProductsOrServices: boolean;
  };
  dailySeries: DailyPoint[];
  catalogueSpotlight: CataloguePiece[];
  recentOrders: RecentOrderItem[];
  upcomingBookings: UpcomingBookingItem[];
  currency: string;
}

function formatStatusLabel(status: string) {
  return status
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

function statusPillClasses(status: string) {
  switch (status) {
    case "DELIVERED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    case "SHIPPED":
    case "IN_TRANSIT":
    case "READY_FOR_DELIVERY":
    case "READY_FOR_PICKUP":
      return "bg-sky-50 text-sky-700 border-sky-200/80";
    case "CANCELLED":
    case "REFUNDED":
      return "bg-slate-100 text-slate-500 border-slate-200";
    default:
      return "bg-[#EFF6FF] text-[#2563EB] border-blue-200";
  }
}

function buildSparklinePaths(series: DailyPoint[], width = 420, height = 84) {
  const padX = 8;
  const padTop = 12;
  const padBottom = 10;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;
  const maxVal = Math.max(...series.map((d) => d.revenue), 1);
  const step = series.length > 1 ? innerW / (series.length - 1) : innerW;

  const points = series.map((d, idx) => {
    const x = padX + idx * step;
    const ratio = d.revenue / maxVal;
    const y = padTop + innerH - ratio * innerH;
    return { x, y, revenue: d.revenue, label: d.label };
  });

  if (points.length === 0) {
    return { line: "", area: "", points: [], baselineY: height - padBottom };
  }

  let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = ((curr.x + next.x) / 2).toFixed(1);
    line += ` C ${midX} ${curr.y.toFixed(1)}, ${midX} ${next.y.toFixed(1)}, ${next.x.toFixed(
      1
    )} ${next.y.toFixed(1)}`;
  }

  const baselineY = height - padBottom;
  const last = points[points.length - 1];
  const first = points[0];
  const area = `${line} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;

  return { line, area, points, baselineY };
}

function ProfessionalBusinessDashboard({
  professionalProfile,
  studioAvatar,
  dashboardData,
}: {
  professionalProfile: ProfessionalProfile & { specialization: { name: string } };
  studioAvatar: string | null;
  dashboardData: DashboardData;
}) {
  const formatSpecialization = (name: string) =>
    name
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");

  const currencySymbol = getCurrencySymbolFromCode(dashboardData.currency);
  const withdrawableBalance = professionalProfile.accountBalance || 0;
  const {
    metrics,
    pipeline,
    dailySeries,
    catalogueSpotlight,
    recentOrders,
    upcomingBookings,
  } = dashboardData;

  const chart = buildSparklinePaths(dailySeries);
  const lastPoint = chart.points[chart.points.length - 1];
  const fourteenDayRevenue = dailySeries.reduce((s, d) => s + d.revenue, 0);

  const initials = professionalProfile.businessName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  // Only show actionable alert banners when there is genuinely pending work (> 0)
  const urgentActions = [
    pipeline.toShip > 0 && {
      label: `${pipeline.toShip} order${pipeline.toShip === 1 ? "" : "s"} waiting to pack & ship`,
      cta: "Fulfill now",
      href: "/dashboard/orders",
      icon: Package,
      tone: "blue" as const,
    },
    pipeline.pendingBookings > 0 && {
      label: `${pipeline.pendingBookings} client fitting${
        pipeline.pendingBookings === 1 ? "" : "s"
      } scheduled`,
      cta: "View bookings",
      href: "/dashboard/bookings",
      icon: Calendar,
      tone: "blue" as const,
    },
    pipeline.lowStock > 0 && {
      label: `${pipeline.lowStock} piece${pipeline.lowStock === 1 ? "" : "s"} running low on stock`,
      cta: "Restock",
      href: "/dashboard/catalogue/products",
      icon: AlertTriangle,
      tone: "amber" as const,
    },
  ].filter(Boolean) as Array<{
    label: string;
    cta: string;
    href: string;
    icon: typeof Package;
    tone: "blue" | "amber";
  }>;

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 p-4 sm:p-6 font-sans">
      {/* ── 1. TOP COMMAND BENTO STAGE (STUDIO IDENTITY & PULSE + TREASURY) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* LEFT (7 cols): Visual Studio Identity + 14-Day Blue-Glow Sales Pulse */}
        <section
          aria-label="Studio identity and sales pulse"
          className="xl:col-span-7 relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_45px_-24px_rgba(37,99,235,0.2)] flex flex-col justify-between"
        >
          {/* Visual Cover / Studio Banner Strip */}
          <div>
            <div className="relative h-20 sm:h-24 w-full overflow-hidden bg-gradient-to-r from-[#EFF6FF] via-[#DBEAFE]/75 to-[#F8FAFC] border-b border-slate-100">
              {professionalProfile.coverImage ? (
                <>
                  <Image
                    src={professionalProfile.coverImage}
                    alt=""
                    fill
                    sizes="(max-width: 1280px) 100vw, 720px"
                    className="object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-white via-white/35 to-slate-950/15" />
                </>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute -right-10 -top-12 h-44 w-64 rounded-full bg-blue-400/20 blur-3xl"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute left-12 -top-8 h-32 w-48 rounded-full bg-sky-300/25 blur-2xl"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-[0.22]"
                    style={{
                      backgroundImage:
                        "radial-gradient(rgba(37,99,235,0.4) 0.75px, transparent 0.75px)",
                      backgroundSize: "16px 16px",
                    }}
                  />
                </>
              )}

              {/* Quick Top-Right Actions Floating Over Banner */}
              <div className="absolute top-3 right-3 sm:right-4 flex items-center gap-2 z-10">
                {professionalProfile.slug && (
                  <Link
                    href={`/tz/${professionalProfile.slug}`}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white/95 hover:bg-white text-slate-700 hover:text-[#2563EB] border border-slate-200/80 text-[11px] font-semibold shadow-2xs backdrop-blur-md transition-colors"
                  >
                    <span>Open Shop</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                )}
                <Link
                  href="/dashboard/catalogue/products/add-product"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold shadow-[0_8px_18px_-4px_rgba(37,99,235,0.55)] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Listing</span>
                </Link>
              </div>
            </div>

            {/* Overlapping Avatar + Studio Identity Bar */}
            <div className="px-5 sm:px-6 -mt-8 sm:-mt-9 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex items-end gap-3.5 min-w-0">
                <div className="relative h-16 w-16 sm:h-[68px] sm:w-[68px] rounded-2xl overflow-hidden bg-white ring-4 ring-white shadow-md border border-slate-200/80 shrink-0">
                  {studioAvatar ? (
                    <Image
                      src={studioAvatar}
                      alt={professionalProfile.businessName}
                      fill
                      sizes="68px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-white flex items-center justify-center font-serif text-lg font-semibold">
                      {initials || <Store className="h-5 w-5" />}
                    </div>
                  )}
                </div>

                <div className="pb-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-serif text-xl sm:text-2xl font-normal text-slate-950 tracking-tight truncate">
                      {professionalProfile.businessName}
                    </h1>
                    {professionalProfile.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200/80">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/70">
                      <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                      {metrics.avgRating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {formatSpecialization(professionalProfile.specialization?.name || "Studio")}
                    {professionalProfile.location ? ` · ${professionalProfile.location}` : ""}
                  </p>
                </div>
              </div>

              {professionalProfile.slug && (
                <div className="self-start sm:self-end">
                  <CopyStudioLinkButton slug={professionalProfile.slug} />
                </div>
              )}
            </div>
          </div>

          {/* 14-Day Blue-Glow Revenue Pulse Chart */}
          <div className="px-5 sm:px-6 pt-5 pb-4 space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400 font-semibold">
                  30-Day Studio Sales
                </span>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 tabular-nums leading-none">
                    {currencySymbol}{" "}
                    {metrics.totalRevenue.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                      metrics.orderChange >= 0
                        ? "bg-[#EFF6FF] text-[#2563EB]"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {metrics.orderChange >= 0
                      ? `+${metrics.orderChange}%`
                      : `${metrics.orderChange}%`}{" "}
                    vs prior 30d
                  </span>
                </div>
              </div>

              <span className="text-[11px] text-slate-400 font-mono">
                14d pulse:{" "}
                <strong className="text-slate-700 font-semibold">
                  {currencySymbol} {fourteenDayRevenue.toFixed(0)}
                </strong>
              </span>
            </div>

            {/* Responsive SVG Blue-Glow Sparkline */}
            <div className="relative pt-1">
              <svg
                viewBox="0 0 420 84"
                className="w-full h-[76px] sm:h-[84px] overflow-visible"
                role="img"
                aria-label="14-day studio revenue trend"
              >
                <defs>
                  <linearGradient id="studioBlueArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                  </linearGradient>
                  <filter id="blueLineGlow" x="-10%" y="-30%" width="120%" height="160%">
                    <feDropShadow
                      dx="0"
                      dy="4"
                      stdDeviation="4"
                      floodColor="#2563EB"
                      floodOpacity="0.32"
                    />
                  </filter>
                </defs>

                <line
                  x1="8"
                  y1="16"
                  x2="412"
                  y2="16"
                  stroke="#F1F5F9"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <line
                  x1="8"
                  y1="45"
                  x2="412"
                  y2="45"
                  stroke="#F1F5F9"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <line
                  x1="8"
                  y1={chart.baselineY}
                  x2="412"
                  y2={chart.baselineY}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />

                {chart.points.map((pt, idx) => {
                  const barH = Math.max(2, chart.baselineY - pt.y);
                  return (
                    <rect
                      key={idx}
                      x={pt.x - 3}
                      y={chart.baselineY - barH}
                      width="6"
                      height={barH}
                      rx="3"
                      fill={pt.revenue > 0 ? "rgba(37,99,235,0.14)" : "rgba(148,163,184,0.18)"}
                    />
                  );
                })}

                {chart.area && <path d={chart.area} fill="url(#studioBlueArea)" />}
                {chart.line && (
                  <path
                    d={chart.line}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    filter="url(#blueLineGlow)"
                  />
                )}

                {lastPoint && (
                  <g>
                    <circle
                      cx={lastPoint.x}
                      cy={lastPoint.y}
                      r="6"
                      fill="#2563EB"
                      fillOpacity="0.18"
                    />
                    <circle
                      cx={lastPoint.x}
                      cy={lastPoint.y}
                      r="3.2"
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </g>
                )}
              </svg>

              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-0.5">
                <span>{dailySeries[0]?.label || "14d ago"}</span>
                <span>{dailySeries[Math.floor(dailySeries.length / 2)]?.label || ""}</span>
                <span className="text-[#2563EB] font-semibold">Today</span>
              </div>
            </div>
          </div>

          {/* Live 4-Metric Shopper Traction Footer */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-t border-slate-100 bg-[#F8FAFC]/80">
            <div className="px-4 py-3">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Shop Views
              </span>
              <span className="mt-0.5 block text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                {metrics.totalViews.toLocaleString()}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Saved &amp; Carts
              </span>
              <span className="mt-0.5 block text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                {metrics.totalSavesAndCarts.toLocaleString()}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Delivered
              </span>
              <span className="mt-0.5 block text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                {pipeline.deliveredAllTime}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Active Items
              </span>
              <span className="mt-0.5 block text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                {metrics.totalProductsCount + metrics.totalServicesCount}
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT (5 cols): Sapphire Blue-Glow Studio Treasury */}
        <div className="xl:col-span-5">
          <MerchantWalletOverview
            initialWithdrawableBalance={withdrawableBalance}
            escrowHeldBalance={metrics.escrowBalance}
            currencySymbol={currencySymbol}
            momoNumber={professionalProfile.momoNumber || ""}
            momoProvider={professionalProfile.momoProvider || "MTN"}
          />
        </div>
      </div>

      {/* Onboarding Checklist (renders ONLY while steps remain incomplete) */}
      <SetupGuide
        isVerified={professionalProfile.isVerified}
        paymentSetupComplete={professionalProfile.paymentSetupComplete}
        hasProductsOrServices={dashboardData.setupStatus.hasProductsOrServices}
      />

      {/* Dynamic Urgent Action Strip — ONLY renders when something genuinely needs action (> 0)! */}
      {urgentActions.length > 0 && (
        <section
          aria-label="Needs your attention"
          className="flex flex-wrap items-center gap-2.5"
        >
          {urgentActions.map((item) => {
            const Icon = item.icon;
            const isAmber = item.tone === "amber";
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`group inline-flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-all ${
                  isAmber
                    ? "bg-amber-50/90 border-amber-200 text-amber-950 hover:border-amber-400"
                    : "bg-[#EFF6FF] border-[#2563EB]/30 text-slate-900 hover:border-[#2563EB] shadow-[0_6px_18px_-8px_rgba(37,99,235,0.35)]"
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                    isAmber ? "bg-amber-500 text-white" : "bg-[#2563EB] text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span>{item.label}</span>
                <span
                  className={`font-semibold inline-flex items-center gap-0.5 ${
                    isAmber ? "text-amber-800" : "text-[#2563EB]"
                  }`}
                >
                  {item.cta}
                  <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            );
          })}
        </section>
      )}

      {/* ── 2. VISUAL STUDIO RACK — EDITORIAL GARMENT GALLERY ── */}
      <section
        aria-label="Studio catalogue lookbook"
        className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#2563EB] font-semibold">
              Studio Rack
            </span>
            <h2 className="font-serif text-lg sm:text-xl font-normal text-slate-950 leading-tight mt-0.5">
              Your pieces &amp; shopper interest
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/catalogue/products"
              className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:border-[#2563EB]/35 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors"
            >
              <span>Manage all ({metrics.totalProductsCount})</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {catalogueSpotlight.map((piece) => {
            const isLow = !piece.isPreorder && piece.stock <= 3;
            return (
              <Link
                key={piece.id}
                href={`/dashboard/catalogue/products/edit/${piece.id}`}
                className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-100 shadow-2xs hover:shadow-[0_18px_36px_-16px_rgba(37,99,235,0.32)] hover:border-[#2563EB]/40 transition-all"
              >
                {piece.image ? (
                  <Image
                    src={piece.image}
                    alt={piece.name}
                    fill
                    sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 24vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-100 to-slate-200 text-slate-400">
                    <ShoppingBag className="h-7 w-7 mb-1.5 opacity-50" />
                    <span className="text-[11px] font-medium">No photo</span>
                  </div>
                )}

                {/* Top Floating Stock & Price Pills */}
                <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5 z-10">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md border ${
                      piece.isPreorder
                        ? "bg-[#2563EB]/90 text-white border-white/20"
                        : isLow
                          ? "bg-amber-500/95 text-white border-white/20"
                          : "bg-white/90 text-slate-800 border-white/60"
                    }`}
                  >
                    {piece.isPreorder
                      ? "Pre-order"
                      : isLow
                        ? `${piece.stock} left`
                        : `${piece.stock} in stock`}
                  </span>

                  <span className="rounded-full bg-slate-950/75 text-white backdrop-blur-md px-2.5 py-0.5 text-[10.5px] font-bold tabular-nums border border-white/15">
                    {currencySymbol} {piece.price.toFixed(0)}
                  </span>
                </div>

                {/* Bottom Gradient Scrim + Garment Details & Traction */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-3.5 pt-10 text-white">
                  <p className="font-serif text-sm sm:text-[15px] font-normal leading-snug truncate">
                    {piece.name}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-slate-200/90">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3 text-sky-300" />
                        {piece.views}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3 w-3 text-rose-300" />
                        {piece.wishlists}
                      </span>
                    </div>
                    {piece.sold > 0 ? (
                      <span className="rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 px-2 py-0.5 text-[10px] font-semibold">
                        {piece.sold} sold
                      </span>
                    ) : (
                      <span className="text-[10px] text-sky-200 opacity-0 group-hover:opacity-100 transition-opacity font-medium">
                        Edit &rarr;
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}

          {/* Architectural "+ Add Next Piece" Card Slot when < 4 items */}
          {catalogueSpotlight.length < 4 && (
            <Link
              href="/dashboard/catalogue/products/add-product"
              className="group aspect-[4/5] rounded-2xl border border-dashed border-blue-300/80 bg-gradient-to-b from-[#EFF6FF]/60 to-[#F8FAFC] hover:from-[#EFF6FF] hover:to-white hover:border-[#2563EB] p-4 flex flex-col items-center justify-center text-center transition-all"
            >
              <div className="h-11 w-11 rounded-2xl bg-white border border-blue-200 text-[#2563EB] shadow-2xs flex items-center justify-center mb-3 group-hover:bg-[#2563EB] group-hover:text-white group-hover:scale-105 transition-all">
                <Plus className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-slate-900 group-hover:text-[#2563EB]">
                Add a new piece
              </p>
              <p className="text-[11px] text-slate-400 mt-1 max-w-[150px] leading-relaxed">
                Upload photos, sizes &amp; pricing to grow your shop
              </p>
            </Link>
          )}

          {/* Companion AI Photoshoot Slot when <= 2 items so the 4-col rack always looks rich */}
          {catalogueSpotlight.length <= 2 && (
            <Link
              href="/dashboard/ai/visual-studio"
              className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-blue-500/20 bg-gradient-to-br from-[#0B1528] via-[#163175] to-[#2563EB] p-4 flex flex-col justify-between text-white shadow-[0_14px_34px_-16px_rgba(37,99,235,0.5)] transition-all hover:-translate-y-0.5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-sky-400/30 blur-2xl"
              />
              <div className="relative z-10 flex items-center justify-between">
                <span className="rounded-full bg-white/15 border border-white/20 px-2.5 py-0.5 text-[9.5px] font-mono uppercase tracking-wider text-sky-100">
                  AI Lookbook
                </span>
                <div className="h-8 w-8 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
                  <Aperture className="h-4 w-4 text-sky-200" />
                </div>
              </div>

              <div className="relative z-10 space-y-1.5">
                <h3 className="font-serif text-base font-normal leading-snug">
                  Turn phone shots into editorial model photos
                </h3>
                <p className="text-[11px] text-sky-100/80 leading-relaxed">
                  Generate studio backgrounds &amp; colorways in Fashion Studio.
                </p>
                <span className="pt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-white">
                  Open Studio <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          )}
        </div>
      </section>

      {/* ── 3. LOWER SPLIT: ALL-TIME ORDERS & PIPELINE (7) + STUDIO GROWTH DOCK (5) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (7 cols): Fulfillment Pipeline + All-Time Recent Orders */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#2563EB] font-semibold">
                  Order Ledger
                </span>
                <h2 className="font-serif text-lg sm:text-xl font-normal text-slate-950 leading-tight mt-0.5">
                  Fulfillment &amp; recent sales
                </h2>
              </div>

              <Link
                href="/dashboard/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
              >
                <span>Order board</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Integrated 3-Stage Fulfillment Pipeline Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F8FAFC] border border-slate-200/70 p-2">
              <Link
                href="/dashboard/orders"
                className={`rounded-xl px-3 py-2 flex items-center justify-between transition-colors ${
                  pipeline.toShip > 0
                    ? "bg-[#2563EB] text-white shadow-2xs"
                    : "bg-white border border-slate-200/60 text-slate-700 hover:border-[#2563EB]/35"
                }`}
              >
                <span className="text-[11px] font-medium truncate">To pack</span>
                <span className="text-xs font-bold tabular-nums ml-1.5">{pipeline.toShip}</span>
              </Link>

              <Link
                href="/dashboard/orders"
                className={`rounded-xl px-3 py-2 flex items-center justify-between transition-colors ${
                  pipeline.inTransit > 0
                    ? "bg-sky-500 text-white shadow-2xs"
                    : "bg-white border border-slate-200/60 text-slate-700 hover:border-[#2563EB]/35"
                }`}
              >
                <span className="text-[11px] font-medium truncate flex items-center gap-1">
                  <Truck className="h-3 w-3 hidden sm:inline opacity-70" />
                  In transit
                </span>
                <span className="text-xs font-bold tabular-nums ml-1.5">{pipeline.inTransit}</span>
              </Link>

              <Link
                href="/dashboard/orders"
                className="rounded-xl px-3 py-2 bg-white border border-slate-200/60 text-slate-700 hover:border-[#2563EB]/35 flex items-center justify-between transition-colors"
              >
                <span className="text-[11px] font-medium truncate">Delivered</span>
                <span className="text-xs font-bold text-emerald-700 tabular-nums ml-1.5">
                  {pipeline.deliveredAllTime}
                </span>
              </Link>
            </div>

            {/* All-Time Recent Orders List */}
            {recentOrders.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href="/dashboard/orders"
                    className="group flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 hover:bg-[#F8FAFC] -mx-2 px-2 rounded-2xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="relative h-13 w-11 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0">
                        {order.productImage ? (
                          <Image
                            src={order.productImage}
                            alt={order.productName}
                            fill
                            sizes="44px"
                            className="object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-slate-300">
                            <ShoppingBag className="h-4 w-4" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-slate-900 truncate group-hover:text-[#2563EB] transition-colors">
                            {order.productName}
                          </p>
                          {order.quantity > 1 && (
                            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 rounded px-1.5 py-0.5 shrink-0">
                              &times;{order.quantity}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            #{order.shortId}
                          </span>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="truncate">{order.customerName}</span>
                          <span>&middot;</span>
                          <span>
                            {new Date(order.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          {(order.size || order.color) && (
                            <>
                              <span>&middot;</span>
                              <span className="text-slate-600 font-medium">
                                {[order.size, order.color].filter(Boolean).join(" / ")}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`hidden sm:inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusPillClasses(
                          order.status
                        )}`}
                      >
                        {formatStatusLabel(order.status)}
                      </span>
                      <span className="text-xs font-bold text-slate-950 tabular-nums">
                        {currencySymbol} {order.amount.toFixed(2)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] py-8 px-4 text-center space-y-2">
                <ShoppingBag className="h-6 w-6 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">No orders placed yet</p>
                <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                  Copy your shop link above and share it on Instagram or WhatsApp to welcome your
                  first buyer.
                </p>
              </div>
            )}
          </section>

          {/* Upcoming Bookings / Fittings (shown whenever bookings exist) */}
          {upcomingBookings.length > 0 && (
            <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">
                    Upcoming fittings &amp; bookings
                  </h2>
                  <p className="text-xs text-slate-400">Scheduled client sessions</p>
                </div>
                <Link
                  href="/dashboard/bookings"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  <span>Schedule</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {upcomingBookings.map((b) => (
                  <Link
                    key={b.id}
                    href="/dashboard/bookings"
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {b.serviceName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{b.customerName}</p>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-[#EFF6FF] border border-blue-200/70 rounded-full px-2.5 py-0.5 shrink-0">
                      {new Date(b.bookingDate).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT (5 cols): Studio Intelligence & Storefront Launchpad */}
        <div className="lg:col-span-5 space-y-4">
          {/* Featured Sapphire AI Visual Studio Card */}
          <Link
            href="/dashboard/ai/visual-studio"
            className="group relative block overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.5)] transition-all hover:-translate-y-0.5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-sky-400/30 blur-2xl"
            />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-sky-200 font-semibold">
                  Fashion Studio AI
                </span>
                <h3 className="font-serif text-lg sm:text-xl font-normal leading-snug">
                  Create editorial model &amp; campaign shots
                </h3>
                <p className="text-xs text-sky-100/80 leading-relaxed max-w-sm">
                  Upload any garment photo to generate clean studio backdrops, model try-ons, and
                  fresh colorways.
                </p>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center shrink-0 group-hover:bg-white group-hover:text-[#2563EB] transition-colors">
                <Aperture className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <span>Launch Fashion Studio</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>

          {/* Clean Unified Studio Growth & Settings Stack */}
          <section className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs divide-y divide-slate-100">
            <Link
              href="/dashboard/ai/market-research"
              className="group flex items-center justify-between gap-3 p-4 hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 group-hover:text-[#2563EB]">
                    Market Radar
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    See trending styles, fabrics &amp; upcoming occasions in Ghana
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>

            <Link
              href="/dashboard/ai/pricing-strategist"
              className="group flex items-center justify-between gap-3 p-4 hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                  <DollarSign className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 group-hover:text-[#2563EB]">
                    Pricing Strategist
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Calculate tailoring margins &amp; competitive price points
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>

            <Link
              href="/dashboard/analytics"
              className="group flex items-center justify-between gap-3 p-4 hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 group-hover:text-[#2563EB]">
                    Revenue &amp; Traffic Analytics
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Conversion rates, top buyers &amp; period comparisons
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>

            <Link
              href="/settings"
              className="group flex items-center justify-between gap-3 p-4 hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                  <Settings className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 group-hover:text-[#2563EB]">
                    Studio Profile &amp; Working Hours
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Update cover banner, portfolio collections &amp; social links
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

async function Home() {
  const session = await getAuthSession();

  if (!session || !session.user?.email) {
    return (
      <div className="p-8 text-center font-medium text-slate-600">User not authenticated.</div>
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { role: true, id: true, image: true },
  });

  if (!dbUser) {
    return <div className="p-8 text-center font-medium text-slate-600">User not found.</div>;
  }

  if (dbUser.role === Role.ADMIN || dbUser.role === Role.SUPER_ADMIN) {
    return <SuperAdminDashboard />;
  }

  if (dbUser.role === Role.PROFESSIONAL) {
    const professionalProfile = await prisma.professionalProfile.findUnique({
      where: { userId: dbUser.id },
      include: { specialization: true },
    });

    if (!professionalProfile) {
      return (
        <div className="p-8 text-center font-medium text-slate-600">
          No professional profile found for this user.
        </div>
      );
    }

    const dashboardData = await getDashboardData(dbUser.id, professionalProfile.id);

    return (
      <ProfessionalBusinessDashboard
        professionalProfile={professionalProfile}
        studioAvatar={dbUser.image}
        dashboardData={dashboardData}
      />
    );
  }

  return <div className="p-8 text-center font-medium text-slate-600">Access denied.</div>;
}

// ─── Data Fetching ────────────────────────────────────────────────────────────

async function getDashboardData(
  userId: string,
  professionalProfileId: string
): Promise<DashboardData> {
  const now = new Date();
  const defaultSeries: DailyPoint[] = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (13 - idx));
    return {
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      revenue: 0,
      orders: 0,
    };
  });

  const empty: DashboardData = {
    metrics: {
      totalRevenue: 0,
      escrowBalance: 0,
      completedOrders: 0,
      avgRating: 5.0,
      totalReviews: 0,
      activeCustomers: 0,
      orderChange: 0,
      totalProductsCount: 0,
      totalServicesCount: 0,
      totalViews: 0,
      totalSavesAndCarts: 0,
    },
    pipeline: {
      toShip: 0,
      inTransit: 0,
      deliveredAllTime: 0,
      pendingBookings: 0,
      lowStock: 0,
    },
    setupStatus: { hasProductsOrServices: false },
    dailySeries: defaultSeries,
    catalogueSpotlight: [],
    recentOrders: [],
    upcomingBookings: [],
    currency: "GHS",
  };

  try {
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    const sixtyDaysAgo = new Date(now);
    sixtyDaysAgo.setDate(now.getDate() - 60);

    const [
      catalogueProducts,
      productTractionAgg,
      thirtyDayOrderItems,
      allTimeRecentOrderItems,
      escrowHeldAggregate,
      totalProductsCount,
      totalServicesCount,
      lowStockCount,
      toShipCount,
      inTransitCount,
      deliveredAllTimeCount,
      pendingBookingsCount,
      upcomingBookingsRaw,
      reviews,
      previousOrders,
    ] = await Promise.all([
      prisma.product.findMany({
        where: { professionalId: userId, isActive: true, isDeleted: false },
        select: {
          id: true,
          name: true,
          images: true,
          price: true,
          currency: true,
          viewCount: true,
          wishlistCount: true,
          soldCount: true,
          stockQuantity: true,
          isPreorder: true,
        },
        orderBy: [{ soldCount: "desc" }, { viewCount: "desc" }, { createdAt: "desc" }],
        take: 4,
      }),
      prisma.product.aggregate({
        where: { professionalId: userId, isDeleted: false },
        _sum: {
          viewCount: true,
          wishlistCount: true,
          cartCount: true,
        },
      }),
      prisma.orderItem.findMany({
        where: {
          professionalId: userId,
          order: { createdAt: { gte: thirtyDaysAgo } },
        },
        include: {
          order: { select: { id: true, status: true, createdAt: true, customerId: true } },
        },
        orderBy: { order: { createdAt: "desc" } },
      }),
      prisma.orderItem.findMany({
        where: { professionalId: userId },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              createdAt: true,
              customer: { select: { firstName: true, lastName: true, image: true } },
            },
          },
          product: { select: { name: true, images: true } },
        },
        orderBy: { order: { createdAt: "desc" } },
        take: 6,
      }),
      prisma.paymentEscrow.aggregate({
        where: { professionalId: userId, status: "HELD" },
        _sum: { amount: true },
      }),
      prisma.product.count({ where: { professionalId: userId, isDeleted: false } }),
      prisma.professionalService.count({ where: { professionalId: userId } }),
      prisma.product.count({
        where: {
          professionalId: userId,
          isActive: true,
          isDeleted: false,
          isPreorder: false,
          stockQuantity: { lte: 3 },
        },
      }),
      prisma.orderItem.count({
        where: {
          professionalId: userId,
          order: { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } },
        },
      }),
      prisma.orderItem.count({
        where: {
          professionalId: userId,
          order: {
            status: { in: ["SHIPPED", "READY_FOR_DELIVERY", "READY_FOR_PICKUP"] },
          },
        },
      }),
      prisma.orderItem.count({
        where: {
          professionalId: userId,
          order: { status: "DELIVERED" },
        },
      }),
      prisma.booking.count({
        where: {
          professionalId: userId,
          status: { in: ["PENDING", "CONFIRMED"] },
        },
      }),
      prisma.booking.findMany({
        where: {
          professionalId: userId,
          status: { in: ["PENDING", "CONFIRMED"] },
          bookingDate: { gte: now },
        },
        select: {
          id: true,
          bookingDate: true,
          status: true,
          customer: { select: { firstName: true, lastName: true } },
          service: { select: { name: true } },
        },
        orderBy: { bookingDate: "asc" },
        take: 3,
      }),
      prisma.review.findMany({
        where: { targetType: "PROFESSIONAL", targetId: professionalProfileId },
        select: { rating: true },
      }),
      prisma.orderItem.count({
        where: {
          professionalId: userId,
          order: { createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
        },
      }),
    ]);

    const totalRevenue = thirtyDayOrderItems.reduce(
      (sum, item) =>
        item.order.status === "CANCELLED" || item.order.status === "REFUNDED"
          ? sum
          : sum + item.price * item.quantity,
      0
    );
    const completedOrders = thirtyDayOrderItems.filter(
      (item) => item.order.status === "DELIVERED"
    ).length;
    const totalOrders = thirtyDayOrderItems.length;
    const avgRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : 5.0;
    const activeCustomers = new Set(thirtyDayOrderItems.map((item) => item.order.customerId)).size;
    const orderChange =
      previousOrders > 0
        ? Math.round(((totalOrders - previousOrders) / previousOrders) * 100)
        : 0;

    // Build 14-day daily revenue series
    const dayBuckets = new Map<string, { label: string; revenue: number; orders: number }>();
    for (let idx = 0; idx < 14; idx++) {
      const d = new Date(now);
      d.setDate(now.getDate() - (13 - idx));
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, {
        label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        revenue: 0,
        orders: 0,
      });
    }
    for (const item of thirtyDayOrderItems) {
      if (item.order.status === "CANCELLED" || item.order.status === "REFUNDED") continue;
      const key = new Date(item.order.createdAt).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.revenue += item.price * item.quantity;
        bucket.orders += 1;
      }
    }
    const dailySeries = Array.from(dayBuckets.values());

    const catalogueSpotlight: CataloguePiece[] = catalogueProducts.map((p) => ({
      id: p.id,
      name: p.name,
      image: p.images?.[0] || null,
      price: p.price,
      views: p.viewCount || 0,
      wishlists: p.wishlistCount || 0,
      sold: p.soldCount || 0,
      stock: p.stockQuantity || 0,
      isPreorder: p.isPreorder,
    }));

    const recentOrders: RecentOrderItem[] = allTimeRecentOrderItems.map((item) => ({
      id: item.id,
      orderId: item.order.id,
      shortId: item.order.id.slice(-6).toUpperCase(),
      productName: item.product.name,
      productImage: item.product.images?.[0] || null,
      customerName: `${item.order.customer.firstName} ${item.order.customer.lastName}`.trim(),
      customerImage: item.order.customer.image || null,
      quantity: item.quantity,
      size: item.size,
      color: item.color,
      amount: item.price * item.quantity,
      status: item.status !== "PENDING" ? item.status : item.order.status,
      createdAt: item.order.createdAt,
    }));

    const upcomingBookings: UpcomingBookingItem[] = upcomingBookingsRaw.map((b) => ({
      id: b.id,
      customerName: `${b.customer.firstName} ${b.customer.lastName}`.trim(),
      serviceName: b.service.name,
      bookingDate: b.bookingDate,
      status: b.status,
    }));

    const totalViews = productTractionAgg._sum.viewCount || 0;
    const totalSavesAndCarts =
      (productTractionAgg._sum.wishlistCount || 0) + (productTractionAgg._sum.cartCount || 0);

    return {
      metrics: {
        totalRevenue,
        escrowBalance: escrowHeldAggregate._sum.amount || 0,
        completedOrders,
        avgRating,
        totalReviews: reviews.length,
        activeCustomers,
        orderChange,
        totalProductsCount,
        totalServicesCount,
        totalViews,
        totalSavesAndCarts,
      },
      pipeline: {
        toShip: toShipCount,
        inTransit: inTransitCount,
        deliveredAllTime: deliveredAllTimeCount,
        pendingBookings: pendingBookingsCount,
        lowStock: lowStockCount,
      },
      setupStatus: {
        hasProductsOrServices: totalProductsCount + totalServicesCount > 0,
      },
      dailySeries,
      catalogueSpotlight,
      recentOrders,
      upcomingBookings,
      currency: catalogueProducts[0]?.currency || "GHS",
    };
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    return empty;
  }
}

export default Home;
