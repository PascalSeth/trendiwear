'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import {
  Car,
  CheckCircle2,
  Hash,
  PauseCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface Rider {
  id: string;
  name: string;
  phone: string;
  licenseNumber: string | null;
  vehicleType: string | null;
  isActive: boolean;
  createdAt: string;
}

type StatusFilter = 'all' | 'active' | 'inactive';

export default function RidersPage() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [riderToDelete, setRiderToDelete] = useState<Rider | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [newRider, setNewRider] = useState({
    name: '',
    phone: '',
    licenseNumber: '',
    vehicleType: 'bike',
  });

  const fetchRiders = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const res = await fetch('/api/riders');
      if (res.ok) {
        const data = await res.json();
        setRiders(data.riders || []);
      }
    } catch (error) {
      console.error('Failed to fetch riders:', error);
      toast.error('Failed to load riders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRiders(false);
  }, [fetchRiders]);

  const handleAddRider = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/riders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRider),
      });

      if (res.ok) {
        toast.success('Rider added successfully');
        setIsAddDialogOpen(false);
        setNewRider({ name: '', phone: '', licenseNumber: '', vehicleType: 'bike' });
        fetchRiders(true);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Failed to add rider');
      }
    } catch {
      toast.error('An error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleRiderStatus = async (id: string, currentStatus: boolean) => {
    try {
      const res = await fetch(`/api/riders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentStatus }),
      });

      if (res.ok) {
        setRiders((prev) =>
          prev.map((r) => (r.id === id ? { ...r, isActive: !currentStatus } : r))
        );
        toast.success(`Rider ${!currentStatus ? 'activated' : 'deactivated'}`);
      } else {
        toast.error('Failed to update status');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const confirmDeleteRider = async () => {
    if (!riderToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/riders/${riderToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        setRiders((prev) => prev.filter((r) => r.id !== riderToDelete.id));
        toast.success(`"${riderToDelete.name}" removed from fleet`);
        setRiderToDelete(null);
      } else {
        toast.error('Failed to delete rider');
      }
    } catch {
      toast.error('Failed to delete rider');
    } finally {
      setDeleting(false);
    }
  };

  const stats = useMemo(() => {
    const total = riders.length;
    const active = riders.filter((r) => r.isActive).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [riders]);

  const filteredRiders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return riders.filter((r) => {
      if (statusFilter === 'active' && !r.isActive) return false;
      if (statusFilter === 'inactive' && r.isActive) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        (r.vehicleType?.toLowerCase().includes(q) ?? false) ||
        (r.licenseNumber?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [riders, searchQuery, statusFilter]);

  return (
    <div className="w-full min-h-full bg-[#F8FAFC]">
      <div className="w-full max-w-7xl mx-auto space-y-5 p-4 sm:p-6 pb-8">
        {/* Header Card */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
          />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Fleet &amp; Dispatch
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
                Rider Management
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Manage delivery personnel, vehicle assignments, and active dispatch readiness.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-center">
              <button
                type="button"
                onClick={() => fetchRiders(true)}
                disabled={refreshing}
                aria-label="Refresh riders"
                className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`}
                />
              </button>

              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Delivery Rider</span>
                  </button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[440px] rounded-3xl border-slate-200 p-0 overflow-hidden bg-white">
                  <form onSubmit={handleAddRider}>
                    <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white">
                      <DialogHeader className="text-left space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-sky-200">
                          Fleet Registration
                        </p>
                        <DialogTitle className="font-serif text-xl font-normal text-white">
                          Add Delivery Rider
                        </DialogTitle>
                        <DialogDescription className="text-xs text-sky-100/85">
                          Enter rider contact and vehicle details for order dispatch.
                        </DialogDescription>
                      </DialogHeader>
                    </div>

                    <div className="p-5 space-y-4">
                      <div className="space-y-1.5">
                        <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Full Name
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Samuel Amponsah"
                          value={newRider.name}
                          onChange={(e) => setNewRider({ ...newRider, name: e.target.value })}
                          required
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          placeholder="024 XXX XXXX"
                          value={newRider.phone}
                          onChange={(e) => setNewRider({ ...newRider, phone: e.target.value })}
                          required
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs text-slate-900 tabular-nums"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Vehicle
                          </label>
                          <select
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs text-slate-900"
                            value={newRider.vehicleType || 'bike'}
                            onChange={(e) =>
                              setNewRider({ ...newRider, vehicleType: e.target.value })
                            }
                          >
                            <option value="bike">Motorbike</option>
                            <option value="car">Car</option>
                            <option value="van">Van</option>
                            <option value="truck">Truck</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            License ID
                          </label>
                          <input
                            type="text"
                            placeholder="Optional"
                            value={newRider.licenseNumber || ''}
                            onChange={(e) =>
                              setNewRider({ ...newRider, licenseNumber: e.target.value })
                            }
                            className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs text-slate-900"
                          />
                        </div>
                      </div>

                      <DialogFooter className="gap-2 sm:gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsAddDialogOpen(false)}
                          className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {submitting ? (
                            <LoadingMarker />
                          ) : (
                            <Truck className="h-3.5 w-3.5" />
                          )}
                          <span>Register Rider</span>
                        </button>
                      </DialogFooter>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </section>

        {/* Bento KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-left relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] transition-transform hover:-translate-y-0.5 cursor-pointer ${
              statusFilter === 'all' ? 'ring-2 ring-blue-400/50 ring-offset-2' : ''
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
            />
            <div className="relative z-10 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
                Total Riders
              </span>
              <Users className="h-4 w-4 text-sky-200" />
            </div>
            <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
              {stats.total}
            </p>
            <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
              {stats.active} active · {stats.inactive} standby
            </p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
            className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
              statusFilter === 'active'
                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Fleet
              </span>
              <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {stats.active}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Ready for order dispatch</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'inactive' ? 'all' : 'inactive')}
            className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
              statusFilter === 'inactive'
                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Standby / Inactive
              </span>
              <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <PauseCircle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {stats.inactive}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Temporarily offline</p>
          </button>
        </section>

        {/* Search & Filter Toolbar */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name, phone, or vehicle..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F8FAFC] border border-slate-200/90 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: 'all', label: 'All', count: stats.total },
                  { key: 'active', label: 'Active', count: stats.active },
                  { key: 'inactive', label: 'Inactive', count: stats.inactive },
                ] as const
              ).map((pill) => {
                const active = statusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(pill.key)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                        : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`rounded-full px-1.5 font-mono text-[10px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rider Cards Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <LoadingMarker />
            </div>
          ) : filteredRiders.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRiders.map((rider) => (
                <div
                  key={rider.id}
                  className="group rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] hover:border-blue-200 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="h-10 w-10 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                        <Truck className="h-4 w-4" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                            rider.isActive
                              ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {rider.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRiderToDelete(rider)}
                          aria-label={`Delete ${rider.name}`}
                          className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200/80 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{rider.name}</h3>
                      <div className="mt-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-slate-700 tabular-nums">
                          <Phone className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                          <span>{rider.phone}</span>
                        </div>
                        {rider.vehicleType && (
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <Car className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                            <span className="capitalize">{rider.vehicleType}</span>
                          </div>
                        )}
                        {rider.licenseNumber && (
                          <div className="flex items-center gap-2 text-xs text-slate-600 font-mono">
                            <Hash className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                            <span>ID: {rider.licenseNumber}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleRiderStatus(rider.id, rider.isActive)}
                    className={`w-full h-9 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      rider.isActive
                        ? 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-700'
                        : 'border-blue-200 bg-[#EFF6FF] hover:bg-blue-100 text-[#1D4ED8]'
                    }`}
                  >
                    {rider.isActive ? 'Deactivate Rider' : 'Activate Rider'}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] py-14 px-6 text-center">
              <div className="h-12 w-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-3">
                <Truck className="h-5 w-5" />
              </div>
              <h2 className="font-serif text-lg text-slate-900">No Delivery Riders Found</h2>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                Register your delivery fleet to start assigning riders to customer orders.
              </p>
              <button
                type="button"
                onClick={() => setIsAddDialogOpen(true)}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Rider</span>
              </button>
            </div>
          )}
        </section>

        {/* Delete Confirmation Modal */}
        <Dialog
          open={Boolean(riderToDelete)}
          onOpenChange={(open) => {
            if (!open) setRiderToDelete(null);
          }}
        >
          <DialogContent className="sm:max-w-sm rounded-3xl border-slate-200 p-6 bg-white">
            <DialogHeader className="text-left space-y-2">
              <div className="h-10 w-10 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
                <Trash2 className="h-4 w-4" />
              </div>
              <DialogTitle className="font-serif text-xl font-normal text-slate-900">
                Remove rider?
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 leading-relaxed">
                Are you sure you want to remove{' '}
                <span className="font-semibold text-slate-900">{riderToDelete?.name}</span> from
                your delivery fleet?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-2 pt-3">
              <button
                type="button"
                onClick={() => setRiderToDelete(null)}
                disabled={deleting}
                className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRider}
                disabled={deleting}
                className="flex-1 h-10 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Removing…' : 'Remove Rider'}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
