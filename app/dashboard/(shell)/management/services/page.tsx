'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Wrench, FolderOpen, CheckCircle2, Calendar, Home } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'

interface ServiceCategory {
  id: string
  name: string
  description?: string
  isActive: boolean
  _count: {
    services: number
  }
}

interface Service {
  id: string
  name: string
  description?: string
  duration: number
  isHomeService: boolean
  isActive: boolean
  category: {
    name: string
  }
  _count: {
    bookings: number
  }
}

export default function ServicesManagement() {
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false)
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<ServiceCategory | null>(null)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    description: '',
    isActive: true,
  })
  const [serviceForm, setServiceForm] = useState({
    name: '',
    description: '',
    duration: 60,
    isHomeService: false,
    categoryId: '',
    isActive: true,
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)

      const [categoriesRes, servicesRes] = await Promise.all([
        fetch('/api/service-categories?dashboard=true'),
        fetch('/api/services?dashboard=true&limit=100'),
      ])

      const categoriesData = await categoriesRes.json()
      const servicesData = await servicesRes.json()

      setCategories(categoriesData)
      setServices(servicesData.services || [])
    } catch {
      toast.error('Failed to load services data')
    } finally {
      setLoading(false)
    }
  }

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const url = editingCategory
        ? `/api/service-categories/${editingCategory.id}`
        : '/api/service-categories'
      const method = editingCategory ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(categoryForm),
      })

      if (!response.ok) throw new Error('Failed to save category')

      toast.success(editingCategory ? 'Category updated' : 'Category created')
      fetchData()
      setCategoryDialogOpen(false)
      resetCategoryForm()
    } catch {
      toast.error('Failed to save category')
    }
  }

  const handleServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const url = editingService
        ? `/api/services/${editingService.id}`
        : '/api/services'
      const method = editingService ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(serviceForm),
      })

      if (!response.ok) throw new Error('Failed to save service')

      toast.success(editingService ? 'Service updated' : 'Service created')
      fetchData()
      setServiceDialogOpen(false)
      resetServiceForm()
    } catch {
      toast.error('Failed to save service')
    }
  }

  const handleCategoryEdit = (category: ServiceCategory) => {
    setEditingCategory(category)
    setCategoryForm({
      name: category.name,
      description: category.description || '',
      isActive: category.isActive,
    })
    setCategoryDialogOpen(true)
  }

  const handleServiceEdit = (service: Service) => {
    setEditingService(service)
    setServiceForm({
      name: service.name,
      description: service.description || '',
      duration: service.duration,
      isHomeService: service.isHomeService,
      categoryId: '',
      isActive: service.isActive,
    })
    setServiceDialogOpen(true)
  }

  const handleCategoryDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return

    try {
      const response = await fetch(`/api/service-categories/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete category')

      toast.success('Category deleted')
      fetchData()
    } catch {
      toast.error('Failed to delete category')
    }
  }

  const handleServiceDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service?')) return

    try {
      const response = await fetch(`/api/services/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete service')

      toast.success('Service deleted')
      fetchData()
    } catch {
      toast.error('Failed to delete service')
    }
  }

  const resetCategoryForm = () => {
    setEditingCategory(null)
    setCategoryForm({
      name: '',
      description: '',
      isActive: true,
    })
  }

  const resetServiceForm = () => {
    setEditingService(null)
    setServiceForm({
      name: '',
      description: '',
      duration: 60,
      isHomeService: false,
      categoryId: '',
      isActive: true,
    })
  }

  const openCategoryCreateDialog = () => {
    resetCategoryForm()
    setCategoryDialogOpen(true)
  }

  const openServiceCreateDialog = () => {
    resetServiceForm()
    setServiceDialogOpen(true)
  }

  if (loading) {
    return (
      <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5">
        <LoadingMarker />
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
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  const totalBookings = services.reduce((acc, s) => acc + (s._count?.bookings || 0), 0)
  const activeCategoriesCount = categories.filter((c) => c.isActive).length

  return (
    <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5 pb-8 font-sans">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Atelier Offerings
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Services Management
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage service categories, bespoke base offerings, durations, and home-visit options.
            </p>
          </div>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Categories
            </span>
            <FolderOpen className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {categories.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1 tabular-nums">
            {activeCategoriesCount} active groups
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Categories
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {activeCategoriesCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Enabled for booking</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Base Services
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Wrench className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {services.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Standardized templates</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Bookings
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Calendar className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {totalBookings.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Across all base services</p>
        </div>
      </section>

      <Tabs defaultValue="categories" className="space-y-4">
        <TabsList className="bg-white p-1.5 rounded-full h-auto border border-slate-200/80 inline-flex flex-wrap gap-1 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.08)]">
          <TabsTrigger
            value="categories"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="tabular-nums">Categories ({categories.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="services"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span className="tabular-nums">Services ({services.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="space-y-4">
          <div className="flex justify-between items-center rounded-3xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <h2 className="font-mono text-xs font-semibold text-slate-800 uppercase tracking-[0.14em]">
              Service Categories
            </h2>
            <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  onClick={openCategoryCreateDialog}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Category</span>
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-md rounded-3xl border-slate-200 p-0 overflow-hidden bg-white [&>button]:text-white/80 [&>button]:hover:text-white">
                <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white">
                  <DialogHeader className="text-left space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                      Service Directory
                    </p>
                    <DialogTitle className="font-serif text-xl font-normal text-white">
                      {editingCategory ? 'Edit Category' : 'Create Category'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-sky-100/85">
                      Group related tailoring and styling services under a clear category.
                    </DialogDescription>
                  </DialogHeader>
                </div>
                <form onSubmit={handleCategorySubmit} className="p-5 sm:p-6 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="category-name" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                      Category Name *
                    </Label>
                    <Input
                      id="category-name"
                      value={categoryForm.name}
                      onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                      placeholder="e.g., Alterations & Tailoring"
                      className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="category-description" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                      Description
                    </Label>
                    <Textarea
                      id="category-description"
                      value={categoryForm.description}
                      onChange={(e) =>
                        setCategoryForm({ ...categoryForm, description: e.target.value })
                      }
                      placeholder="Category scope and details..."
                      className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] min-h-[74px] resize-none"
                      rows={3}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
                    <Label htmlFor="category-active" className="text-xs font-semibold text-slate-800">
                      Active Status
                    </Label>
                    <Switch
                      id="category-active"
                      checked={categoryForm.isActive}
                      onCheckedChange={(checked) =>
                        setCategoryForm({ ...categoryForm, isActive: checked })
                      }
                    />
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setCategoryDialogOpen(false)}
                      className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                    >
                      {editingCategory ? 'Update' : 'Create'}
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <div
                key={category.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between hover:border-blue-200 transition-all space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 tracking-tight truncate">
                        {category.name}
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                            category.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : 'bg-[#F8FAFC] text-slate-500 border-slate-200/80'
                          }`}
                        >
                          {category.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-100 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[#1D4ED8] tabular-nums">
                          {category._count?.services || 0} services
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCategoryEdit(category)}
                        className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                        title="Edit category"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCategoryDelete(category.id)}
                        className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {category.description && (
                    <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed">
                      {category.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {categories.length === 0 && (
            <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200/90 text-slate-500 text-xs">
              No service categories found
            </div>
          )}
        </TabsContent>

        <TabsContent value="services" className="space-y-4">
          <div className="flex justify-between items-center rounded-3xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <h2 className="font-mono text-xs font-semibold text-slate-800 uppercase tracking-[0.14em]">
              Base Services
            </h2>
            <Dialog open={serviceDialogOpen} onOpenChange={setServiceDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  onClick={openServiceCreateDialog}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Service</span>
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-md rounded-3xl border-slate-200 p-0 overflow-hidden bg-white [&>button]:text-white/80 [&>button]:hover:text-white">
                <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white">
                  <DialogHeader className="text-left space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                      Base Service Editor
                    </p>
                    <DialogTitle className="font-serif text-xl font-normal text-white">
                      {editingService ? 'Edit Service' : 'Create Service'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-sky-100/85">
                      Configure a reusable service template that professionals can offer.
                    </DialogDescription>
                  </DialogHeader>
                </div>
                <form onSubmit={handleServiceSubmit} className="p-5 sm:p-6 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="service-name" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                      Service Name *
                    </Label>
                    <Input
                      id="service-name"
                      value={serviceForm.name}
                      onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                      placeholder="e.g., Suit Fitting & Adjustment"
                      className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="service-description" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                      Description
                    </Label>
                    <Textarea
                      id="service-description"
                      value={serviceForm.description}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, description: e.target.value })
                      }
                      placeholder="Describe the service offerings..."
                      className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] min-h-[70px] resize-none"
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="service-duration" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                        Duration (mins)
                      </Label>
                      <Input
                        id="service-duration"
                        type="number"
                        value={serviceForm.duration}
                        onChange={(e) =>
                          setServiceForm({ ...serviceForm, duration: Number(e.target.value) })
                        }
                        className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] tabular-nums"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="service-category" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                        Category
                      </Label>
                      <Select
                        value={serviceForm.categoryId}
                        onValueChange={(value) =>
                          setServiceForm({ ...serviceForm, categoryId: value })
                        }
                      >
                        <SelectTrigger className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories
                            .filter((c) => c.isActive)
                            .map((category) => (
                              <SelectItem key={category.id} value={category.id} className="text-xs">
                                {category.name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                      <Label htmlFor="service-home" className="text-xs font-semibold text-slate-700">
                        Home Service
                      </Label>
                      <Switch
                        id="service-home"
                        checked={serviceForm.isHomeService}
                        onCheckedChange={(checked) =>
                          setServiceForm({ ...serviceForm, isHomeService: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                      <Label htmlFor="service-active" className="text-xs font-semibold text-slate-700">
                        Active
                      </Label>
                      <Switch
                        id="service-active"
                        checked={serviceForm.isActive}
                        onCheckedChange={(checked) =>
                          setServiceForm({ ...serviceForm, isActive: checked })
                        }
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setServiceDialogOpen(false)}
                      className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                    >
                      {editingService ? 'Update' : 'Create'}
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <div
                key={service.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between hover:border-blue-200 transition-all space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-2 min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 tracking-tight truncate">
                        {service.name}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                          {service.category.name}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                            service.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : 'bg-[#F8FAFC] text-slate-500 border-slate-200/80'
                          }`}
                        >
                          {service.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 pt-0.5 text-[11px] text-slate-500 font-mono tabular-nums flex-wrap">
                        <span>{service.duration} min</span>
                        {service.isHomeService && (
                          <span className="inline-flex items-center gap-1 text-[#2563EB] font-sans font-semibold">
                            <Home className="h-3 w-3" />
                            Home visit
                          </span>
                        )}
                        <span>{service._count?.bookings || 0} bookings</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleServiceEdit(service)}
                        className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                        title="Edit service"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleServiceDelete(service.id)}
                        className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete service"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {service.description && (
                    <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed">
                      {service.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {services.length === 0 && (
            <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200/90 text-slate-500 text-xs">
              No base services found
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
