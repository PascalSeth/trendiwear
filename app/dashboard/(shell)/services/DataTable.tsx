'use client';

import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit,
  Eye,
  Home,
  Layers,
  MoreHorizontal,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import ServiceSheet, { type Service } from '@/app/dashboard/components/sheet/Service/ServiceSheet';
import { VariantSheet } from '@/app/components/services/VariantSheet';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type ServiceCategory = {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: {
    services: number;
  };
};

type StatusFilter = 'All' | 'Active' | 'Inactive';

const formatPrice = (amount: number) =>
  `GH₵ ${Number(amount).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const SkeletonLoader = () => (
  <div className="space-y-5">
    <div className="h-28 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className={`h-28 rounded-3xl animate-pulse ${
            i === 0 ? 'bg-slate-200/70' : 'bg-white border border-slate-200/80'
          }`}
        />
      ))}
    </div>
    <div className="rounded-3xl bg-white border border-slate-200/80 p-5 space-y-4">
      <div className="h-10 rounded-full bg-slate-100 animate-pulse" />
      <div className="space-y-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 rounded-2xl bg-slate-50 animate-pulse" />
        ))}
      </div>
    </div>
  </div>
);

const getColumns = (
  setData: React.Dispatch<React.SetStateAction<Service[]>>,
  setEditingService: React.Dispatch<React.SetStateAction<Service | null>>,
  setVariantsService: React.Dispatch<React.SetStateAction<Service | null>>,
  setViewingService: React.Dispatch<React.SetStateAction<Service | null>>,
  setDeletingService: React.Dispatch<React.SetStateAction<Service | null>>
): ColumnDef<Service>[] => [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && 'indeterminate')
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
  },
  {
    accessorKey: 'name',
    header: 'Service',
    cell: ({ row }) => {
      const service = row.original;
      return (
        <div className="flex items-center gap-3">
          {service.imageUrl ? (
            <div className="relative h-10 w-10 rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
              <Image
                src={service.imageUrl}
                alt={service.name}
                fill
                sizes="40px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="h-10 w-10 rounded-xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] text-xs font-serif font-bold flex items-center justify-center shrink-0">
              {service.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setViewingService(service)}
              className="font-semibold text-slate-900 hover:text-[#2563EB] text-xs text-left truncate block transition-colors cursor-pointer"
            >
              {service.name}
            </button>
            <div className="text-[11px] text-slate-500 truncate">{service.category?.name}</div>
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: 'price',
    header: 'Price',
    cell: ({ row }) => (
      <span className="font-bold text-slate-900 text-xs tabular-nums">
        {formatPrice(Number(row.getValue('price')))}
      </span>
    ),
  },
  {
    accessorKey: 'duration',
    header: 'Duration',
    cell: ({ row }) => (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 tabular-nums">
        <Clock className="h-3.5 w-3.5 text-slate-400" />
        {row.getValue('duration')} min
      </span>
    ),
  },
  {
    id: 'variants',
    header: 'Variants',
    cell: ({ row }) => {
      const variants = row.original.variants || [];
      return (
        <button
          type="button"
          onClick={() => setVariantsService(row.original)}
          className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-slate-200/90 hover:border-blue-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:text-[#1D4ED8] transition-colors cursor-pointer"
        >
          <Layers className="h-3 w-3" />
          <span className="tabular-nums">
            {variants.length} tier{variants.length !== 1 ? 's' : ''}
          </span>
        </button>
      );
    },
  },
  {
    id: 'serviceType',
    header: 'Location',
    cell: ({ row }) =>
      row.original.isHomeService ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
          <Home className="h-3 w-3" />
          Home Visit
        </span>
      ) : (
        <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
          In-Studio
        </span>
      ),
  },
  {
    accessorKey: '_count.bookings',
    header: 'Bookings',
    cell: ({ row }) => (
      <span className="inline-flex items-center justify-center rounded-full bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
        {row.original._count?.bookings ?? 0}
      </span>
    ),
  },
  {
    accessorKey: 'isActive',
    header: 'Visibility',
    cell: ({ row }) => {
      const service = row.original;
      const toggleActive = async () => {
        const nextState = !service.isActive;
        setData((prev) =>
          prev.map((s) => (s.id === service.id ? { ...s, isActive: nextState } : s))
        );
        try {
          const response = await fetch(`/api/services/${service.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isActive: nextState }),
          });
          if (response.ok) {
            const updated = await response.json();
            setData((prev) =>
              prev.map((s) => (s.id === service.id ? { ...s, isActive: updated.isActive } : s))
            );
            toast.success(
              updated.isActive ? `"${service.name}" is now live` : `"${service.name}" moved to draft`
            );
          } else {
            setData((prev) =>
              prev.map((s) => (s.id === service.id ? { ...s, isActive: service.isActive } : s))
            );
            toast.error('Could not update service visibility');
          }
        } catch (error) {
          console.error('Failed to toggle status:', error);
          setData((prev) =>
            prev.map((s) => (s.id === service.id ? { ...s, isActive: service.isActive } : s))
          );
          toast.error('Could not update service visibility');
        }
      };

      return (
        <div className="flex items-center gap-2.5">
          <Switch
            checked={service.isActive}
            onCheckedChange={toggleActive}
            className="data-[state=checked]:bg-[#2563EB]"
          />
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              service.isActive
                ? 'bg-emerald-50 border border-emerald-200/80 text-emerald-700'
                : 'bg-slate-100 border border-slate-200/80 text-slate-600'
            }`}
          >
            {service.isActive ? 'Live' : 'Draft'}
          </span>
        </div>
      );
    },
  },
  {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const service = row.original;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${service.name}`}
              className="h-8 w-8 rounded-full hover:bg-[#EFF6FF] text-slate-500 hover:text-[#2563EB] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 rounded-2xl p-1.5">
            <DropdownMenuLabel className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400">
              Actions
            </DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => setViewingService(service)}
              className="rounded-xl text-xs cursor-pointer"
            >
              <Eye className="mr-2 h-3.5 w-3.5" />
              View Details
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setEditingService(service)}
              className="rounded-xl text-xs cursor-pointer"
            >
              <Edit className="mr-2 h-3.5 w-3.5" />
              Edit Service
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setVariantsService(service)}
              className="rounded-xl text-xs cursor-pointer"
            >
              <Layers className="mr-2 h-3.5 w-3.5" />
              Manage Variants
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setDeletingService(service)}
              className="rounded-xl text-xs text-rose-600 focus:text-rose-600 focus:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

