'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useSignOut } from '@/app/SignOutProvider';
import type { Role } from '@prisma/client';
import useSWR, { useSWRConfig } from 'swr';
import { Search, User, LogOut, Package, Settings, Menu, Calendar, MessageSquare, ChevronDown, ChevronRight, Heart, ArrowUpRight, ArrowRight } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { NotificationBell } from '@/components/ui/notification-bell';
import { SearchOverlay } from '@/components/ui/search-overlay';
import { cn } from '@/lib/utils';
import styles from './Navbar.module.css';

const CartSheetTrigger = dynamic(() => import('@/components/ui/cart-sheet-trigger').then(mod => ({ default: mod.CartSheetTrigger })), { ssr: false, loading: () => <div className="h-9 w-9" /> });
const fetcher = (url: string) => fetch(url).then(response => response.json());
type UserType = { id?: string; name?: string | null; email?: string | null; image?: string | null; profileImage?: string | null };
type NavbarProps = { role: Role; user: UserType | null; profileSlug?: string };
const navLinks = [
  { href: '/shopping', label: 'Shop' },
  { href: '/fashion-trends', label: 'Style inspiration' },
  { href: '/discover', label: 'Discover designers' },
  { href: '/blog', label: 'The journal' },
];
const notificationTypes: Record<string, string[]> = {
  Messages: ['MESSAGE_RECEIVED'], Orders: ['ORDER_UPDATE', 'SHIPPING_UPDATE', 'DELIVERY_ARRIVAL'],
  Bookings: ['BOOKING_CONFIRMATION', 'BOOKING_UPDATE'],
  Dashboard: ['PAYMENT_RECEIVED', 'PAYMENT_RELEASED', 'REVIEW_RECEIVED', 'DELIVERY_CONFIRMATION_REQUEST', 'STOCK_ALERT'],
};

