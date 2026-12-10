'use client';

import { useSignOut } from '@/app/SignOutProvider';
import {
  Search,
  User,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Command,
  ChevronRight,
  Settings,
  LogOut,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { NotificationBell } from '@/components/ui/notification-bell';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SubscriptionStatusBadge } from './SubscriptionStatusBadge';
import { GlobalSearchModal } from './GlobalSearchModal';
import type { UserInfo } from './ServerDashboardShell';

interface DashboardTopBarProps {
  onMenuClick?: () => void;
  onDesktopToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
  userInfo: UserInfo;
}

const DashboardTopBar: React.FC<DashboardTopBarProps> = ({
  onMenuClick,
  onDesktopToggleSidebar,
  isSidebarCollapsed = false,
  userInfo,
}) => {
  const { start, pending } = useSignOut();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setIsMac(navigator.platform.toUpperCase().indexOf('MAC') >= 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const displayName = userInfo.businessName || userInfo.name;
  const displayImage = userInfo.image;
  const roleLabel =
    userInfo.role === 'PROFESSIONAL'
      ? 'Studio'
      : userInfo.role === 'SUPER_ADMIN'
        ? 'Super Admin'
        : userInfo.role === 'ADMIN'
          ? 'Admin'
          : 'Member';

  const getPageTitle = (path: string) => {
    if (path === '/dashboard') return 'Overview';
    if (path.includes('/ai/visual-studio') || path.includes('/ai-studio')) return 'Fashion Studio';
    if (path.includes('/ai/market-research')) return 'Market Radar';
    if (path.includes('/ai/pricing-strategist')) return 'Pricing Strategist';
    if (path.includes('/ai/customer-intent')) return 'Customer Intent';
    if (path.includes('/ai/launch-planner')) return 'Launch Planner';
    if (path.includes('/outfit-inspirations')) return 'Outfit Inspirations';
    if (path.includes('/events')) return 'Events & Categories';
    if (path.includes('/analytics')) return 'Analytics';
    if (path.includes('/catalogue/products')) return 'Products';
    if (path.includes('/catalogue/category')) return 'Categories';
    if (path.includes('/catalogue/collections')) return 'Collections';
    if (path.includes('/orders')) return 'Orders';
    if (path.includes('/bookings')) return 'Bookings';
    if (path.includes('/services')) return 'Services';
    if (path.includes('/customers')) return 'Customers';
    if (path.includes('/professionals')) return 'Professionals';
    if (path.includes('/riders')) return 'Riders';
    if (path.includes('/showcase')) return 'Showcase';
    if (path.includes('/settings')) return 'Settings';

    const parts = path.split('/').filter(Boolean);
    if (parts.length > 1) {
      const last = parts[parts.length - 1];
      return last.charAt(0).toUpperCase() + last.slice(1).replace(/-/g, ' ');
    }
    return 'Dashboard';
  };

  const pageTitle = getPageTitle(pathname || '');

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-stone-200/80 bg-white/95 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6">
          {/* LEFT: Sidebar Toggles & Breadcrumb */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onMenuClick}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition-colors hover:border-[#2563EB]/40 hover:text-[#2563EB] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onDesktopToggleSidebar}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 transition-colors hover:border-[#2563EB]/40 hover:text-[#2563EB] lg:flex"
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <div className="hidden h-4 w-px bg-stone-200 sm:block" />

            {/* Mobile Page Title */}
            <div className="flex flex-col min-w-0 sm:hidden">
              <span className="text-[13.5px] font-bold text-slate-900 tracking-tight truncate leading-tight">
                {pageTitle}
              </span>
              <span className="text-[10px] font-medium text-slate-400 truncate leading-tight">
                {displayName}
              </span>
            </div>

            {/* Desktop Breadcrumb */}
            <div className="hidden sm:flex items-center gap-1.5 text-xs min-w-0">
              <span className="font-medium text-stone-400">Dashboard</span>
              <ChevronRight className="h-3.5 w-3.5 text-stone-300 shrink-0" />
              <span className="font-semibold text-stone-950 tracking-tight truncate">
                {pageTitle}
              </span>
            </div>
          </div>

          {/* CENTER: Command Bar Search Trigger */}
          <div className="hidden max-w-sm flex-1 md:flex">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="group w-full flex items-center justify-between rounded-full border border-stone-200 bg-[#F8FAFC] py-1.5 px-3.5 text-xs text-stone-400 transition-all hover:border-[#2563EB]/35 hover:bg-white text-left"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 text-stone-400 group-hover:text-[#2563EB] transition-colors shrink-0" />
                <span className="truncate group-hover:text-stone-600 transition-colors">
                  Search products, orders, or tools...
                </span>
              </span>
              <kbd className="flex items-center gap-0.5 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-mono text-stone-400 shrink-0">
                {isMac ? <Command className="h-2.5 w-2.5" /> : <span className="text-[9px]">Ctrl</span>}
                <span>K</span>
              </kbd>
            </button>
          </div>

          {/* RIGHT: Subscription, Notifications & User Capsule */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl sm:rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:border-[#2563EB]/40 hover:text-[#2563EB] md:hidden"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            <SubscriptionStatusBadge role={userInfo.role} />

            <div className="relative">
              <NotificationBell context="business" />
            </div>

            <div className="hidden sm:block h-4 w-px bg-stone-200" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="group flex items-center gap-2 rounded-full border border-stone-200/90 bg-white p-0.5 sm:pr-2.5 text-left transition-colors hover:border-[#2563EB]/35 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                >
                  <div className="relative shrink-0">
                    {displayImage ? (
                      <Image
                        src={displayImage}
                        alt={displayName}
                        width={28}
                        height={28}
                        className="h-7 w-7 rounded-full object-cover ring-1 ring-stone-200"
                      />
                    ) : (
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB]/10 text-[#2563EB]">
                        <User className="h-3.5 w-3.5" />
                      </div>
                    )}
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500" />
                  </div>

                  <div className="hidden text-left sm:block">
                    <p className="max-w-[115px] truncate text-xs font-semibold text-stone-900 leading-none group-hover:text-[#2563EB] transition-colors">
                      {displayName}
                    </p>
                    <span className="text-[9.5px] font-mono uppercase tracking-wider text-stone-400 leading-tight block mt-0.5">
                      {roleLabel}
                    </span>
                  </div>
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                className="w-56 border-stone-200 bg-white p-1.5 text-stone-900 shadow-lg rounded-xl"
              >
                <div className="border-b border-stone-100 px-3 py-2">
                  <p className="truncate text-xs font-semibold text-stone-900">{displayName}</p>
                  <p className="truncate text-[11px] text-stone-400">{userInfo.email}</p>
                </div>
                <div className="py-1">
                  <DropdownMenuItem
                    asChild
                    className="rounded-lg text-xs font-medium cursor-pointer focus:bg-[#EFF6FF] focus:text-[#2563EB]"
                  >
                    <Link href="/settings" className="flex items-center gap-2">
                      <User className="h-3.5 w-3.5 text-stone-400" /> Account &amp; Studio Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    asChild
                    className="rounded-lg text-xs font-medium cursor-pointer focus:bg-[#EFF6FF] focus:text-[#2563EB]"
                  >
                    <Link href="/dashboard/settings" className="flex items-center gap-2">
                      <Settings className="h-3.5 w-3.5 text-stone-400" /> Dashboard Settings
                    </Link>
                  </DropdownMenuItem>
                </div>
                <DropdownMenuSeparator className="bg-stone-100" />
                <DropdownMenuItem
                  disabled={pending}
                  onSelect={() => start()}
                  className="rounded-lg text-xs font-medium text-[#2563EB] focus:text-[#1D4ED8] focus:bg-[#EFF6FF] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#2563EB]" /> Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        isMac={isMac}
      />
    </>
  );
};

export default DashboardTopBar;
