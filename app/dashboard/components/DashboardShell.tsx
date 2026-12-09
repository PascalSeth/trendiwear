'use client';

import { useState, useEffect } from 'react';
import DashboardTopBar from './DashboardTopBar';
import DashboardSidebar from './DashboardSidebar';
import DashboardBottomNav from './DashboardBottomNav';
import { Role } from '@prisma/client';
import { X } from 'lucide-react';
import type { UserInfo } from './ServerDashboardShell';


interface DashboardShellProps {
  children: React.ReactNode;
  role: Role;
  userInfo: UserInfo;
}

const DashboardShell: React.FC<DashboardShellProps> = ({ children, role, userInfo }) => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);




  // Handle global search shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        // Trigger search - for now just console log or focus if we had a global search component
        console.log('Search triggered');
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F8FAFC] text-slate-900 selection:bg-blue-600/15 selection:text-blue-700">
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
          onToggle={() => setIsSidebarCollapsed(prev => !prev)}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-md transition-all duration-300"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-56 border-r border-slate-200 bg-white/90 shadow-2xl backdrop-blur-2xl">
            <div className="relative h-full">
                <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className="absolute right-4 top-4 z-10 rounded-full p-2 text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-900"
                >
                <X className="h-5 w-5" />
                </button>
                <DashboardSidebar role={role} userInfo={userInfo} />
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`relative min-h-screen transition-all duration-500 ease-in-out ${
          isSidebarCollapsed ? 'lg:ml-16' : 'lg:ml-56'
        }`}
      >
        <div className="flex flex-col h-[100dvh]">
          <header className="sticky top-0 z-50">
            <DashboardTopBar
              onMenuClick={() => setIsMobileSidebarOpen(true)}
              onDesktopToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
              isSidebarCollapsed={isSidebarCollapsed}
              userInfo={userInfo}
            />
          </header>

          <main className="flex-1 overflow-y-auto scrollbar-hide">
            <div className="mx-auto w-full max-w-[1600px] animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="relative">
                  {children}
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <DashboardBottomNav 
        role={role} 
        onMenuClick={() => setIsMobileSidebarOpen(true)} 
      />
    </div>
  );
};

export default DashboardShell;
