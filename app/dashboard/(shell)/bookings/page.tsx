import { requireAuth } from '@/lib/auth';
import { BookingsManager } from './BookingsManager';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Booking Management | Dashboard',
  description: 'Manage your professional service appointments and requests.',
};

export default async function DashboardBookingsPage() {
  const user = await requireAuth();

  // Redirect or show denuded access if not professional/admin
  if (!['PROFESSIONAL', 'ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
    return (
      <div className="w-full max-w-2xl mx-auto p-6 sm:p-10">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
            Restricted Access
          </p>
          <h1 className="font-serif text-xl sm:text-2xl text-slate-900 mt-1">
            Professional Credentials Required
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            You do not have permission to view or manage studio appointment bookings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="w-full max-w-7xl mx-auto p-3.5 sm:p-6">
      <BookingsManager />
    </main>
  );
}
