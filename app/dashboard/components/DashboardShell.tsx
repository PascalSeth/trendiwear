'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import DashboardTopBar from './DashboardTopBar';
import DashboardSidebar from './DashboardSidebar';
import DashboardBottomNav from './DashboardBottomNav';
import { Role } from '@prisma/client';
import type { UserInfo } from './ServerDashboardShell';

interface DashboardShellProps {
  children: React.ReactNode;
  role: Role;
  userInfo: UserInfo;
}

const DashboardShell: React.FC<DashboardShellProps> = ({ children, role, userInfo }) => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const pathname = usePathname();

  // Auto-close mobile drawer on route change
  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [pathname]);

  // Lock background scroll when mobile drawer is open
  useEffect(() => {
    if (!isMobileSidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobileSidebarOpen]);

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden bg-[#F8FAFC] text-slate-900 selection:bg-blue-600/15 selection:text-blue-700">
      {/* Subtle Blue Studio Glow Wash */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-28 right-0 h-[420px] w-[580px] rounded-full blur-[120px] opacity-60"
          style={{
            background:
              'radial-gradient(circle, rgba(59, 130, 246, 0.22) 0%, rgba(147, 197, 253, 0.16) 45%, transparent 75%)',
          }}
        />
        <div
          className="absolute bottom-0 left-[15%] h-[320px] w-[420px] rounded-full blur-[110px] opacity-40"
          style={{
            background:
              'radial-gradient(circle, rgba(37, 99, 235, 0.12) 0%, transparent 72%)',
          }}
        />
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <DashboardSidebar
          role={role}
          userInfo={userInfo}
          collapsed={isSidebarCollapsed}
          onToggle={() => setIsSidebarCollapsed((prev) => !prev)}
        />
      </div>

      {/* Animated Mobile Sidebar Drawer */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="absolute left-0 top-0 h-[100dvh] w-[272px] max-w-[82vw] overflow-hidden bg-white shadow-2xl"
            >
              <DashboardSidebar
                role={role}
                userInfo={userInfo}
                isMobileDrawer
                onClose={() => setIsMobileSidebarOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={`relative min-h-[100dvh] transition-all duration-500 ease-in-out ${
          isSidebarCollapsed ? 'lg:ml-16' : 'lg:ml-56'
        }`}
      >
        <div className="flex flex-col min-h-[100dvh] lg:h-[100dvh]">
          <header className="sticky top-0 z-40">
            <DashboardTopBar
              onMenuClick={() => setIsMobileSidebarOpen(true)}
              onDesktopToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
              isSidebarCollapsed={isSidebarCollapsed}
              userInfo={userInfo}
            />
          </header>

          <main className="flex-1 lg:overflow-y-auto scrollbar-hide">
            <div className="mx-auto w-full max-w-[1600px] pb-24 lg:pb-0">
              <div className="relative">{children}</div>
            </div>
          </main>
        </div>
      </div>

      {/* Floating Mobile Bottom Navigation Pill */}
      <DashboardBottomNav
        role={role}
        isMenuOpen={isMobileSidebarOpen}
        onMenuClick={() => setIsMobileSidebarOpen((prev) => !prev)}
      />
    </div>
  );
};

export default DashboardShell;
