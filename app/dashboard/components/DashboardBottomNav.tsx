'use client';

import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Calendar,
  Menu,
  Users,
  Layers,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Role } from '@prisma/client';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface DashboardBottomNavProps {
  role: Role;
  onMenuClick: () => void;
  isMenuOpen?: boolean;
}

interface BottomNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  matchPrefix?: string;
}

const DashboardBottomNav: React.FC<DashboardBottomNavProps> = ({
  role,
  onMenuClick,
  isMenuOpen = false,
}) => {
  const pathname = usePathname() || '';

  const navItems: BottomNavItem[] =
    role === Role.PROFESSIONAL
      ? [
          {
            label: 'Home',
            href: '/dashboard',
            icon: LayoutDashboard,
          },
          {
            label: 'Products',
            href: '/dashboard/catalogue/products',
            matchPrefix: '/dashboard/catalogue',
            icon: Package,
          },
          {
            label: 'Orders',
            href: '/dashboard/orders',
            matchPrefix: '/dashboard/orders',
            icon: ShoppingCart,
          },
          {
            label: 'Bookings',
            href: '/dashboard/bookings',
            matchPrefix: '/dashboard/bookings',
            icon: Calendar,
          },
        ]
      : [
          {
            label: 'Home',
            href: '/dashboard',
            icon: LayoutDashboard,
          },
          {
            label: 'Catalogue',
            href: '/dashboard/catalogue/products',
            matchPrefix: '/dashboard/catalogue',
            icon: Layers,
          },
          {
            label: 'Orders',
            href: '/dashboard/orders',
            matchPrefix: '/dashboard/orders',
            icon: ShoppingCart,
          },
          {
            label: 'Users',
            href: '/dashboard/customers',
            matchPrefix: '/dashboard/customers',
            icon: Users,
          },
        ];

  const isItemActive = (item: BottomNavItem) => {
    if (item.href === '/dashboard') return pathname === '/dashboard';
    return pathname === item.href || (item.matchPrefix ? pathname.startsWith(item.matchPrefix) : false);
  };

  const anyTabActive = navItems.some(isItemActive);
  const moreActive = isMenuOpen || (!anyTabActive && pathname.startsWith('/dashboard/'));

  return (
    <nav
      aria-label="Mobile dashboard navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2 lg:hidden"
    >
      <div className="pointer-events-auto mx-auto flex h-[62px] max-w-md items-center justify-between rounded-[24px] border border-slate-200/90 bg-white/95 px-2 shadow-[0_14px_36px_-10px_rgba(15,23,42,0.22),0_4px_14px_-4px_rgba(37,99,235,0.14)] backdrop-blur-2xl">
        {navItems.map((item) => {
          const active = isItemActive(item) && !isMenuOpen;
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-colors"
            >
              {active && (
                <motion.span
                  layoutId="dashboard-mobile-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1 inset-y-1 rounded-2xl bg-[#EFF6FF] border border-[#2563EB]/20"
                />
              )}
              <span
                className={cn(
                  'relative z-10 flex h-6 w-6 items-center justify-center transition-colors',
                  active ? 'text-[#2563EB]' : 'text-slate-500'
                )}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.25 : 1.9} />
              </span>
              <span
                className={cn(
                  'relative z-10 text-[10px] leading-none tracking-tight transition-colors',
                  active ? 'font-bold text-[#2563EB]' : 'font-medium text-slate-500'
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* Menu / More Drawer Trigger */}
        <button
          type="button"
          onClick={onMenuClick}
          aria-expanded={isMenuOpen}
          aria-label="Open full dashboard menu"
          className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-colors"
        >
          {moreActive && (
            <motion.span
              layoutId="dashboard-mobile-nav-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-x-1 inset-y-1 rounded-2xl bg-[#EFF6FF] border border-[#2563EB]/20"
            />
          )}
          <span
            className={cn(
              'relative z-10 flex h-6 w-6 items-center justify-center transition-colors',
              moreActive ? 'text-[#2563EB]' : 'text-slate-500'
            )}
          >
            <Menu className="h-[19px] w-[19px]" strokeWidth={moreActive ? 2.25 : 1.9} />
          </span>
          <span
            className={cn(
              'relative z-10 text-[10px] leading-none tracking-tight transition-colors',
              moreActive ? 'font-bold text-[#2563EB]' : 'font-medium text-slate-500'
            )}
          >
            Menu
          </span>
        </button>
      </div>
    </nav>
  );
};

export default DashboardBottomNav;