type ServicesDataTableProps = {
  initialData?: Service[];
};

function ServicesDataTable({ initialData }: ServicesDataTableProps) {
  const [data, setData] = useState<Service[]>(initialData || []);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(!initialData);
  const [refreshing, setRefreshing] = useState(false);

  const [editingService, setEditingService] = useState<Service | null>(null);
  const [variantsService, setVariantsService] = useState<Service | null>(null);
  const [viewingService, setViewingService] = useState<Service | null>(null);
  const [deletingService, setDeletingService] = useState<Service | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState({});
  const [userRole, setUserRole] = useState<string | null>(null);

  const fetchServices = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const response = await fetch('/api/services?page=1&limit=50&dashboard=true');
      if (response.ok) {
        const result = await response.json();
        setData(result.services || []);
      } else {
        toast.error('Could not load services right now');
      }
    } catch (error) {
      console.error('Failed to fetch services:', error);
      toast.error('Network error while loading services');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/service-categories');
      if (response.ok) {
        const result = await response.json();
        setCategories(result || []);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const fetchUserRole = async () => {
    try {
      const res = await fetch('/api/user/me');
      if (res.ok) {
        const userData = await res.json();
        setUserRole(userData.user?.role || null);
      }
    } catch (err) {
      console.error('Failed to fetch user role:', err);
    }
  };

  useEffect(() => {
    if (!initialData) {
      fetchServices(false);
    }
    fetchCategories();
    fetchUserRole();
  }, [initialData]);

  const isManagementAllowed = userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';

  const stats = useMemo(() => {
    const total = data.length;
    const active = data.filter((s) => s.isActive).length;
    const drafts = total - active;
    const homeVisits = data.filter((s) => s.isHomeService).length;
    const totalBookings = data.reduce((sum, s) => sum + (s._count?.bookings || 0), 0);
    return { total, active, drafts, homeVisits, totalBookings };
  }, [data]);

  const handleConfirmDelete = async () => {
    if (!deletingService) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/services/${deletingService.id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete service');
      }
      const deletedName = deletingService.name;
      setData((prev) => prev.filter((s) => s.id !== deletingService.id));
      if (viewingService?.id === deletingService.id) setViewingService(null);
      setDeletingService(null);
      toast.success(`"${deletedName}" deleted`);
    } catch (error) {
      console.error('Error deleting service:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete service');
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo(
    () =>
      getColumns(
        setData,
        setEditingService,
        setVariantsService,
        setViewingService,
        setDeletingService
      ),
    []
  );

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
  });

  const handleStatusFilter = (status: StatusFilter) => {
    setStatusFilter(status);
    if (status === 'All') {
      setColumnFilters((filters) => filters.filter((f) => f.id !== 'isActive'));
    } else {
      setColumnFilters((filters) => [
        ...filters.filter((f) => f.id !== 'isActive'),
        { id: 'isActive', value: status === 'Active' },
      ]);
    }
  };

  if (loading) {
    return (
      <>
        <LoadingMarker />
        <SkeletonLoader />
      </>
    );
  }

  const searchValue = (table.getColumn('name')?.getFilterValue() as string) ?? '';

  const filterPills: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'All', label: 'All Services', count: stats.total },
    { key: 'Active', label: 'Live', count: stats.active },
    { key: 'Inactive', label: 'Drafts', count: stats.drafts },
  ];

  return (
    <div className="w-full space-y-5">
      {/* Studio Services Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Services Studio
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Services &amp; Offerings
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage your custom tailoring services, pricing tiers, durations, and booking availability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => fetchServices(true)}
              disabled={refreshing}
              aria-label="Refresh services"
              title="Refresh services"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            </button>

            {isManagementAllowed && (
              <Link
                href="/dashboard/catalogue/category"
                className="inline-flex items-center h-10 px-4 rounded-full border border-slate-200/90 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] transition-colors"
              >
                Manage Categories
              </Link>
            )}

            <ServiceSheet
              categories={categories}
              onServiceAdded={(newService) => {
                setData((prev) => [...prev, newService]);
                toast.success(`"${newService.name}" added to your services`);
              }}
              serviceToEdit={editingService || undefined}
              onServiceUpdated={(updatedService) => {
                setData((prev) =>
                  prev.map((s) => (s.id === updatedService.id ? updatedService : s))
                );
                setEditingService(null);
                toast.success(`"${updatedService.name}" updated`);
              }}
              onClose={() => setEditingService(null)}
            />
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Sapphire Hero Card */}
        <button
          type="button"
          onClick={() => handleStatusFilter('All')}
          className={`text-left relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] transition-transform hover:-translate-y-0.5 cursor-pointer ${
            statusFilter === 'All' ? 'ring-2 ring-blue-400/50 ring-offset-2' : ''
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Total Services
            </span>
            <Layers className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {stats.total}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            {stats.active} live · {stats.drafts} draft
          </p>
        </button>

        {/* Active Live */}
        <button
          type="button"
          onClick={() => handleStatusFilter(statusFilter === 'Active' ? 'All' : 'Active')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'Active'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Live
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Eye className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.active}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Bookable by clients</p>
        </button>

        {/* Home Visits */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Home Visits
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Home className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.homeVisits}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Mobile appointments</p>
        </div>

        {/* Total Bookings */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Bookings
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CalendarCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalBookings.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Across all offerings</p>
        </div>
      </section>

      {/* Main Table Container */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_30px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search services by name..."
                value={searchValue}
                onChange={(event) =>
                  table.getColumn('name')?.setFilterValue(event.target.value)
                }
                className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F8FAFC] border border-slate-200/90 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => table.getColumn('name')?.setFilterValue('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#F8FAFC] border border-slate-200/90 hover:border-blue-200 hover:bg-[#EFF6FF] text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Columns</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 rounded-2xl p-1.5">
                  <DropdownMenuLabel className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Show/Hide Columns
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="my-1" />
                  {table
                    .getAllColumns()
                    .filter((column) => column.getCanHide())
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize rounded-xl text-xs font-medium py-1.5 cursor-pointer"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      >
                        {column.id}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {filterPills.map((opt) => {
              const active = statusFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleStatusFilter(opt.key)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                      : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F8FAFC] border-b border-slate-100">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent border-none">
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-10 px-4 font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="border-b border-slate-100 hover:bg-[#EFF6FF]/40 transition-colors"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="px-4 py-3 text-xs">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-44 text-center">
                    <div className="flex flex-col items-center justify-center space-y-1.5">
                      <span className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-1">
                        <Layers className="h-5 w-5" />
                      </span>
                      <p className="text-sm font-semibold text-slate-800">No services found</p>
                      <p className="text-xs text-slate-500">
                        Try clearing your search filter or add a new tailoring service.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs bg-[#F8FAFC]/60">
          <p className="text-slate-500 tabular-nums">
            {table.getFilteredSelectedRowModel().rows.length} of{' '}
            {table.getFilteredRowModel().rows.length} selected
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 disabled:opacity-45 cursor-pointer transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 disabled:opacity-45 cursor-pointer transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Service Details Dialog */}
      <Dialog open={!!viewingService} onOpenChange={(open) => !open && setViewingService(null)}>
        <DialogContent className="max-w-md rounded-3xl border-slate-200 p-0 overflow-hidden">
          {viewingService && (
            <>
              <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                  {viewingService.category?.name || 'Service'}
                </p>
                <DialogTitle className="font-serif text-xl text-white mt-0.5">
                  {viewingService.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-sky-100/85 mt-1">
                  {viewingService.isActive ? 'Live on storefront' : 'Saved as draft'} ·{' '}
                  {viewingService.isHomeService ? 'Home visit available' : 'In-studio only'}
                </DialogDescription>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                    <p className="font-mono text-[10px] uppercase text-slate-400">Price</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                      {formatPrice(viewingService.price)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                    <p className="font-mono text-[10px] uppercase text-slate-400">Duration</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                      {viewingService.duration} min
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                    <p className="font-mono text-[10px] uppercase text-slate-400">Bookings</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                      {viewingService._count?.bookings ?? 0}
                    </p>
                  </div>
                </div>
                {viewingService.description && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {viewingService.description}
                  </p>
                )}
                <DialogFooter className="gap-2 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingService;
                      setViewingService(null);
                      setEditingService(target);
                    }}
                    className="h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Edit Service
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingService(null)}
                    className="h-9 px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </DialogFooter>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingService} onOpenChange={(open) => !open && setDeletingService(null)}>
        <DialogContent className="max-w-sm rounded-3xl border-slate-200">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg text-slate-900">
              Delete Service?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Are you sure you want to delete &ldquo;{deletingService?.name}&rdquo;? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 mt-2">
            <button
              type="button"
              onClick={() => setDeletingService(null)}
              disabled={deleting}
              className="h-9 px-4 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="h-9 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete Service'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Variant Management Sheet */}
      {variantsService && (
        <VariantSheet
          isOpen={!!variantsService}
          serviceId={variantsService.id}
          serviceName={variantsService.name}
          existingVariants={variantsService.variants || []}
          onClose={() => setVariantsService(null)}
          onSuccess={() => {
            fetchServices(true);
          }}
        />
      )}
    </div>
  );
}

export default ServicesDataTable;