export default function Navbar({ role, user, profileSlug }: NavbarProps) {
  const { start, pending } = useSignOut();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const { mutate } = useSWRConfig();
  useSWR(user ? '/api/batch' : null, fetcher, { refreshInterval: 10000 });
  const avatarUrl = user?.profileImage || user?.image;
  const displayName = user?.name?.trim() || 'Your account';
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'TZ';
  const hasDashboard = ['PROFESSIONAL', 'SUPER_ADMIN', 'ADMIN'].includes(role);
  const profileHref = hasDashboard && profileSlug ? `/tz/${profileSlug}` : '/settings';
  const isActive = (path: string) => pathname === path || pathname?.startsWith(`${path}/`);

  useEffect(() => { setMobileMenuOpen(false); setIsSearchOpen(false); }, [pathname]);
  useEffect(() => { setAvatarFailed(false); }, [avatarUrl]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 15);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (((event.metaKey || event.ctrlKey) && event.key === 'k') || event.key === '/') {
        event.preventDefault(); setMobileMenuOpen(false); setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCategoryClick = async (label: string) => {
    try {
      if (label === 'Messages') await fetch('/api/conversations', { method: 'PATCH' });
      const types = notificationTypes[label];
      if (types?.length) await fetch('/api/notifications', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ types }) });
      if (types) void mutate('/api/batch');
    } catch (error) { console.error(error); }
  };
  const avatar = (large = false) => <span className={cn(styles.avatar, large && styles.avatarLarge)}>{avatarUrl && !avatarFailed ? <Image src={avatarUrl} alt="" width={48} height={48} onError={() => setAvatarFailed(true)} /> : initials}</span>;
  const accountLinks = [
    { icon: MessageSquare, label: 'Messages', description: 'Conversations with your sellers', href: '/messages' },
    { icon: Calendar, label: 'Bookings', description: 'Your fittings and appointments', href: '/bookings' },
    { icon: User, label: hasDashboard ? 'My profile' : 'My account', description: hasDashboard ? 'See your public profile' : 'Personal details and preferences', href: profileHref },
    ...(hasDashboard ? [{ icon: Settings, label: 'Settings', description: 'Manage your account', href: '/settings' }] : []),
  ];

  return <>
    <header className={cn(styles.header, scrolled && styles.scrolled)}>
      <div className={styles.backgroundMotion} aria-hidden="true">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none"><path d="M-160 60 C160 -30 320 110 650 40 S1120 -15 1600 55" /><path d="M-160 76 C220 0 400 105 780 26 S1240 30 1600 12" /></svg>
      </div>
      <div className={styles.inner}>
        <div className={styles.brandArea}>
          <button type="button" className={styles.mobileToggle} onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation" aria-expanded={mobileMenuOpen}><Menu size={21} strokeWidth={1.5} /></button>
          <Link href="/" className={styles.brand} aria-label="TrendiZip home"><Image src="/navlogo.png" alt="" width={48} height={48} priority /></Link>
        </div>
        <nav className={styles.navigation} aria-label="Main navigation">{navLinks.map(link => <Link key={link.href} href={link.href} className={cn(styles.navLink, isActive(link.href) && styles.active)} aria-current={isActive(link.href) ? 'page' : undefined}>{link.label}</Link>)}</nav>
        <div className={styles.actions}>
          <button type="button" onClick={() => setIsSearchOpen(true)} className={styles.searchButton} aria-label="Search fashion" title="Search (Ctrl or ⌘ K)"><Search size={18} strokeWidth={1.6} /><span>Search</span></button>
          <div className={styles.utilityActions}>{user && <NotificationBell context="personal" />}<CartSheetTrigger /></div>
          {user ? <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" className={styles.profileTrigger} aria-label="Open account menu">{avatar()}<ChevronDown size={13} className={styles.triggerChevron} /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={13} collisionPadding={12} className={styles.accountMenu}>
              <div className={styles.identity}>{avatar(true)}<div><span className={styles.eyebrow}>Your TrendiZip</span><p className={styles.accountName}>{displayName}</p>{user.email && <p className={styles.email}>{user.email}</p>}</div></div>
              <div className={styles.quickLinks}>
                <DropdownMenuItem asChild className={styles.quickLink}><Link href="/orders" onClick={() => handleCategoryClick('Orders')}><Package size={19} strokeWidth={1.5} /><span>My orders</span><small>Track your pieces</small></Link></DropdownMenuItem>
                <DropdownMenuItem asChild className={styles.quickLink}><Link href="/wishlist"><Heart size={19} strokeWidth={1.5} /><span>Saved pieces</span><small>Your style shortlist</small></Link></DropdownMenuItem>
              </div>
              <div className={styles.menuLinks}>{accountLinks.map(item => <DropdownMenuItem key={item.label} asChild className={styles.menuLink}><Link href={item.href} onClick={() => handleCategoryClick(item.label)}><span className={styles.menuIcon}><item.icon size={17} strokeWidth={1.5} /></span><span><strong>{item.label}</strong><small>{item.description}</small></span><ChevronRight size={14} /></Link></DropdownMenuItem>)}</div>
              <DropdownMenuItem asChild className={styles.studioLink}><Link href={hasDashboard ? '/dashboard' : '/register-as-professional'} onClick={() => { if (hasDashboard) void handleCategoryClick('Dashboard') }}><div><span className={styles.eyebrow}>{hasDashboard ? 'Your workspace' : 'Made for creators'}</span><strong>{hasDashboard ? 'Open dashboard' : 'Bring your designs to TrendiZip'}</strong></div><ArrowUpRight size={19} /></Link></DropdownMenuItem>
              <div className={styles.menuFooter}><span>Good style starts here.</span><DropdownMenuItem className={styles.signOut} disabled={pending} onSelect={() => start(window.location.href)}><LogOut size={14} />Sign out</DropdownMenuItem></div>
            </DropdownMenuContent>
          </DropdownMenu> : <Link href="/auth/signin" className={styles.signIn}>Sign in<ArrowUpRight size={13} /></Link>}
        </div>
      </div>
    </header>
    <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
      <SheetContent side="left" className={styles.mobilePanel} aria-describedby={undefined}>
        <SheetTitle className="sr-only">TrendiZip navigation</SheetTitle><Link href="/" className={styles.brand} aria-label="TrendiZip home" onClick={() => setMobileMenuOpen(false)}><Image src="/navlogo.png" alt="" width={48} height={48} /></Link><p className={styles.mobileIntro}>Find your next favorite.</p>
        <nav className={styles.mobileLinks} aria-label="Mobile navigation">{navLinks.map((link, index) => <Link key={link.href} href={link.href} onClick={() => setMobileMenuOpen(false)} aria-current={isActive(link.href) ? 'page' : undefined}><small>0{index + 1}</small><span>{link.label}</span><ArrowUpRight size={19} /></Link>)}</nav>
        <div className={styles.mobileShortcuts}><Link href={user ? '/wishlist' : '/auth/signin'} onClick={() => setMobileMenuOpen(false)}><Heart size={17} />Saved pieces</Link><Link href={user ? '/orders' : '/auth/signin'} onClick={() => { setMobileMenuOpen(false); if (user) void handleCategoryClick('Orders') }}><Package size={17} />My orders</Link></div>
        <Link href={hasDashboard && user ? '/dashboard' : '/register-as-professional'} className={styles.mobileStudio} onClick={() => setMobileMenuOpen(false)}><span>{hasDashboard && user ? 'Go to your dashboard' : 'Create. Curate. Sell with us.'}</span><ArrowRight size={17} /></Link>
        <div className={styles.mobileAccount}>{user ? <>{avatar()}<div><strong>{displayName}</strong><Link href="/settings" onClick={() => setMobileMenuOpen(false)}>Manage account</Link></div></> : <><p>A little inspiration. A lot of you.</p><Link href="/auth/signin" onClick={() => setMobileMenuOpen(false)}>Sign in / Join TrendiZip<ArrowUpRight size={16} /></Link></>}</div>
      </SheetContent>
    </Sheet>
    <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
  </>;
}
