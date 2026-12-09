'use client';

import * as React from 'react';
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
  Clock,
  Download,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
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

// Define the Customer data type
type Customer = {
  profile: string;
  contact: string;
  company: string;
  status: string;
  estimateValue: string;
};

// Sample data
const data: Customer[] = [
  {
    profile: 'Oriana Anderson',
    contact: 'oriana.anderson@example.com',
    company: 'Tech Wire',
    status: 'Accepted',
    estimateValue: 'GH₵ 2,146.00',
  },
  {
    profile: 'Benjamin Ramirez',
    contact: 'benjamin.ramirez@example.com',
    company: 'Green Eco',
    status: 'Pending',
    estimateValue: 'GH₵ 1,224.00',
  },
  {
    profile: 'Sophia Mitchell',
    contact: 'sophia.mitchell@example.com',
    company: 'Blue Wave',
    status: 'Accepted',
    estimateValue: 'GH₵ 1,987.00',
  },
  {
    profile: 'Liam Walker',
    contact: 'liam.walker@example.com',
    company: 'Innova Corp',
    status: 'Cancelled',
    estimateValue: 'GH₵ 987.00',
  },
  {
    profile: 'Ava Bennett',
    contact: 'ava.bennett@example.com',
    company: 'SW High',
    status: 'Pending',
    estimateValue: 'GH₵ 2,245.00',
  },
];

export const columns: ColumnDef<Customer>[] = [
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
    accessorKey: 'profile',
    header: 'Profile',
    cell: ({ row }) => {
      const name = row.getValue('profile') as string;
      const initials = name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      return (
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] border border-blue-100 text-[#1D4ED8] font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
            {initials}
          </span>
          <span className="font-semibold text-slate-900 text-xs">{name}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'contact',
    header: 'Contact',
    cell: ({ row }) => (
      <span className="text-xs text-slate-600">{row.getValue('contact')}</span>
    ),
  },
  {
    accessorKey: 'company',
    header: 'Company',
    cell: ({ row }) => (
      <span className="text-xs font-medium text-slate-700">{row.getValue('company')}</span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const status = row.getValue('status') as string;
      return (
        <span
          className={`inline-flex items-center text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
            status === 'Accepted'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              : status === 'Pending'
              ? 'bg-amber-50 text-amber-700 border-amber-200/80'
              : 'bg-rose-50 text-rose-700 border-rose-200/80'
          }`}
        >
          {status}
        </span>
      );
    },
  },
  {
    accessorKey: 'estimateValue',
    header: () => <div className="text-right w-full">Estimate Value</div>,
    cell: ({ row }) => (
      <div className="text-right text-xs font-bold text-slate-900 tabular-nums">
        {row.getValue('estimateValue')}
      </div>
    ),
  },
];

export function CustomerDataTable() {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [activeStatus, setActiveStatus] = React.useState<string>('All');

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

  const handleFilter = (status: string) => {
    setActiveStatus(status);
    if (status === 'All') {
      setColumnFilters((filters) => filters.filter((filter) => filter.id !== 'status'));
    } else {
      setColumnFilters((filters) => [
        ...filters.filter((filter) => filter.id !== 'status'),
        {
          id: 'status',
          value: status,
        },
      ]);
    }
  };

  const handleReset = () => {
    setActiveStatus('All');
    setColumnFilters([]);
    setSorting([]);
    setRowSelection({});
    toast.success('Customer directory refreshed');
  };

  const handleExportCsv = () => {
    const rows = table.getFilteredRowModel().rows.map((r) => r.original);
    if (!rows.length) {
      toast.error('No customer rows to export');
      return;
    }
    const headers = ['Profile', 'Contact', 'Company', 'Status', 'Estimate Value'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [r.profile, r.contact, r.company, r.status, r.estimateValue]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'customers-directory.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} customer records`);
  };

  const searchValue = (table.getColumn('profile')?.getFilterValue() as string) ?? '';

  const statusCounts = React.useMemo(
    () => ({
      All: data.length,
      Accepted: data.filter((d) => d.status === 'Accepted').length,
      Pending: data.filter((d) => d.status === 'Pending').length,
      Cancelled: data.filter((d) => d.status === 'Cancelled').length,
    }),
    []
  );

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Studio Client Directory Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Client Directory &amp; Accounts
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Customer Directory
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage buyer profiles, purchase estimates, and client account statuses.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Refresh customer directory"
              title="Refresh customer directory"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Export Directory</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Deep Sapphire Hero Card */}
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Total Customers
            </span>
            <Users className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">829</p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">Registered client accounts</p>
        </div>

        {/* Active Buyers */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Buyers
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">16.2k</p>
          <p className="text-[11px] text-slate-500 mt-1">Verified returning shoppers</p>
        </div>

        {/* Pending Reviews */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pending Reviews
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">2.5k</p>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting account approval</p>
        </div>

        {/* Total Estimates */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Estimates
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            GH₵ 32.1k
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Projected client spend</p>
        </div>
      </section>

      {/* Main Directory Table Container */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_30px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
        {/* Filters Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search customer name..."
                value={searchValue}
                onChange={(event) =>
                  table.getColumn('profile')?.setFilterValue(event.target.value)
                }
                className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F8FAFC] border border-slate-200/90 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => table.getColumn('profile')?.setFilterValue('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Columns toggle */}
            <div className="flex items-center justify-end gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#F8FAFC] border border-slate-200/90 hover:border-blue-200 hover:bg-[#EFF6FF] text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    <span>Columns</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-44 p-1.5 rounded-2xl border-slate-200/80 shadow-lg"
                >
                  {table
                    .getAllColumns()
                    .filter((column) => column.getCanHide())
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize text-xs rounded-xl py-1.5 cursor-pointer"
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
            {(['All', 'Accepted', 'Pending', 'Cancelled'] as const).map((status) => {
              const active = activeStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleFilter(status)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)]'
                      : 'bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-slate-900'
                  }`}
                >
                  <span>{status}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {statusCounts[status]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table Section */}
        <div className="overflow-x-auto">
          <Table className="w-full">
            <TableHeader className="bg-[#F8FAFC] border-b border-slate-100">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent border-none">
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-10 px-4 font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider"
                    >
                      <div
                        {...{
                          className: header.column.getCanSort()
                            ? 'cursor-pointer select-none flex items-center hover:text-[#2563EB] transition-colors'
                            : '',
                          onClick: header.column.getToggleSortingHandler(),
                        }}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getCanSort() ? (
                          <ArrowUpDown className="ml-1.5 h-3 w-3 shrink-0" />
                        ) : null}
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="border-b border-slate-100 hover:bg-[#F8FAFC]/80 transition-colors"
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
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <p className="text-xs font-semibold text-slate-800">No customers found</p>
                      <p className="text-[11px] text-slate-500">
                        Try adjusting your search or status filter.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Section */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-500">
          <div className="tabular-nums">
            <span className="font-semibold text-slate-900">
              {table.getFilteredSelectedRowModel().rows.length}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-slate-900">
              {table.getFilteredRowModel().rows.length}
            </span>{' '}
            row(s) selected
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="inline-flex items-center justify-center h-8 px-4 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 hover:text-[#2563EB] text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="inline-flex items-center justify-center h-8 px-4 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 hover:text-[#2563EB] text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
