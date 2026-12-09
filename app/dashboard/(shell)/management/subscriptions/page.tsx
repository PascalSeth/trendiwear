'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState, useEffect } from 'react'
import {
  Plus,
  Edit,
  Trash2,
  HardDrive,
  Package,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  Clock,
} from 'lucide-react'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'

interface SubscriptionTier {
  id: string
  name: string
  description?: string
  weeklyPrice: number
  monthlyPrice: number
  yearlyPrice: number
  features: string[]
  storageLimit: number
  monthlyListings: number
  analyticsAccess: boolean
  prioritySupport: boolean
  featuredBadge: boolean
  isActive: boolean
  order: number
  createdAt: string
  updatedAt: string
}

interface Subscription {
  id: string
  professionalId: string
  tierId: string
  billingCycle: 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED'
  currentAmount: number
  startDate: string
  nextRenewalDate: string
  cancelledAt?: string
  autoRenew: boolean
  tier: {
    name: string
  }
  professional?: {
    id: string
    name?: string
    businessName?: string
  }
}

interface ProfessionalTrial {
  id: string
  professionalId: string
  endDate: string
  completed: boolean
  startDate: string
  daysRemaining: number
  professional?: {
    id: string
    name?: string
    businessName?: string
  }
}

export default function SubscriptionManagement() {
  const [tiers, setTiers] = useState<SubscriptionTier[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [trials, setTrials] = useState<ProfessionalTrial[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTier, setEditingTier] = useState<SubscriptionTier | null>(null)
  const [activeTab, setActiveTab] = useState('tiers')
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    weeklyPrice: '0',
    monthlyPrice: '0',
    yearlyPrice: '0',
    billingCycle: 'MONTHLY',
    features: '',
    storageLimit: '1000',
    monthlyListings: '10',
    analyticsAccess: false,
    prioritySupport: false,
    featuredBadge: false,
    isActive: true,
    order: '0',
  })

  useEffect(() => {
    fetchAllData()
  }, [])

  const fetchAllData = async () => {
    try {
      setLoading(true)
      const [tiersRes, subsRes, trialsRes] = await Promise.all([
        fetch('/api/subscriptions/tiers'),
        fetch('/api/subscriptions/admin/all'),
        fetch('/api/subscriptions/admin/trials'),
      ])

      if (tiersRes.ok) {
        const data = await tiersRes.json()
        setTiers(data.data || data)
      }

      if (subsRes.ok) {
        const data = await subsRes.json()
        setSubscriptions(data.data || data)
      }

      if (trialsRes.ok) {
        const data = await trialsRes.json()
        setTrials(data.data || data)
      }
    } catch (error) {
      toast.error('Failed to load subscription data')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        weeklyPrice: parseFloat(formData.weeklyPrice),
        monthlyPrice: parseFloat(formData.monthlyPrice),
        yearlyPrice: parseFloat(formData.yearlyPrice),
        features: formData.features
          .split(',')
          .map((f) => f.trim())
          .filter(Boolean),
        storageLimit: parseInt(formData.storageLimit),
        monthlyListings: parseInt(formData.monthlyListings),
        analyticsAccess: formData.analyticsAccess,
        prioritySupport: formData.prioritySupport,
        featuredBadge: formData.featuredBadge,
        isActive: formData.isActive,
        order: parseInt(formData.order),
      }

      const url = editingTier
        ? `/api/subscriptions/tiers/${editingTier.id}`
        : '/api/subscriptions/tiers'
      const method = editingTier ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to save tier')
      }

      toast.success(editingTier ? 'Tier updated successfully' : 'Tier created successfully')
      fetchAllData()
      setDialogOpen(false)
      resetForm()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save tier')
    }
  }

  const handleEdit = (tier: SubscriptionTier) => {
    setEditingTier(tier)
    let billingCycle: 'WEEKLY' | 'MONTHLY' | 'YEARLY' = 'MONTHLY'
    if (tier.weeklyPrice > 0) billingCycle = 'WEEKLY'
    else if (tier.monthlyPrice > 0) billingCycle = 'MONTHLY'
    else if (tier.yearlyPrice > 0) billingCycle = 'YEARLY'

    setFormData({
      name: tier.name,
      description: tier.description || '',
      weeklyPrice: tier.weeklyPrice.toString(),
      monthlyPrice: tier.monthlyPrice.toString(),
      yearlyPrice: tier.yearlyPrice.toString(),
      billingCycle,
      features: tier.features.join(', '),
      storageLimit: tier.storageLimit.toString(),
      monthlyListings: tier.monthlyListings.toString(),
      analyticsAccess: tier.analyticsAccess,
      prioritySupport: tier.prioritySupport,
      featuredBadge: tier.featuredBadge,
      isActive: tier.isActive,
      order: tier.order.toString(),
    })
    setDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this subscription tier?')) return

    try {
      const response = await fetch(`/api/subscriptions/tiers/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete tier')

      toast.success('Tier deleted successfully')
      fetchAllData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete tier')
    }
  }

  const resetForm = () => {
    setEditingTier(null)
    setFormData({
      name: '',
      description: '',
      weeklyPrice: '0',
      monthlyPrice: '0',
      yearlyPrice: '0',
      billingCycle: 'MONTHLY',
      features: '',
      storageLimit: '1000',
      monthlyListings: '10',
      analyticsAccess: false,
      prioritySupport: false,
      featuredBadge: false,
      isActive: true,
      order: '0',
    })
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
            <div key={i} className="h-48 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  const activeTiersCount = tiers.filter((t) => t.isActive).length
  const activeSubscriptionsCount = subscriptions.filter((s) => s.status === 'ACTIVE').length
  const activeTrialsCount = trials.filter((t) => !t.completed).length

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
              Billing &amp; Plans
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Subscription Management
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage subscription tiers, active studio plans, and professional trial periods.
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
              Tiers Configured
            </span>
            <Package className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {tiers.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1 tabular-nums">
            {activeTiersCount} active plans
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Tiers
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {activeTiersCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Available for checkout</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Subscriptions
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {activeSubscriptionsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {subscriptions.length} total records
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Trials
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {activeTrialsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {trials.length} total trials
          </p>
        </div>
      </section>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-white p-1.5 rounded-full h-auto border border-slate-200/80 inline-flex flex-wrap gap-1 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.08)]">
          <TabsTrigger
            value="tiers"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Package className="h-3.5 w-3.5" />
            <span className="tabular-nums">Tiers ({tiers.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="active"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="tabular-nums">Subscriptions ({subscriptions.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="trials"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Clock className="h-3.5 w-3.5" />
            <span className="tabular-nums">Trials ({trials.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* Subscription Tiers Tab */}
        <TabsContent value="tiers" className="space-y-4">
          <div className="flex justify-between items-center rounded-3xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
            <h2 className="font-mono text-xs font-semibold text-slate-800 uppercase tracking-[0.14em]">
              Subscription Tiers
            </h2>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Tier</span>
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-xl max-h-[90vh] flex flex-col rounded-3xl border-slate-200 p-0 overflow-hidden bg-white [&>button]:text-white/80 [&>button]:hover:text-white">
                <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white shrink-0">
                  <DialogHeader className="text-left space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                      Plan Architect
                    </p>
                    <DialogTitle className="font-serif text-xl font-normal text-white">
                      {editingTier ? 'Edit Tier' : 'Create New Tier'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-sky-100/85">
                      Configure pricing in GH₵, listing quotas, storage limits, and studio perks.
                    </DialogDescription>
                  </DialogHeader>
                </div>

                <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                        Tier Name *
                      </Label>
                      <Input
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g., Pro, Premium"
                        className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                        Order
                      </Label>
                      <Input
                        type="number"
                        value={formData.order}
                        onChange={(e) => setFormData({ ...formData, order: e.target.value })}
                        className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                      Description
                    </Label>
                    <Textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe this tier..."
                      className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] min-h-[60px] resize-none"
                      rows={2}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {(['monthlyPrice', 'yearlyPrice'] as const).map((field) => (
                      <label
                        key={field}
                        className="space-y-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 block"
                      >
                        <span>
                          {field === 'monthlyPrice' ? 'Monthly price (GH₵)' : 'Annual price (GH₵)'}
                        </span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData[field]}
                          required
                          onChange={(event) =>
                            setFormData((previous) => ({
                              ...previous,
                              [field]: event.target.value,
                            }))
                          }
                          className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] font-sans tabular-nums"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                        Storage Limit (MB)
                      </Label>
                      <Input
                        type="number"
                        value={formData.storageLimit}
                        onChange={(e) => setFormData({ ...formData, storageLimit: e.target.value })}
                        className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                        Active Listing Limit
                      </Label>
                      <Input
                        type="number"
                        value={formData.monthlyListings}
                        onChange={(e) =>
                          setFormData({ ...formData, monthlyListings: e.target.value })
                        }
                        className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                      Features (comma-separated)
                    </Label>
                    <Textarea
                      value={formData.features}
                      onChange={(e) => setFormData({ ...formData, features: e.target.value })}
                      placeholder="e.g., Advanced Analytics, Priority Support, Custom Domain"
                      className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] min-h-[60px] resize-none"
                      rows={2}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                      <Label className="text-xs font-semibold text-slate-700">Analytics Access</Label>
                      <Switch
                        checked={formData.analyticsAccess}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, analyticsAccess: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                      <Label className="text-xs font-semibold text-slate-700">Priority Support</Label>
                      <Switch
                        checked={formData.prioritySupport}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, prioritySupport: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                      <Label className="text-xs font-semibold text-slate-700">Featured Badge</Label>
                      <Switch
                        checked={formData.featuredBadge}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, featuredBadge: checked })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                      <Label className="text-xs font-semibold text-slate-700">Active Status</Label>
                      <Switch
                        checked={formData.isActive}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, isActive: checked })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-slate-100">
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
                      {editingTier ? 'Update Tier' : 'Create Tier'}
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {tiers.map((tier) => (
              <div
                key={tier.id}
                className={`rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col justify-between hover:border-blue-200 transition-all space-y-4 ${
                  !tier.isActive ? 'opacity-65' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="font-serif text-lg text-slate-900 tracking-tight truncate">
                        {tier.name}
                      </h3>
                      {tier.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {tier.description}
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border shrink-0 ${
                        tier.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : 'bg-[#F8FAFC] text-slate-500 border-slate-200/80'
                      }`}
                    >
                      {tier.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#EFF6FF]/60 border border-blue-100 flex items-baseline justify-between gap-2">
                    <span className="text-[10px] font-mono text-[#2563EB] uppercase font-semibold tracking-wider">
                      Monthly / Annual
                    </span>
                    <span className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                      GH₵{tier.monthlyPrice.toLocaleString()} / GH₵{tier.yearlyPrice.toLocaleString()}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 font-mono tabular-nums">
                    <div className="flex items-center gap-2">
                      <Package className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      <span>{tier.monthlyListings} active listings</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      <span>{tier.storageLimit} MB storage</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tier.analyticsAccess && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        <TrendingUp className="w-2.5 h-2.5 text-[#2563EB]" />
                        Analytics
                      </span>
                    )}
                    {tier.prioritySupport && (
                      <span className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        Priority Support
                      </span>
                    )}
                    {tier.featuredBadge && (
                      <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                        Featured Badge
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleEdit(tier)}
                    className="h-9 flex-1 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 hover:text-[#2563EB] text-xs font-semibold text-slate-700 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit Tier</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tier.id)}
                    className="h-9 w-9 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete tier"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Active Subscriptions Tab */}
        <TabsContent value="active" className="space-y-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-mono text-xs font-semibold text-slate-800 uppercase tracking-[0.14em]">
                All Subscriptions
              </h2>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {subscriptions.length} records
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#F8FAFC] border-b border-slate-200/80">
                  <tr>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Professional
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Tier
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Billing
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Renewal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                        No subscriptions found
                      </td>
                    </tr>
                  ) : (
                    subscriptions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                        <td className="px-4 py-3 text-xs font-semibold text-slate-900">
                          {sub.professional?.businessName || sub.professional?.name || 'N/A'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 font-medium">
                          {sub.tier?.name}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 capitalize">
                          {sub.billingCycle.toLowerCase()}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono font-semibold text-slate-900 tabular-nums">
                          GH₵{sub.currentAmount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                              sub.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                : sub.status === 'CANCELLED'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200/80'
                                  : 'bg-[#F8FAFC] text-slate-600 border-slate-200/80'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 font-mono tabular-nums">
                          {new Date(sub.nextRenewalDate).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Trials Tab */}
        <TabsContent value="trials" className="space-y-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-mono text-xs font-semibold text-slate-800 uppercase tracking-[0.14em]">
                All Professional Trials
              </h2>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {trials.length} trial records
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#F8FAFC] border-b border-slate-200/80">
                  <tr>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Professional
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Started
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Trial Ends
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Remaining
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trials.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-400">
                        No trials found
                      </td>
                    </tr>
                  ) : (
                    trials.map((trial) => {
                      const daysRemaining = Math.ceil(
                        (new Date(trial.endDate).getTime() - new Date().getTime()) /
                          (1000 * 60 * 60 * 24)
                      )
                      return (
                        <tr key={trial.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                          <td className="px-4 py-3 text-xs font-semibold text-slate-900">
                            {trial.professional?.businessName || trial.professional?.name || 'N/A'}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 font-mono tabular-nums">
                            {new Date(trial.startDate).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 font-mono tabular-nums">
                            {new Date(trial.endDate).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-xs font-mono font-semibold text-slate-800 tabular-nums">
                            {daysRemaining} days
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                trial.completed
                                  ? 'bg-[#F8FAFC] text-slate-600 border-slate-200/80'
                                  : daysRemaining > 3
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                    : 'bg-rose-50 text-rose-700 border-rose-200/80'
                              }`}
                            >
                              {trial.completed
                                ? 'Completed'
                                : daysRemaining > 0
                                  ? 'Active'
                                  : 'Expired'}
                            </span>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
