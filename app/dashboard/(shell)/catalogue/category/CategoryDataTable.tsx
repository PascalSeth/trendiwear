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
  FolderOpen,
  FolderTree,
  GitBranch,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';

import ProductCategorySheet from '@/app/dashboard/components/sheet/ProductCategory/ProductCategorySheet';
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

type Category = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  isActive: boolean;
  order: number;
  parent?: {
    id: string;
    name: string;
  };
  children: Array<{
    id: string;
    name: string;
  }>;
  _count: {
    products: number;
  };
};

type StatusFilter = 'all' | 'active' | 'inactive' | 'parents' | 'subcategories';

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

export function CategoryTable() {
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [editingCategory, setEditingCategory] = React.useState<Category | null>(null);

  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'order', desc: false }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [bulkActionLoading, setBulkActionLoading] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<'tree' | 'table' | 'grid'>('tree');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');

  // Confirmation dialogs
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [categoryToDelete, setCategoryToDelete] = React.useState<Category | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [bulkParentDialogOpen, setBulkParentDialogOpen] = React.useState(false);
  const [pendingParentChange, setPendingParentChange] = React.useState<{
    parentId: string | null;
    parentName: string;
  } | null>(null);

  const fetchCategories = React.useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const response = await fetch('/api/categories');
      if (!response.ok) {
        throw new Error(`Failed to fetch categories: ${response.statusText}`);
      }

      const data = await response.json();
      setCategories(data || []);
    } catch (err) {
      console.error('Error fetching categories:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch categories';
      setError(errorMessage);
      setCategories([]);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    fetchCategories(false);
  }, [fetchCategories]);

  const stats = React.useMemo(() => {
    const total = categories.length;
    const active = categories.filter((c) => c.isActive).length;
    const inactive = total - active;
    const parents = categories.filter((c) => !c.parentId).length;
    const subcategories = categories.filter((c) => Boolean(c.parentId)).length;
    return { total, active, inactive, parents, subcategories };
  }, [categories]);

  const filteredCategories = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories.filter((cat) => {
      if (statusFilter === 'active' && !cat.isActive) return false;
      if (statusFilter === 'inactive' && cat.isActive) return false;
      if (statusFilter === 'parents' && cat.parentId) return false;
      if (statusFilter === 'subcategories' && !cat.parentId) return false;

      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.description?.toLowerCase().includes(q) ?? false) ||
        (cat.parent?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [categories, searchQuery, statusFilter]);

  const openNewCategorySheet = () => {
    setEditingCategory({
      id: '',
      name: '',
      slug: '',
      isActive: true,
      order: 0,
      children: [],
      _count: { products: 0 },
    } as Category);
  };

  const requestDelete = (category: Category) => {
    setCategoryToDelete(category);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!categoryToDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/categories/${categoryToDelete.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to delete category');
      }

      setCategories((prev) => prev.filter((cat) => cat.id !== categoryToDelete.id));
      toast.success(`"${categoryToDelete.name}" deleted`);
      setDeleteDialogOpen(false);
      setCategoryToDelete(null);
    } catch (err) {
      console.error('Error deleting category:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to delete category');
    } finally {
      setDeleting(false);
    }
  };

  const requestBulkChangeParent = (newParentId: string | null, parentName: string) => {
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length === 0) return;
    setPendingParentChange({ parentId: newParentId, parentName });
    setBulkParentDialogOpen(true);
  };

  const confirmBulkChangeParent = async () => {
    if (!pendingParentChange) return;
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length === 0) return;

    setBulkActionLoading(true);
    try {
      const updatePromises = selectedRows.map(async (row) => {
        const category = row.original;
        const response = await fetch(`/api/categories/${category.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parentId: pendingParentChange.parentId }),
        });

        if (!response.ok) {
          throw new Error(`Failed to update ${category.name}`);
        }

        return response.json();
      });

      await Promise.all(updatePromises);

      const response = await fetch('/api/categories');
      if (response.ok) {
        const updatedCategories = await response.json();
        setCategories(updatedCategories);
      }

      setRowSelection({});
      setBulkParentDialogOpen(false);
      setPendingParentChange(null);
      toast.success(`Updated parent for ${selectedRows.length} categories`);
    } catch (err) {
      console.error('Bulk update error:', err);
      toast.error('Failed to update some categories. Please try again.');
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    toast.success('Category ID copied to clipboard');
  };

  const columns: ColumnDef<Category>[] = [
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
          <div className="relative h-11 w-11 overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 shrink-0">
            <Image
              src={imageUrl}
              alt={row.original.name}
              fill
              sizes="44px"
              className="object-cover"
            />
          </div>
        ) : (
          <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-center shrink-0">
            <Package className="h-4 w-4 text-[#2563EB]" />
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
          <span>Category</span>
          <ArrowUpDown className="h-3 w-3" />
        </button>
      ),
      cell: ({ row }) => {
        const category = row.original;
        return (
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-xs sm:text-[13px] text-slate-900 truncate">
              {category.name}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">{category.slug}</span>
            {category.parent && (
              <span className="text-[10px] font-medium text-[#2563EB] truncate mt-0.5">
                Parent: {category.parent.name}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'description',
      header: 'Description',
      cell: ({ row }) => {
        const description = row.getValue('description') as string | undefined;
        return description ? (
          <span className="text-xs text-slate-500 line-clamp-1 max-w-xs">{description}</span>
        ) : (
          <span className="text-xs text-slate-300">—</span>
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
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 tabular-nums">
          #{row.getValue('order') as number}
        </span>
      ),
    },
    {
      id: 'hierarchy',
      header: 'Hierarchy',
      cell: ({ row }) => {
        const category = row.original;
        return category.children.length > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
            <FolderOpen className="h-3 w-3" />
            {category.children.length} sub
          </span>
        ) : (
          <span className="text-xs text-slate-300">—</span>
        );
      },
    },
    {
      id: 'products',
      header: 'Products',
      cell: ({ row }) => {
        const productCount = row.original._count.products;
        return (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
              productCount > 0
                ? 'bg-[#EFF6FF] border border-blue-200/80 text-[#1D4ED8]'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {productCount} {productCount === 1 ? 'item' : 'items'}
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
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const category = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setEditingCategory(category)}
              aria-label={`Edit ${category.name}`}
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
                  Category Actions
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => handleCopyId(category.id)}
                  className="rounded-xl text-xs cursor-pointer"
                >
                  <Copy className="mr-2 h-3.5 w-3.5 text-slate-400" />
                  Copy category ID
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setEditingCategory(category)}
                  className="rounded-xl text-xs cursor-pointer"
                >
                  <Edit className="mr-2 h-3.5 w-3.5 text-[#2563EB]" />
                  Edit category
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => requestDelete(category)}
                  className="rounded-xl text-xs text-rose-600 focus:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                  Delete category
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const table = useReactTable({
    data: filteredCategories,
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

  // Tree View Node
  const CategoryTreeNode = ({
    category,
    level = 0,
    allCategories,
  }: {
    category: Category;
    level?: number;
    allCategories: Category[];
  }) => {
    const [isExpanded, setIsExpanded] = React.useState(level < 2);
    const children = allCategories
      .filter((cat) => cat.parentId === category.id)
      .sort((a, b) => a.order - b.order);

    return (
      <div>
        <div
          className={`group flex items-center gap-2.5 p-2.5 sm:p-3 hover:bg-[#F8FAFC] transition-colors rounded-2xl border border-transparent hover:border-slate-200/80 min-w-0 ${
            level > 0 ? 'ml-4 sm:ml-8 border-l-2 border-l-blue-100 rounded-l-none pl-3 sm:pl-4' : ''
          }`}
        >
          {children.length > 0 ? (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
              className="h-7 w-7 rounded-full hover:bg-[#EFF6FF] text-slate-500 hover:text-[#2563EB] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${isExpanded ? '' : '-rotate-90'}`}
              />
            </button>
          ) : (
            <div className="w-7 shrink-0" />
          )}

          <div className="flex items-center gap-3 flex-1 min-w-0">
            {category.imageUrl ? (
              <div className="relative h-11 w-11 rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
                <Image
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  sizes="44px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-center shrink-0">
                <Package className="h-4 w-4 text-[#2563EB]" />
              </div>
            )}

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="font-semibold text-xs sm:text-sm text-slate-900 group-hover:text-[#2563EB] transition-colors truncate">
                  {category.name}
                </span>
                <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                  {category._count.products}{' '}
                  {category._count.products === 1 ? 'product' : 'products'}
                </span>
                {children.length > 0 && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                    {children.length} sub
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {category.description || `/${category.slug}`}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                  category.isActive
                    ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                    : 'bg-rose-50 border-rose-200/80 text-rose-700'
                }`}
              >
                {category.isActive ? 'Active' : 'Inactive'}
              </span>

              <button
                type="button"
                onClick={() => setEditingCategory(category)}
                aria-label={`Edit ${category.name}`}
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
                    Category Actions
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => handleCopyId(category.id)}
                    className="rounded-xl text-xs cursor-pointer"
                  >
                    <Copy className="mr-2 h-3.5 w-3.5 text-slate-400" />
                    Copy category ID
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setEditingCategory(category)}
                    className="rounded-xl text-xs cursor-pointer"
                  >
                    <Edit className="mr-2 h-3.5 w-3.5 text-[#2563EB]" />
                    Edit category
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => requestDelete(category)}
                    className="rounded-xl text-xs text-rose-600 focus:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                    Delete category
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        {isExpanded &&
          children.map((child) => (
            <CategoryTreeNode
              key={child.id}
              category={child}
              level={level + 1}
              allCategories={allCategories}
            />
          ))}
      </div>
    );
  };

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
          <FolderOpen className="h-5 w-5" />
        </div>
        <h2 className="font-serif text-xl text-slate-900">Unable to load categories</h2>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">{error}</p>
        <button
          type="button"
          onClick={() => fetchCategories(false)}
          className="mt-4 inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const filterPills: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'active', label: 'Active', count: stats.active },
    { key: 'inactive', label: 'Inactive', count: stats.inactive },
    { key: 'parents', label: 'Top-Level', count: stats.parents },
    { key: 'subcategories', label: 'Subcategories', count: stats.subcategories },
  ];

  const selectedCount = table.getFilteredSelectedRowModel().rows.length;
  const topLevelFiltered = filteredCategories
    .filter((cat) => !cat.parentId || !filteredCategories.some((p) => p.id === cat.parentId))
    .sort((a, b) => a.order - b.order);

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Studio Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Product Taxonomy
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Categories &amp; Hierarchy
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Organize product categories, parent-child taxonomy structures, cover imagery, and display order.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => fetchCategories(true)}
              disabled={refreshing}
              aria-label="Refresh categories"
              title="Refresh categories"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={openNewCategorySheet}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add New Category</span>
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
              Total Categories
            </span>
            <FolderOpen className="h-4 w-4 text-sky-200" />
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
              Active Listed
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.active}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Visible in storefront nav</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'parents' ? 'all' : 'parents')}
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'parents'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Top-Level Parents
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.parents}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Root storefront pillars</p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'subcategories' ? 'all' : 'subcategories')
          }
          className={`text-left rounded-3xl border bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 cursor-pointer ${
            statusFilter === 'subcategories'
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Subcategories
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <GitBranch className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.subcategories}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Nested child categories</p>
        </button>
      </section>

      <ProductCategorySheet
        categories={categories}
        hideTrigger={true}
        onCategoryAdded={(newCategory) => {
          setCategories((prev) => [...prev, newCategory]);
        }}
        categoryToEdit={editingCategory || undefined}
        onCategoryUpdated={(updatedCategory) => {
          setCategories((prev) =>
            prev.map((cat) => (cat.id === updatedCategory.id ? updatedCategory : cat))
          );
          setEditingCategory(null);
        }}
        onClose={() => setEditingCategory(null)}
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
                placeholder="Search categories, slugs, or parents..."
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

            <div
              role="group"
              aria-label="Category view mode"
              className="inline-flex items-center self-start lg:self-auto rounded-full bg-[#F1F5F9] p-1 border border-slate-200/80"
            >
              <button
                type="button"
                onClick={() => setViewMode('tree')}
                className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'tree'
                    ? 'bg-[#2563EB] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FolderTree className="h-3.5 w-3.5" />
                <span>Tree</span>
              </button>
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
                <span>Cards</span>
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

          {/* Bulk Action Bar */}
          {selectedCount > 0 && viewMode === 'table' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-[#EFF6FF] px-4 py-2.5">
              <span className="text-xs font-semibold text-[#1D4ED8] tabular-nums">
                {selectedCount} {selectedCount === 1 ? 'category' : 'categories'} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => requestBulkChangeParent(null, 'Top Level')}
                  disabled={bulkActionLoading}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-blue-200 bg-white hover:bg-blue-50 text-xs font-semibold text-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Make Top Level
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      disabled={bulkActionLoading}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Change Parent
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="rounded-2xl border-slate-200/90 p-1.5">
                    <DropdownMenuLabel className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Move to Parent
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {categories
                      .filter((cat) => !cat.parentId)
                      .filter(
                        (cat) =>
                          !table
                            .getFilteredSelectedRowModel()
                            .rows.some((row) => row.original.id === cat.id)
                      )
                      .map((category) => (
                        <DropdownMenuItem
                          key={category.id}
                          onClick={() => requestBulkChangeParent(category.id, category.name)}
                          className="rounded-xl text-xs cursor-pointer"
                        >
                          {category.name}
                        </DropdownMenuItem>
                      ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button
                  type="button"
                  onClick={() => setRowSelection({})}
                  className="inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        {/* View Content */}
        {viewMode === 'tree' ? (
          topLevelFiltered.length > 0 ? (
            <div className="p-3 sm:p-4 space-y-1">
              {topLevelFiltered.map((category) => (
                <CategoryTreeNode
                  key={category.id}
                  category={category}
                  allCategories={filteredCategories}
                />
              ))}
            </div>
          ) : (
            <div className="py-14 px-6 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-3">
                <FolderOpen className="h-5 w-5" />
              </div>
              <p className="font-serif text-lg text-slate-900">No categories found</p>
              <p className="text-xs text-slate-500 mt-1">
                Try adjusting your search or create a new category for your storefront.
              </p>
              <button
                type="button"
                onClick={openNewCategorySheet}
                className="mt-4 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add New Category
              </button>
            </div>
          )
        ) : viewMode === 'grid' ? (
          filteredCategories.length > 0 ? (
            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCategories.map((category) => (
                <div
                  key={category.id}
                  className="group rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)] hover:border-blue-200 transition-all flex flex-col"
                >
                  <div className="relative h-40 w-full bg-[#F8FAFC] overflow-hidden border-b border-slate-100">
                    {category.imageUrl ? (
                      <Image
                        src={category.imageUrl}
                        alt={category.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#F8FAFC] to-[#EFF6FF]">
                        <div className="h-11 w-11 rounded-2xl bg-white border border-blue-100 flex items-center justify-center text-[#2563EB] shadow-2xs">
                          <Package className="h-5 w-5" />
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          No cover image
                        </span>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md border ${
                          category.isActive
                            ? 'bg-emerald-50/95 border-emerald-200/80 text-emerald-700'
                            : 'bg-rose-50/95 border-rose-200/80 text-rose-700'
                        }`}
                      >
                        {category.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <span className="absolute top-3 right-3 rounded-full bg-[#081226]/75 backdrop-blur-md px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                      #{category.order}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm text-slate-900 truncate">
                            {category.name}
                          </h3>
                          <p className="font-mono text-[10px] text-slate-400 truncate mt-0.5">
                            /{category.slug}
                          </p>
                        </div>
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] shrink-0 tabular-nums">
                          {category._count.products} items
                        </span>
                      </div>

                      {category.parent && (
                        <p className="text-[11px] font-medium text-[#2563EB] mt-1.5">
                          Parent: {category.parent.name}
                        </p>
                      )}
                      {category.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1.5 leading-relaxed">
                          {category.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {category.children.length > 0
                          ? `${category.children.length} subcategories`
                          : 'Leaf category'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingCategory(category)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200/80 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                        >
                          <Edit className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(category)}
                          aria-label={`Delete ${category.name}`}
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
                <FolderOpen className="h-5 w-5" />
              </div>
              <p className="font-serif text-lg text-slate-900">No categories match your filter</p>
              <p className="text-xs text-slate-500 mt-1">
                Adjust your search or create a new category.
              </p>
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
                        className={`border-slate-100 transition-colors ${
                          !row.original.isActive ? 'opacity-65' : 'hover:bg-[#F8FAFC]/80'
                        }`}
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
                          <Package className="h-8 w-8 text-slate-300 mb-2" />
                          <span className="font-serif text-base text-slate-900">
                            No categories found
                          </span>
                          <span className="text-xs text-slate-500 mt-0.5">
                            Create your first category to get started.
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
                  const category = row.original;
                  return (
                    <div key={row.id} className="p-4 space-y-3 hover:bg-[#F8FAFC]/70 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {category.imageUrl ? (
                            <div className="h-11 w-11 shrink-0 relative rounded-2xl overflow-hidden border border-slate-200/80">
                              <Image
                                src={category.imageUrl}
                                alt={category.name}
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="h-11 w-11 shrink-0 bg-[#EFF6FF] rounded-2xl flex items-center justify-center border border-blue-100">
                              <Package className="h-4 w-4 text-[#2563EB]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 truncate">
                              {category.name}
                            </p>
                            <p className="text-[10px] font-mono text-slate-400 truncate">
                              /{category.slug}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border shrink-0 ${
                            category.isActive
                              ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                              : 'bg-rose-50 border-rose-200/80 text-rose-700'
                          }`}
                        >
                          {category.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                            {category._count.products} Products
                          </span>
                          {category.parent && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                              In: {category.parent.name}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingCategory(category)}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#2563EB]"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete(category)}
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
                  <Package className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-serif text-base text-slate-900">No categories found</p>
                </div>
              )}
            </div>

            {/* Pagination Footer for Table Mode */}
            {filteredCategories.length > 0 && (
              <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-[#F8FAFC]/70 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <p className="text-xs text-slate-500 tabular-nums">
                  {selectedCount} of {table.getFilteredRowModel().rows.length} row(s) selected
                </p>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Rows per page"
                    value={table.getState().pagination.pageSize}
                    onChange={(e) => table.setPageSize(Number(e.target.value))}
                    className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none cursor-pointer"
                  >
                    {[10, 20, 30, 50].map((pageSize) => (
                      <option key={pageSize} value={pageSize}>
                        {pageSize} / page
                      </option>
                    ))}
                  </select>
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
              Delete category?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{categoryToDelete?.name}</span>? This
              removes it from your storefront taxonomy.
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
              {deleting ? 'Deleting…' : 'Delete Category'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Parent Change Sapphire Modal */}
      <Dialog open={bulkParentDialogOpen} onOpenChange={setBulkParentDialogOpen}>
        <DialogContent className="sm:max-w-sm rounded-3xl border-slate-200 p-0 overflow-hidden bg-white">
          <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white">
            <DialogHeader className="text-left space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-sky-200">
                Taxonomy Update
              </p>
              <DialogTitle className="font-serif text-xl font-normal text-white">
                Update Parent Category
              </DialogTitle>
              <DialogDescription className="text-xs text-sky-100/85">
                Move {selectedCount} selected {selectedCount === 1 ? 'category' : 'categories'} to{' '}
                <span className="font-semibold text-white">{pendingParentChange?.parentName}</span>.
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-5">
            <DialogFooter className="gap-2 sm:gap-2">
              <button
                type="button"
                onClick={() => setBulkParentDialogOpen(false)}
                disabled={bulkActionLoading}
                className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmBulkChangeParent}
                disabled={bulkActionLoading}
                className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-60"
              >
                {bulkActionLoading ? 'Updating…' : 'Confirm Move'}
              </button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
