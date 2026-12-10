'use client';

import { useSignOut } from '@/app/SignOutProvider';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  Settings,
  Shirt,
  Warehouse,
  Bell,
  Star,
  TrendingUp,
  Calendar,
  Compass,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  Briefcase,
  Layers,
  FileText,
  CreditCard,
  Truck,
  Aperture,
  LogOut,
  DollarSign,
  Rocket,
  Eye,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useMemo, useEffect } from 'react';
import { Role } from '@prisma/client';
import { cn } from '@/lib/utils';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'framer-motion';
import type { UserInfo } from './ServerDashboardShell';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

type DashboardSidebarProps = {
  role: Role;
  userInfo?: UserInfo;
  collapsed?: boolean;
  onToggle?: () => void;
  isMobileDrawer?: boolean;
  onClose?: () => void;
};

interface NavItem {
  label: string;
  href?: string;
  icon: React.ElementType;
  children?: NavItem[];
  roles?: Role[];
  badgeType?: 'orders' | 'bookings' | 'messages';
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const ROLE_META: Partial<Record<Role, { title: string; hub: string; initials: string }>> = {
  PROFESSIONAL: { title: 'Studio Partner', hub: 'Studio Hub', initials: 'SP' },
  ADMIN: { title: 'Administrator', hub: 'Admin Console', initials: 'AD' },
  SUPER_ADMIN: { title: 'Super Admin', hub: 'Platform Control', initials: 'SA' },
  CUSTOMER: { title: 'Member', hub: 'Account', initials: 'TZ' },
};

const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  role,
  userInfo,
  onToggle,
  collapsed = false,
  isMobileDrawer = false,
  onClose,
}) => {
  const { start, pending } = useSignOut();
  const pathname = usePathname();
  const [expandedMenus, setExpandedMenus] = useState<string[]>(['Catalogue']);

  const { data: notificationsData } = useSWR('/api/notifications?limit=100', fetcher, {
    refreshInterval: 10000,
  });
  const unreadNotifications = notificationsData?.notifications || [];

  const hasUnread = (type: 'orders' | 'bookings' | 'messages') => {
    const orderTypes = [
      'ORDER_UPDATE',
      'SHIPPING_UPDATE',
      'DELIVERY_ARRIVAL',
      'NEW_ORDER',
      'DELIVERY_CONFIRMATION_REQUEST',
    ];
    const bookingTypes = ['BOOKING_CONFIRMATION', 'BOOKING_UPDATE', 'NEW_BOOKING'];

    interface Notification {
      isRead: boolean;
      type: string;
    }

    if (type === 'orders') {
      return unreadNotifications.some(
        (n: Notification) => !n.isRead && orderTypes.includes(n.type)
      );
    }
    if (type === 'bookings') {
      return unreadNotifications.some(
        (n: Notification) => !n.isRead && bookingTypes.includes(n.type)
      );
    }
    return false;
  };

  const isActive = (path: string) => pathname === path;
  const isParentActive = (children: NavItem[]) =>
    children.some((child) => child.href && pathname.startsWith(child.href));

  const toggleMenu = (label: string) => {
    setExpandedMenus((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const navGroups = useMemo((): NavGroup[] => {
    const groups: NavGroup[] = [];

    groups.push({
      group: 'Overview',
      items: [
        { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
        { label: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
      ],
    });

    if (role === 'PROFESSIONAL') {
      groups.push({
        group: 'Studio',
        items: [
          {
            label: 'Catalogue',
            icon: Layers,
            children: [
              { label: 'Products', href: '/dashboard/catalogue/products', icon: Package },
              { label: 'Services', href: '/dashboard/services', icon: Briefcase },
            ],
          },
          { label: 'Orders', href: '/dashboard/orders', icon: ShoppingCart, badgeType: 'orders' },
          {
            label: 'Bookings',
            href: '/dashboard/bookings',
            icon: Calendar,
            badgeType: 'bookings',
          },
          {
            label: 'Trendi AI',
            icon: Compass,
            children: [
              { label: 'Fashion Studio', href: '/dashboard/ai/visual-studio', icon: Aperture },
              { label: 'Market Radar', href: '/dashboard/ai/market-research', icon: TrendingUp },
              {
                label: 'Pricing Strategist',
                href: '/dashboard/ai/pricing-strategist',
                icon: DollarSign,
              },
              { label: 'Customer Intent', href: '/dashboard/ai/customer-intent', icon: Eye },
              { label: 'Launch Planner', href: '/dashboard/ai/launch-planner', icon: Rocket },
            ],
          },
          {
            label: 'Outfit Inspirations',
            href: '/dashboard/trends/outfit-inspirations',
            icon: Compass,
          },
          { label: 'Riders', href: '/dashboard/riders', icon: Truck },
          { label: 'Showcase', href: '/dashboard/showcase', icon: Star },
        ],
      });
    }

    if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
      groups.push({
        group: 'Commerce',
        items: [
          {
            label: 'Catalogue',
            icon: Layers,
            children: [
              { label: 'Categories', href: '/dashboard/catalogue/category', icon: Warehouse },
              { label: 'Collections', href: '/dashboard/catalogue/collections', icon: Layers },
              { label: 'Products', href: '/dashboard/catalogue/products', icon: Shirt },
              { label: 'Showcase', href: '/dashboard/showcase', icon: Star },
            ],
          },
          { label: 'Orders', href: '/dashboard/orders', icon: ShoppingCart },
          { label: 'Services', href: '/dashboard/services', icon: Briefcase },
          { label: 'Customers', href: '/dashboard/customers', icon: Users },
          { label: 'Professionals', href: '/dashboard/professionals', icon: Users },
          {
            label: 'Trendi AI',
            icon: Compass,
            children: [
              { label: 'Fashion Studio', href: '/dashboard/ai/visual-studio', icon: Aperture },
              { label: 'Market Radar', href: '/dashboard/ai/market-research', icon: TrendingUp },
              {
                label: 'Pricing Strategist',
                href: '/dashboard/ai/pricing-strategist',
                icon: DollarSign,
              },
              { label: 'Customer Intent', href: '/dashboard/ai/customer-intent', icon: Eye },
              { label: 'Launch Planner', href: '/dashboard/ai/launch-planner', icon: Rocket },
            ],
          },
          {
            label: 'Outfit Inspirations',
            href: '/dashboard/trends/outfit-inspirations',
            icon: Compass,
          },
        ],
      });

      groups.push({
        group: 'Editorial',
        items: [{ label: 'Events & Categories', href: '/dashboard/trends/events', icon: Calendar }],
      });
    }

    if (role === 'SUPER_ADMIN') {
      groups.push({
        group: 'Management',
        items: [
          {
            label: 'System',
            icon: Settings,
            children: [
              { label: 'Blogs', href: '/dashboard/management/blogs', icon: FileText },
              { label: 'Global Services', href: '/dashboard/management/services', icon: Briefcase },
              {
                label: 'Subscriptions',
                href: '/dashboard/management/subscriptions',
                icon: CreditCard,
              },
              { label: 'Moderation', href: '/dashboard/management/content', icon: Bell },
              { label: 'Settings', href: '/dashboard/management/system', icon: Settings },
            ],
          },
        ],
      });
    }

    groups.push({
      group: 'Account',
      items: [
        { label: 'Settings', href: '/dashboard/settings', icon: Settings },
        { label: 'Back to Site', href: '/', icon: Home },
      ],
    });

    return groups;
  }, [role]);

  // Automatically expand the branch that contains the active route
  useEffect(() => {
    const activeParents: string[] = [];
    for (const group of navGroups) {
      for (const item of group.items) {
        if (item.children?.some((c) => c.href && pathname.startsWith(c.href))) {
          activeParents.push(item.label);
        }
      }
    }
    if (activeParents.length > 0) {
      setExpandedMenus((prev) => Array.from(new Set([...prev, ...activeParents])));
    }
  }, [pathname, navGroups]);

  const roleMeta = ROLE_META[role] ?? { title: 'Studio Partner', hub: 'Studio Hub', initials: 'SP' };
  const sessionName = userInfo?.businessName || userInfo?.name || roleMeta.title;
  const sessionSub = userInfo?.email || roleMeta.title;
  const sessionInitials = sessionName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || roleMeta.initials;

  const renderNavItem = (item: NavItem, depth = 0) => {
    const hasChildren = Boolean(item.children && item.children.length > 0);
    const isExpanded = expandedMenus.includes(item.label);
    const isLeafActive = item.href ? isActive(item.href) : false;
    const isBranchActive = hasChildren && isParentActive(item.children!);
    const isSubmenuItem = depth > 0;

    let itemStyles = '';
    if (isSubmenuItem) {
      itemStyles = isLeafActive
        ? 'bg-[#2563EB] text-white font-semibold shadow-[0_6px_14px_-6px_rgba(37,99,235,0.55)] px-2.5 py-1.5 text-[11.5px]'
        : 'text-stone-600 hover:bg-[#EFF6FF] hover:text-[#2563EB] px-2.5 py-1.5 text-[11.5px] font-medium';
    } else if (hasChildren) {
      itemStyles = isBranchActive
        ? 'bg-[#2563EB]/[0.07] text-[#2563EB] font-semibold px-2.5 py-2 text-xs'
        : 'text-stone-700 hover:bg-[#EFF6FF] hover:text-[#2563EB] px-2.5 py-2 text-xs font-medium';
    } else {
      itemStyles = isLeafActive
        ? 'bg-[#2563EB] text-white font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.48)] px-2.5 py-2 text-xs'
        : 'text-stone-700 hover:bg-[#EFF6FF] hover:text-[#2563EB] px-2.5 py-2 text-xs font-medium';
    }

    const content = (
      <div
        title={collapsed ? item.label : undefined}
        className={cn(
          'group relative flex items-center rounded-xl transition-all duration-150',
          collapsed ? 'justify-center px-0 py-2' : 'justify-between',
          itemStyles
        )}
      >
        <div className={cn('flex items-center gap-2.5 min-w-0', collapsed && 'justify-center')}>
          <item.icon
            className={cn(
              isSubmenuItem ? 'h-3.5 w-3.5' : 'h-4 w-4',
              'shrink-0 transition-colors',
              isLeafActive
                ? 'text-white'
                : isBranchActive
                  ? 'text-[#2563EB]'
                  : 'text-stone-400 group-hover:text-[#2563EB]'
            )}
          />

          {!collapsed && (
            <div className="flex items-center gap-1.5 truncate">
              <span className="truncate">{item.label}</span>
              {item.badgeType && hasUnread(item.badgeType) && (
                <span
                  aria-label="Unread activity"
                  className={cn(
                    'h-1.5 w-1.5 rounded-full shrink-0',
                    isLeafActive ? 'bg-sky-200' : 'bg-[#2563EB]'
                  )}
                />
              )}
            </div>
          )}
        </div>

        {!collapsed && hasChildren && (
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.18 }}
            className="shrink-0 ml-1"
          >
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5',
                isBranchActive ? 'text-[#2563EB]' : 'text-stone-400 group-hover:text-[#2563EB]'
              )}
            />
          </motion.div>
        )}
      </div>
    );

    if (hasChildren) {
      if (collapsed && item.children?.[0]?.href) {
        return (
          <Link key={item.label} href={item.children[0].href} className="block">
            {content}
          </Link>
        );
      }

      return (
        <div key={item.label} className="space-y-0.5">
          <button
            type="button"
            onClick={() => toggleMenu(item.label)}
            aria-expanded={isExpanded}
            className="w-full text-left cursor-pointer"
          >
            {content}
          </button>
          <AnimatePresence initial={false}>
            {isExpanded && !collapsed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden ml-4 border-l border-[#2563EB]/15 pl-2.5 space-y-0.5 py-1"
              >
                {item.children!.map((child) => renderNavItem(child, depth + 1))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    }

    return (
      <Link key={item.label} href={item.href!} onClick={() => onClose?.()} className="block">
        {content}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        'flex flex-col border-r border-stone-200/80 bg-white transition-all duration-300 ease-in-out',
        isMobileDrawer
          ? 'relative h-full w-full'
          : cn('fixed left-0 top-0 z-40 h-screen', collapsed ? 'w-16' : 'w-56')
      )}
    >
      <div className="flex h-full flex-col overflow-hidden">
        {/* Brand Header */}
        <div
          className={cn(
            'relative flex-shrink-0 border-b border-stone-100 bg-gradient-to-b from-[#EFF6FF] to-white py-4 flex items-center justify-between gap-2',
            collapsed ? 'px-2 justify-center' : 'px-4'
          )}
        >
          <Link
            href="/"
            onClick={() => onClose?.()}
            className={cn('flex items-center min-w-0', collapsed ? 'justify-center' : 'gap-2.5')}
          >
            <div className="relative h-8 w-8 shrink-0 rounded-xl bg-white border border-stone-200/80 shadow-2xs flex items-center justify-center p-1">
              <Image
                src="/navlogo.png"
                alt="TrendiZip"
                width={24}
                height={24}
                className="h-6 w-6 object-contain"
              />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-serif text-[17px] font-semibold tracking-tight text-stone-950 leading-none truncate">
                  TrendiZip
                </span>
                <span className="mt-1 text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#2563EB] truncate">
                  {roleMeta.hub}
                </span>
              </div>
            )}
          </Link>

          {isMobileDrawer && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-stone-200/80 bg-white text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto scrollbar-hide px-2.5 py-3.5 space-y-4">
          {navGroups.map((group) => (
            <div key={group.group} className="space-y-1">
              {!collapsed && (
                <h3 className="px-2.5 text-[9.5px] font-mono font-semibold text-stone-400 uppercase tracking-[0.18em]">
                  {group.group}
                </h3>
              )}
              <div className="space-y-0.5">{group.items.map((item) => renderNavItem(item))}</div>
            </div>
          ))}
        </nav>

        {/* Footer Role & Sign Out */}
        <div
          className={cn(
            'flex-shrink-0 border-t border-stone-100 bg-[#F8FAFC] p-2.5',
            collapsed && 'flex justify-center'
          )}
        >
          {!collapsed ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-stone-200/70 bg-white px-2.5 py-2">
              {userInfo?.image ? (
                <div className="relative h-8 w-8 rounded-lg overflow-hidden border border-stone-200 shrink-0">
                  <Image
                    src={userInfo.image}
                    alt={sessionName}
                    fill
                    sizes="32px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="h-8 w-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center text-[11px] font-semibold tracking-wide shrink-0">
                  {sessionInitials}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-stone-900 truncate leading-tight">
                  {sessionName}
                </p>
                <p className="text-[10px] text-stone-400 truncate mt-0.5">
                  {sessionSub}
                </p>
              </div>
              <button
                type="button"
                aria-label="Sign out"
                title="Sign out"
                disabled={pending}
                onClick={() => start()}
                className="h-7 w-7 rounded-lg border border-stone-200 bg-stone-50 text-stone-500 hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors flex items-center justify-center shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              disabled={pending}
              onClick={() => start()}
              className="h-9 w-9 rounded-xl border border-stone-200 bg-white text-stone-500 hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors flex items-center justify-center"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Desktop Collapse Toggle */}
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-[62px] hidden lg:flex h-7 w-7 items-center justify-center rounded-full bg-white text-stone-500 shadow-sm border border-stone-200 transition-colors hover:border-[#2563EB] hover:text-[#2563EB] z-50"
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      )}
    </aside>
  );
};

export default DashboardSidebar;
