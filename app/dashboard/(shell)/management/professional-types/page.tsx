'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Users, CheckCircle2, XCircle, Briefcase } from 'lucide-react'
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
import { toast } from 'sonner'

interface ProfessionalType {
  id: string
  name: string
  description?: string
  isActive: boolean
  _count: {
    professionals: number
  }
}

export default function ProfessionalTypesManagement() {
  const [types, setTypes] = useState<ProfessionalType[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingType, setEditingType] = useState<ProfessionalType | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    isActive: true,
  })

  useEffect(() => {
    fetchTypes()
  }, [])

  const fetchTypes = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/professional-types')
      if (!response.ok) throw new Error('Failed to fetch professional types')
      const data = await response.json()
      setTypes(data)
    } catch {
      toast.error('Failed to load professional types')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const url = editingType
        ? `/api/professional-types/${editingType.id}`
        : '/api/professional-types'
      const method = editingType ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!response.ok) throw new Error('Failed to save professional type')

      toast.success(editingType ? 'Professional type updated' : 'Professional type created')
      fetchTypes()
      setDialogOpen(false)
      resetForm()
    } catch {
      toast.error('Failed to save professional type')
    }
  }

  const handleEdit = (type: ProfessionalType) => {
    setEditingType(type)
    setFormData({
      name: type.name,
      description: type.description || '',
      isActive: type.isActive,
    })
    setDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this professional type?')) return

    try {
      const response = await fetch(`/api/professional-types/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete professional type')

      toast.success('Professional type deleted')
      fetchTypes()
    } catch {
      toast.error('Failed to delete professional type')
    }
  }

  const resetForm = () => {
    setEditingType(null)
    setFormData({
      name: '',
      description: '',
      isActive: true,
    })
  }

  const openCreateDialog = () => {
    resetForm()
    setDialogOpen(true)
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

  const totalPros = types.reduce((acc, t) => acc + (t._count?.professionals || 0), 0)
  const activeCount = types.filter((t) => t.isActive).length
  const inactiveCount = types.length - activeCount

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
              Directory Taxonomy
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Professional Types
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage professional categories, tailoring crafts, and studio specializations.
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                onClick={openCreateDialog}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all self-start sm:self-center cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Professional Type</span>
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-md rounded-3xl border-slate-200 p-0 overflow-hidden bg-white [&>button]:text-white/80 [&>button]:hover:text-white">
              <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white">
                <DialogHeader className="text-left space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                    Taxonomy Editor
                  </p>
                  <DialogTitle className="font-serif text-xl font-normal text-white">
                    {editingType ? 'Edit Professional Type' : 'Create Professional Type'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-sky-100/85">
                    Define a specialization role that fashion professionals can select for their studio.
                  </DialogDescription>
                </DialogHeader>
              </div>

              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                    Name *
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Bespoke Tailor"
                    className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="description" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                    Description
                  </Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe specialization details..."
                    className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] min-h-[74px] resize-none"
                    rows={3}
                  />
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
                  <div>
                    <Label htmlFor="isActive" className="text-xs font-semibold text-slate-800">
                      Active Status
                    </Label>
                    <p className="text-[11px] text-slate-500">Visible during professional onboarding</p>
                  </div>
                  <Switch
                    id="isActive"
                    checked={formData.isActive}
                    onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  />
                </div>
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDialogOpen(false)}
                    className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                  >
                    {editingType ? 'Update' : 'Create'}
                  </button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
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
              Specializations
            </span>
            <Briefcase className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {types.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            Configured categories
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {activeCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Available for studios</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Inactive
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {inactiveCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Hidden from signup</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Assigned Pros
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {totalPros.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Linked professionals</p>
        </div>
      </section>

      {/* Grid of types */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {types.map((type) => (
          <div
            key={type.id}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between hover:border-blue-200 transition-all space-y-3"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 tracking-tight truncate">
                    {type.name}
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                        type.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : 'bg-[#F8FAFC] text-slate-500 border-slate-200/80'
                      }`}
                    >
                      {type.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-blue-100 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[#1D4ED8] tabular-nums">
                      <Users className="h-3 w-3" />
                      {type._count?.professionals || 0} pros
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(type)}
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                    title="Edit"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(type.id)}
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {type.description && (
                <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed">
                  {type.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {types.length === 0 && (
        <div className="flex flex-col items-center justify-center py-14 bg-white rounded-3xl border border-dashed border-slate-200/90 text-center p-6">
          <div className="h-12 w-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
            <Users className="h-5 w-5" />
          </div>
          <h3 className="font-serif text-lg text-slate-900 mb-1">No professional types</h3>
          <p className="text-xs text-slate-500 mb-4 max-w-sm">
            Get started by creating your first professional category or specialization.
          </p>
          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex items-center gap-1.5 h-9 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Professional Type</span>
          </button>
        </div>
      )}
    </div>
  )
}
