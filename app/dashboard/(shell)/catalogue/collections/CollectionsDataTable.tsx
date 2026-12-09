'use client';

import * as React from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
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
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit,
  Eye,
  ImageIcon,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';

import CollectionSheet from '@/app/dashboard/components/sheet/Collections/CollectionSheet';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type Collection = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  season?: 'SPRING' | 'SUMMER' | 'FALL' | 'WINTER' | 'ALL_SEASON';
  isActive: boolean;
  isFeatured: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  _count: {
    products: number;
  };
};

type FilterKey = 'all' | 'active' | 'featured' | 'warm';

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-56 rounded-3xl bg-slate-50 animate-pulse" />
        ))}
      </div>
    </div>
  </div>
);

export function CollectionsTable() {
  const [collections, setCollections] = React.useState<Collection[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [isSheetOpen, setIsSheetOpen] = React.useState(false);

  const [viewMode, setViewMode] = React.useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<FilterKey>('all');

  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});

  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [collectionToDelete, setCollectionToDelete] = React.useState<Collection | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const fetchData = React.useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const collectionsResponse = await fetch('/api/collections');
      if (!collectionsResponse.ok) {
        const errorData = await collectionsResponse.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error! status: ${collectionsResponse.status}`);
      }
      const collectionsData = await collectionsResponse.json();
      setCollections(collectionsData || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching collections:', err);
      const msg = err instanceof Error ? err.message : 'Failed to fetch collections';
      setError(msg);
      setCollections([]);
      toast.error(msg, { description: 'Please try again later.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  const stats = React.useMemo(() => {
    const total = collections.length;
    const active = collections.filter((c) => c.isActive).length;
    const inactive = total - active;
    const featured = collections.filter((c) => c.isFeatured).length;
    const warm = collections.filter((c) => c.season === 'SPRING' || c.season === 'SUMMER').length;
    return { total, active, inactive, featured, warm };
  }, [collections]);

  const filteredCollections = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return collections.filter((col) => {
      if (statusFilter === 'active' && !col.isActive) return false;
      if (statusFilter === 'featured' && !col.isFeatured) return false;
      if (statusFilter === 'warm' && col.season !== 'SPRING' && col.season !== 'SUMMER') {
        return false;
      }

      if (!q) return true;
      return (
        col.name.toLowerCase().includes(q) ||
        col.slug.toLowerCase().includes(q) ||
        (col.description?.toLowerCase().includes(q) ?? false) ||
        (col.season?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [collections, searchQuery, statusFilter]);

  const handleCollectionAdded = (newCollection: Collection) => {
    setCollections((prev) => [...prev, newCollection]);
    toast.success('Collection added', {
      description: `"${newCollection.name}" has been added to your catalogue.`,
    });
  };

  const requestDelete = (collection: Collection) => {
    setCollectionToDelete(collection);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!collectionToDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/collections/${collectionToDelete.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to delete collection');
      }

      setCollections((prev) => prev.filter((col) => col.id !== collectionToDelete.id));
      toast.success(`"${collectionToDelete.name}" deleted`);
      setDeleteDialogOpen(false);
      setCollectionToDelete(null);
    } catch (err) {
      console.error('Error deleting collection:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to delete collection');
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    toast.success('Collection ID copied to clipboard');
  };

  const openEditSheet = (collection: Collection) => {
    setEditingCollection(collection);
    setIsSheetOpen(true);
  };

  const openCreateSheet = () => {
    setEditingCollection(null);
    setIsSheetOpen(true);
  };

  const columns: ColumnDef<Collection>[] = [
    {
      id: 'select',
      header: ({ table: tbl }) => (
        <Checkbox
          checked={
            tbl.getIsAllPageRowsSelected() ||
            (tbl.getIsSomePageRowsSelected() && 'indeterminate')
          }
          onCheckedChange={(value) => tbl.toggleAllPageRowsSelected(!!value)}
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
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'imageUrl',
      header: 'Cover',
      cell: ({ row }) => {
        const imageUrl = row.getValue('imageUrl') as string | undefined;
        return imageUrl ? (
          <div className="relative h-12 w-16 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 shrink-0">
            <Image
              src={imageUrl}
              alt={row.original.name}
              fill
              sizes="64px"
              className="object-cover"
            />
          </div>
        ) : (
          <div className="h-12 w-16 rounded-xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-center shrink-0">
            <ImageIcon className="h-4 w-4 text-[#2563EB]" />
          </div>
        );
      },
    },
    {
      accessorKey: 'name',
      header: ({ column }) => (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-900 cursor-pointer"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          <span>Collection</span>
          <ArrowUpDown className="h-3 w-3" />
        </button>
      ),
      cell: ({ row }) => (
        <div className="min-w-0">
          <span className="font-semibold text-xs sm:text-[13px] text-slate-900 truncate block">
            {row.getValue('name') as string}
          </span>
          {row.original.description ? (
            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5 max-w-xs">
              {row.original.description}
            </p>
          ) : (
            <p className="font-mono text-[10px] text-slate-400 mt-0.5">/{row.original.slug}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'season',
      header: 'Season',
      cell: ({ row }) => {
        const season = row.getValue('season') as string | undefined;
        return season ? (
          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] capitalize">
            {season.toLowerCase().replace('_', ' ')}
          </span>
        ) : (
          <span className="text-xs text-slate-300">—</span>
        );
      },
    },
    {
      accessorKey: '_count',
      header: 'Products',
      cell: ({ row }) => (
        <span className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 tabular-nums">
          {row.original._count.products} pieces
        </span>
      ),
    },
    {
      accessorKey: 'isFeatured',
      header: 'Featured',
      cell: ({ row }) => {
        const isFeatured = row.getValue('isFeatured') as boolean;
        return (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
              isFeatured
                ? 'bg-amber-50 border-amber-200/80 text-amber-700'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            {isFeatured && <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />}
            {isFeatured ? 'Featured' : 'Regular'}
          </span>
        );
      },
    },
    {
      accessorKey: 'isActive',
      header: 'Status',
      cell: ({ row }) => {
        const isActive = row.getValue('isActive') as boolean;
        return (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
              isActive
                ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                : 'bg-rose-50 border-rose-200/80 text-rose-700'
            }`}
          >
            {isActive ? 'Active' : 'Inactive'}
          </span>
        );
      },
    },
    {
      accessorKey: 'order',
      header: ({ column }) => (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-900 cursor-pointer"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          <span>Order</span>
          <ArrowUpDown className="h-3 w-3" />
        </button>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
          #{row.getValue('order') as number}
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const collection = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => openEditSheet(collection)}
              aria-label={`Edit ${collection.name}`}
              className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200/80 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-500 hover:text-[#2563EB] transition-colors cursor-pointer"
            >
              <Edit className="h-3.5 w-3.5" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open menu"
                  className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-2xl border-slate-200/90 p-1.5">
                <DropdownMenuLabel className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Collection Actions
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => handleCopyId(collection.id)}
                  className="rounded-xl text-xs cursor-pointer"
                >
                  <Copy className="mr-2 h-3.5 w-3.5 text-slate-400" />
                  Copy collection ID
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => openEditSheet(collection)}
                  className="rounded-xl text-xs cursor-pointer"
                >
                  <Edit className="mr-2 h-3.5 w-3.5 text-[#2563EB]" />
                  Edit collection
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => requestDelete(collection)}
                  className="rounded-xl text-xs text-rose-600 focus:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                  Delete collection
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const table = useReactTable({
    data: filteredCollections,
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

  if (loading) {
    return (
      <>
        <LoadingMarker />
        <SkeletonLoader />
      </>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mb-3">
          <Layers className="h-5 w-5" />
        </div>
        <h2 className="font-serif text-xl text-slate-900">Unable to load collections</h2>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">{error}</p>
        <button
          type="button"
          onClick={() => fetchData(false)}
          className="mt-4 inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const filterPills: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'active', label: 'Active Drops', count: stats.active },
    { key: 'featured', label: 'Featured', count: stats.featured },
    { key: 'warm', label: 'Spring / Summer', count: stats.warm },
  ];

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Curated Showcase
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Featured Collections
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Group your pieces into seasonal capsules, new arrivals, and frontpage editorial showcases.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={refreshing}
              aria-label="Refresh collections"
              title="Refresh collections"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={openCreateSheet}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Collection</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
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
              Total Collections
            </span>
            <Layers className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {stats.total}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            {stats.active} active · {stats.inactive} inactive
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
              Active Drops
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Eye className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.active}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Live on marketplace</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'featured' ? 'all' : 'featured')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'featured'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Featured Frontpage
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Star className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.featured}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Highlighted showcases</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'warm' ? 'all' : 'warm')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'warm'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Spring / Summer
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Sun className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.warm}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Warm-season edits</p>
        </button>
      </section>

      <CollectionSheet
        isOpen={isSheetOpen}
        onClose={() => {
          setIsSheetOpen(false);
          setEditingCollection(null);
        }}
        hideTrigger={true}
        onCollectionAdded={handleCollectionAdded}
        collectionToEdit={editingCollection || undefined}
        onCollectionUpdated={(updatedCollection) => {
          setCollections((prev) =>
            prev.map((col) => (col.id === updatedCollection.id ? updatedCollection : col))
          );
          setEditingCollection(null);
          setIsSheetOpen(false);
        }}
      />

      {/* Main Content Container */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
        {/* Command Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search collections or seasons..."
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

            <div className="flex flex-wrap items-center gap-2.5">
              {viewMode === 'table' && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#F8FAFC] border border-slate-200/90 hover:border-blue-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                      <span>Columns</span>
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="rounded-2xl border-slate-200/90 p-1.5">
                    {table
                      .getAllColumns()
                      .filter((column) => column.getCanHide())
                      .map((column) => (
                        <DropdownMenuCheckboxItem
                          key={column.id}
                          className="capitalize text-xs rounded-xl cursor-pointer"
                          checked={column.getIsVisible()}
                          onCheckedChange={(value) => column.toggleVisibility(!!value)}
                        >
                          {column.id === '_count' ? 'Products' : column.id}
                        </DropdownMenuCheckboxItem>
                      ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <div
                role="group"
                aria-label="Collection view mode"
                className="inline-flex items-center rounded-full bg-[#F1F5F9] p-1 border border-slate-200/80"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#2563EB] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.55)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Lookbook</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-[#2563EB] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.55)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span>Table</span>
                </button>
              </div>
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
                  onClick={() => setStatusFilter(opt.key)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                      : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded-full px-1.5 font-mono text-[10px] tabular-nums ${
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

        {/* Lookbook Card Grid */}
        {viewMode === 'grid' ? (
          filteredCollections.length > 0 ? (
            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCollections.map((col) => (
                <div
                  key={col.id}
                  className="group rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] hover:border-blue-200 transition-all flex flex-col"
                >
                  <div className="relative h-44 w-full bg-[#F8FAFC] overflow-hidden border-b border-slate-100">
                    {col.imageUrl ? (
                      <Image
                        src={col.imageUrl}
                        alt={col.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#F8FAFC] to-[#EFF6FF]">
                        <div className="h-11 w-11 rounded-2xl bg-white border border-blue-100 flex items-center justify-center text-[#2563EB] shadow-2xs">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          No cover image
                        </span>
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md border ${
                          col.isActive
                            ? 'bg-emerald-50/95 border-emerald-200/80 text-emerald-700'
                            : 'bg-rose-50/95 border-rose-200/80 text-rose-700'
                        }`}
                      >
                        {col.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {col.isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50/95 border border-amber-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 backdrop-blur-md">
                          <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                          Featured
                        </span>
                      )}
                    </div>

                    <span className="absolute top-3 right-3 rounded-full bg-[#081226]/75 backdrop-blur-md px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                      #{col.order}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm text-slate-900 truncate">
                            {col.name}
                          </h3>
                          <p className="font-mono text-[10px] text-slate-400 truncate mt-0.5">
                            /{col.slug}
                          </p>
                        </div>
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] shrink-0 tabular-nums">
                          {col._count.products} pieces
                        </span>
                      </div>

                      {col.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 mt-2 leading-relaxed">
                          {col.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      {col.season ? (
                        <span className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 capitalize">
                          {col.season.toLowerCase().replace('_', ' ')}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">All seasons</span>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditSheet(col)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200/80 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                        >
                          <Edit className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(col)}
                          aria-label={`Delete ${col.name}`}
                          className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200/80 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-14 px-6 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-3">
                <Layers className="h-5 w-5" />
              </div>
              <p className="font-serif text-lg text-slate-900">No collections found</p>
              <p className="text-xs text-slate-500 mt-1">
                Create your first collection to showcase seasonal edits on your storefront.
              </p>
              <button
                type="button"
                onClick={openCreateSheet}
                className="mt-4 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Collection
              </button>
            </div>
          )
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <Table className="w-full">
                <TableHeader className="bg-[#F8FAFC]">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id} className="border-slate-100 hover:bg-transparent">
                      {headerGroup.headers.map((header) => (
                        <TableHead
                          key={header.id}
                          className="h-10 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 px-4"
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
                        data-state={row.getIsSelected() && 'selected'}
                        className="border-slate-100 hover:bg-[#F8FAFC]/80 transition-colors"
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
                      <TableCell colSpan={columns.length} className="h-32 text-center">
                        <div className="flex flex-col items-center justify-center py-8">
                          <Layers className="h-8 w-8 text-slate-300 mb-2" />
                          <span className="font-serif text-base text-slate-900">
                            No collections found
                          </span>
                          <span className="text-xs text-slate-500 mt-0.5">
                            Create your first collection to showcase your catalogue.
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card List for Table Mode */}
            <div className="md:hidden divide-y divide-slate-100">
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => {
                  const col = row.original;
                  return (
                    <div key={row.id} className="p-4 space-y-3 hover:bg-[#F8FAFC]/70 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {col.imageUrl ? (
                            <div className="h-11 w-14 shrink-0 relative rounded-xl overflow-hidden border border-slate-200/80">
                              <Image
                                src={col.imageUrl}
                                alt={col.name}
                                fill
                                sizes="56px"
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="h-11 w-14 shrink-0 bg-[#EFF6FF] rounded-xl flex items-center justify-center border border-blue-100">
                              <ImageIcon className="h-4 w-4 text-[#2563EB]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 truncate">
                              {col.name}
                            </p>
                            <p className="text-[10px] font-mono text-slate-400 truncate">
                              /{col.slug}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border shrink-0 ${
                            col.isActive
                              ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                              : 'bg-rose-50 border-rose-200/80 text-rose-700'
                          }`}
                        >
                          {col.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                            {col._count.products} pieces
                          </span>
                          {col.season && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 capitalize">
                              {col.season.toLowerCase().replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditSheet(col)}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#2563EB]"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete(col)}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200 bg-white text-slate-500 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-10 text-center">
                  <Layers className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-serif text-base text-slate-900">No collections found</p>
                </div>
              )}
            </div>

            {filteredCollections.length > 0 && (
              <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-[#F8FAFC]/70 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <p className="text-xs text-slate-500 tabular-nums">
                  {table.getFilteredSelectedRowModel().rows.length} of{' '}
                  {table.getFilteredRowModel().rows.length} row(s) selected
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    {table.getState().pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}
                  </span>
                  <button
                    type="button"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Delete Confirmation Modal */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-sm rounded-3xl border-slate-200 p-6 bg-white">
          <DialogHeader className="text-left space-y-2">
            <div className="h-10 w-10 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
              <Trash2 className="h-4 w-4" />
            </div>
            <DialogTitle className="font-serif text-xl font-normal text-slate-900">
              Delete collection?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{collectionToDelete?.name}</span>?
              Products inside it will remain in your catalogue.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-3">
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleting}
              className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="flex-1 h-10 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete Collection'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
