'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay'
import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import {
  Camera,
  ImageIcon,
  Link2,
  Clock,
  Globe,
  Bell,
  BellOff,
  CheckCircle2,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  User,
  Store,
  Wallet,
  ArrowUpRight,
  MapPin,
} from 'lucide-react'
import {
  FaInstagram,
  FaFacebook,
  FaXTwitter,
  FaTiktok,
  FaYoutube,
  FaPinterest,
  FaLinkedin,
} from 'react-icons/fa6'
import { PaymentSetupForm } from '@/components/ui/payment-setup-form'
import { useSession } from 'next-auth/react'

const BIO_WORD_LIMIT = 60
const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length

interface DayHours {
  enabled: boolean
  open: string
  close: string
}

interface BusinessHours {
  monday: DayHours
  tuesday: DayHours
  wednesday: DayHours
  thursday: DayHours
  friday: DayHours
  saturday: DayHours
  sunday: DayHours
}

interface UserProfile {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  image?: string
  role: string
  professionalProfile?: ProfessionalProfile
}

interface ProfessionalProfile {
  id: string
  businessName: string
  coverImage?: string
  galleryImages?: string[]
  specializationId: string
  experience: number
  bio?: string
  portfolioUrl?: string
  location?: string
  latitude?: number
  longitude?: number
  availability?: string
  workingHours?: string
  freeDeliveryThreshold?: number
  spotlightVideoUrl?: string
  slug?: string
  socialMedia?: SocialMedia[]
  paymentSetupComplete?: boolean
  portfolioCollections?: PortfolioCollection[]
}

interface PortfolioCollection {
  id: string
  name: string
  description?: string
  images: string[]
  coverImage?: string
  order: number
}

interface SocialMedia {
  id?: string
  platform: string
  url: string
}

interface ProfessionalType {
  id: string
  name: string
}

interface SettingsClientProps {
  initialProfile: UserProfile
  specializations: ProfessionalType[]
}

type SettingsTab = 'profile' | 'studio' | 'payouts' | 'notifications'

const DEFAULT_HOURS: BusinessHours = {
  monday: { enabled: false, open: '09:00', close: '17:00' },
  tuesday: { enabled: false, open: '09:00', close: '17:00' },
  wednesday: { enabled: false, open: '09:00', close: '17:00' },
  thursday: { enabled: false, open: '09:00', close: '17:00' },
  friday: { enabled: false, open: '09:00', close: '17:00' },
  saturday: { enabled: false, open: '09:00', close: '17:00' },
  sunday: { enabled: false, open: '09:00', close: '17:00' },
}

const DAY_LABELS: Record<keyof BusinessHours, { short: string; full: string }> = {
  monday: { short: 'Mon', full: 'Monday' },
  tuesday: { short: 'Tue', full: 'Tuesday' },
  wednesday: { short: 'Wed', full: 'Wednesday' },
  thursday: { short: 'Thu', full: 'Thursday' },
  friday: { short: 'Fri', full: 'Friday' },
  saturday: { short: 'Sat', full: 'Saturday' },
  sunday: { short: 'Sun', full: 'Sunday' },
}

const SOCIAL_PLATFORMS = [
  { id: 'INSTAGRAM', prefix: 'instagram.com/', placeholder: 'handle', Icon: FaInstagram },
  { id: 'FACEBOOK', prefix: 'facebook.com/', placeholder: 'page', Icon: FaFacebook },
  { id: 'X', prefix: 'x.com/', placeholder: 'handle', Icon: FaXTwitter },
  { id: 'TIKTOK', prefix: 'tiktok.com/@', placeholder: 'handle', Icon: FaTiktok },
  { id: 'YOUTUBE', prefix: 'youtube.com/@', placeholder: 'handle', Icon: FaYoutube },
  { id: 'PINTEREST', prefix: 'pinterest.com/', placeholder: 'handle', Icon: FaPinterest },
  { id: 'LINKEDIN', prefix: 'linkedin.com/in/', placeholder: 'username', Icon: FaLinkedin },
  { id: 'WEBSITE', prefix: 'https://', placeholder: 'yourdomain.com', Icon: Globe },
]

function parseAvailability(availability: string | null | undefined): BusinessHours {
  if (!availability) return DEFAULT_HOURS
  try {
    const parsed = JSON.parse(availability)
    return { ...DEFAULT_HOURS, ...parsed }
  } catch {
    return DEFAULT_HOURS
  }
}

function summarizeHours(hours: BusinessHours): string {
  const active = (Object.keys(hours) as Array<keyof BusinessHours>).filter((d) => hours[d].enabled)
  if (active.length === 0) return ''
  return active.map((d) => `${DAY_LABELS[d].short} ${hours[d].open}-${hours[d].close}`).join(', ')
}

export default function SettingsClient({ initialProfile, specializations }: SettingsClientProps) {
  const router = useRouter()
  const { update } = useSession()
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile')
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState<'profile' | 'cover' | 'gallery' | null>(null)
  const [permissionState, setPermissionState] = useState<string>('default')

  const pp = initialProfile.professionalProfile
  const isProfessionalRole = ['PROFESSIONAL', 'ADMIN', 'SUPER_ADMIN'].includes(initialProfile.role)
  const isProfessional = isProfessionalRole && !!pp

  const [personalForm, setPersonalForm] = useState({
    firstName: initialProfile.firstName || '',
    lastName: initialProfile.lastName || '',
    phone: initialProfile.phone || '',
    image: initialProfile.image || '',
  })

  const [businessForm, setBusinessForm] = useState({
    businessName: pp?.businessName || '',
    coverImage: pp?.coverImage || '',
    galleryImages: pp?.galleryImages || [],
    specializationId: pp?.specializationId || '',
    experience: pp?.experience || 0,
    bio: pp?.bio || '',
    portfolioUrl: pp?.portfolioUrl || '',
    location: pp?.location || '',
    slug: pp?.slug || '',
  })

  const [socialMedia, setSocialMedia] = useState<SocialMedia[]>(
    (pp?.socialMedia || []).map((s) => ({ platform: s.platform, url: s.url }))
  )
  const [businessHours, setBusinessHours] = useState<BusinessHours>(
    parseAvailability(pp?.availability)
  )
  const [portfolioCollections, setPortfolioCollections] = useState<PortfolioCollection[]>(
    pp?.portfolioCollections || []
  )
  const [isAddingCollection, setIsAddingCollection] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')
  const [expandedCollection, setExpandedCollection] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermissionState(Notification.permission)
    }
  }, [])

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Notifications are not supported in this browser.')
      return
    }
    const permission = await window.Notification.requestPermission()
    setPermissionState(permission)
    if (permission === 'granted') {
      new window.Notification('TrendiZip Alerts Enabled', {
        body: 'You will now receive desktop notifications for new activity.',
        icon: '/navlogo.png',
      })
      toast.success('Desktop alerts enabled')
    } else if (permission === 'denied') {
      toast.error('Permission blocked. Please enable notifications in your browser settings.')
    }
  }

  const savePersonalInfo = async () => {
    setSaving(true)
    try {
      const res = await fetch(`/api/users/${initialProfile.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(personalForm),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to save profile')
      }
      await update({
        name: `${personalForm.firstName} ${personalForm.lastName}`.trim(),
        firstName: personalForm.firstName,
        lastName: personalForm.lastName,
        image: personalForm.image || null,
      })
      toast.success('Profile saved')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  const saveBusinessInfo = async () => {
    if (!pp) return
    if (countWords(businessForm.bio) > BIO_WORD_LIMIT) {
      toast.error(`Bio exceeds the ${BIO_WORD_LIMIT}-word limit.`)
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`/api/professional-profiles/${pp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...businessForm,
          availability: JSON.stringify(businessHours),
          workingHours: summarizeHours(businessHours) || null,
          socialMedia: socialMedia
            .filter((s) => s.platform && s.url.trim())
            .map((s) => ({ platform: s.platform, url: s.url.trim() })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save studio settings')
      }
      toast.success('Studio settings saved')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save studio settings')
    } finally {
      setSaving(false)
    }
  }

  const updateBusinessHours = (day: keyof BusinessHours, updates: Partial<DayHours>) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], ...updates },
    }))
  }

  const toggleSocial = (platform: string) => {
    const exists = socialMedia.some((s) => s.platform === platform)
    if (exists) {
      setSocialMedia((prev) => prev.filter((s) => s.platform !== platform))
    } else {
      setSocialMedia((prev) => [...prev, { platform, url: '' }])
    }
  }

  const updateSocialMedia = (platform: string, url: string) => {
    setSocialMedia((prev) => prev.map((s) => (s.platform === platform ? { ...s, url } : s)))
  }

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'profile' | 'cover'
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingImage(type)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      if (!res.ok) throw new Error('Upload failed')
      const data = await res.json()
      const url = data.url
      if (type === 'profile') setPersonalForm((p) => ({ ...p, image: url }))
      else setBusinessForm((p) => ({ ...p, coverImage: url }))
      toast.success('Image uploaded — remember to save changes')
    } catch {
      toast.error('Upload failed')
    } finally {
      setUploadingImage(null)
      e.target.value = ''
    }
  }

  const createCollection = async () => {
    if (!newCollectionName.trim()) return
    try {
      const res = await fetch('/api/professional-profiles/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCollectionName.trim() }),
      })
      if (res.ok) {
        const created = await res.json()
        setPortfolioCollections((prev) => [...prev, created])
        setNewCollectionName('')
        setIsAddingCollection(false)
        setExpandedCollection(created.id)
        toast.success('Collection created')
      }
    } catch {
      toast.error('Failed to create collection')
    }
  }

  const deleteCollection = async (id: string) => {
    try {
      const res = await fetch(`/api/professional-profiles/collections?id=${id}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setPortfolioCollections((prev) => prev.filter((c) => c.id !== id))
        toast.success('Collection removed')
      }
    } catch {
      toast.error('Failed to delete collection')
    }
  }

  const updateCollection = async (id: string, updates: Partial<PortfolioCollection>) => {
    try {
      const collection = portfolioCollections.find((c) => c.id === id)
      if (!collection) return
      const res = await fetch('/api/professional-profiles/collections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...collection, ...updates }),
      })
      if (res.ok) {
        const updated = await res.json()
        setPortfolioCollections((prev) => prev.map((c) => (c.id === id ? updated : c)))
      }
    } catch {
      toast.error('Failed to update collection')
    }
  }

  const handleCollectionUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    collectionId: string
  ) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setUploadingImage('gallery')
    try {
      const uploadedUrls: string[] = []
      await Promise.all(
        files.map(async (file) => {
          const fd = new FormData()
          fd.append('file', file)
          const res = await fetch('/api/upload', { method: 'POST', body: fd })
          if (res.ok) {
            const data = await res.json()
            uploadedUrls.push(data.url)
          }
        })
      )
      const collection = portfolioCollections.find((c) => c.id === collectionId)
      if (collection && uploadedUrls.length > 0) {
        await updateCollection(collectionId, {
          images: [...collection.images, ...uploadedUrls],
        })
        toast.success(`Added ${uploadedUrls.length} image${uploadedUrls.length > 1 ? 's' : ''}`)
      }
    } finally {
      setUploadingImage(null)
      e.target.value = ''
    }
  }

  const navItems: { id: SettingsTab; label: string; icon: React.ComponentType<{ size?: number | string }> }[] =
    [
      { id: 'profile', label: 'Profile', icon: User },
      ...(isProfessional
        ? [
            { id: 'studio' as const, label: 'Studio & Portfolio', icon: Store },
            { id: 'payouts' as const, label: 'Payouts', icon: Wallet },
          ]
        : []),
      { id: 'notifications', label: 'Notifications', icon: Bell },
    ]

  const bioWords = countWords(businessForm.bio)
  const bioTooLong = bioWords > BIO_WORD_LIMIT

  return (
    <div className="min-h-screen bg-[#FCFAF8] text-stone-900 pt-[76px] sm:pt-[86px] pb-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Compact Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-stone-200/80">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#6B1D2F] font-semibold">
              Account Settings
            </p>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-normal tracking-tight text-stone-950">
              Manage your {isProfessional ? 'account & studio' : 'profile'}
            </h1>
          </div>

          {isProfessional && businessForm.slug && (
            <Link
              href={`/tz/${businessForm.slug}`}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-[#6B1D2F]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#6B1D2F] hover:bg-[#6B1D2F] hover:text-white transition-colors"
            >
              <span>View public studio</span>
              <ArrowUpRight size={13} />
            </Link>
          )}
        </header>

        {/* Mobile Horizontal Tabs */}
        <nav
          aria-label="Settings sections"
          className="flex lg:hidden gap-1.5 overflow-x-auto pb-4 mb-4 border-b border-stone-200/70"
        >
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={cn(
                  'inline-flex items-center gap-1.5 shrink-0 rounded-full px-3.5 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'bg-[#6B1D2F] text-white'
                    : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
                )}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        {/* Main Sidebar + Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
          {/* Desktop Sticky Sidebar */}
          <aside className="hidden lg:block sticky top-24 space-y-1">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    'w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors',
                    active
                      ? 'bg-[#6B1D2F] text-white shadow-sm'
                      : 'text-stone-600 hover:bg-white hover:text-stone-950'
                  )}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              )
            })}
          </aside>

          {/* Content Panel */}
          <div className="min-w-0 space-y-6">
            {/* ── PROFILE TAB ── */}
            {activeTab === 'profile' && (
              <div className="space-y-5">
                <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
                  <div>
                    <h2 className="text-base font-semibold text-stone-900">Personal profile</h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Your photo and contact details are shared across your TrendiZip account
                      {isProfessional ? ' and public studio' : ''}.
                    </p>
                  </div>

                  {/* Unified Single Profile Photo Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-stone-100">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                      <Image
                        src={personalForm.image || '/placeholder-avatar.jpg'}
                        alt="Profile photo"
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                      {uploadingImage === 'profile' && (
                        <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                          <LoadingMarker />
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white hover:border-[#6B1D2F] hover:text-[#6B1D2F] px-3 py-1.5 text-xs font-semibold text-stone-700 cursor-pointer transition-colors">
                          <Camera size={13} />
                          <span>{personalForm.image ? 'Change photo' : 'Upload photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleImageUpload(e, 'profile')}
                          />
                        </label>
                        {personalForm.image && (
                          <button
                            type="button"
                            onClick={() => setPersonalForm((p) => ({ ...p, image: '' }))}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-400">
                        JPG, PNG, or WebP. Square or portrait photos look best.
                      </p>
                    </div>
                  </div>

                  {/* Form Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="settings-first" className="text-xs font-medium text-stone-700">
                        First name
                      </Label>
                      <Input
                        id="settings-first"
                        value={personalForm.firstName}
                        onChange={(e) =>
                          setPersonalForm({ ...personalForm, firstName: e.target.value })
                        }
                        className="h-10 rounded-xl border-stone-200 bg-white text-sm focus-visible:ring-[#6B1D2F]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="settings-last" className="text-xs font-medium text-stone-700">
                        Last name
                      </Label>
                      <Input
                        id="settings-last"
                        value={personalForm.lastName}
                        onChange={(e) =>
                          setPersonalForm({ ...personalForm, lastName: e.target.value })
                        }
                        className="h-10 rounded-xl border-stone-200 bg-white text-sm focus-visible:ring-[#6B1D2F]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="settings-email" className="text-xs font-medium text-stone-700">
                        Email address
                      </Label>
                      <div className="relative">
                        <Input
                          id="settings-email"
                          value={initialProfile.email}
                          disabled
                          className="h-10 rounded-xl border-stone-200 bg-stone-50 pr-9 text-sm text-stone-500"
                        />
                        <CheckCircle2
                          size={15}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="settings-phone" className="text-xs font-medium text-stone-700">
                        Phone number
                      </Label>
                      <Input
                        id="settings-phone"
                        value={personalForm.phone}
                        onChange={(e) =>
                          setPersonalForm({ ...personalForm, phone: e.target.value })
                        }
                        placeholder="+233 24 000 0000"
                        className="h-10 rounded-xl border-stone-200 bg-white text-sm focus-visible:ring-[#6B1D2F]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2 border-t border-stone-100">
                    <Button
                      onClick={savePersonalInfo}
                      disabled={saving}
                      className="h-10 rounded-full bg-[#6B1D2F] hover:bg-[#521422] px-6 text-xs font-semibold text-white"
                    >
                      {saving ? 'Saving...' : 'Save profile'}
                    </Button>
                  </div>
                </section>

                {/* Open Studio CTA for Customers */}
                {!isProfessional && (
                  <section className="rounded-2xl border border-[#6B1D2F]/15 bg-gradient-to-r from-[#6B1D2F] to-[#4A1220] p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-rose-200">
                        Sell on TrendiZip
                      </p>
                      <h3 className="font-serif text-xl font-normal">
                        Open your fashion studio on this account
                      </h3>
                      <p className="text-xs text-rose-100/80 max-w-md">
                        Keep one login to shop and sell — launch your storefront, showcase
                        collections, and receive Mobile Money payouts.
                      </p>
                    </div>
                    <Button
                      onClick={() => router.push('/register-as-professional')}
                      className="h-10 shrink-0 rounded-full bg-white text-[#6B1D2F] hover:bg-rose-50 px-5 text-xs font-semibold"
                    >
                      Open Studio
                    </Button>
                  </section>
                )}
              </div>
            )}

            {/* ── STUDIO & PORTFOLIO TAB ── */}
            {activeTab === 'studio' && isProfessional && (
              <div className="space-y-5">
                {/* Cover + Core Details Card */}
                <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-stone-900">Studio profile</h2>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Customize how clients see your studio on Discover and your storefront.
                      </p>
                    </div>
                  </div>

                  {/* Cover Banner */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium text-stone-700">Cover banner</Label>
                      <span className="text-[11px] text-stone-400">16:9 recommended</span>
                    </div>
                    <div className="relative h-40 sm:h-48 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 group">
                      <Image
                        src={businessForm.coverImage || '/default-cover.png'}
                        alt="Studio cover"
                        fill
                        sizes="(max-width: 768px) 100vw, 760px"
                        className="object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                      <label className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-900 shadow-sm cursor-pointer transition-colors">
                        {uploadingImage === 'cover' ? (
                          <LoadingMarker />
                        ) : (
                          <>
                            <ImageIcon size={13} className="text-[#6B1D2F]" />
                            <span>Change cover</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleImageUpload(e, 'cover')}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Core Studio Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="studio-name" className="text-xs font-medium text-stone-700">
                        Studio / Business name
                      </Label>
                      <Input
                        id="studio-name"
                        value={businessForm.businessName}
                        onChange={(e) =>
                          setBusinessForm({ ...businessForm, businessName: e.target.value })
                        }
                        className="h-10 rounded-xl border-stone-200 text-sm focus-visible:ring-[#6B1D2F]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="studio-spec" className="text-xs font-medium text-stone-700">
                        Craft / Specialty
                      </Label>
                      <div className="relative">
                        <select
                          id="studio-spec"
                          value={businessForm.specializationId}
                          onChange={(e) =>
                            setBusinessForm({ ...businessForm, specializationId: e.target.value })
                          }
                          className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 pr-8 text-sm text-stone-800 outline-none focus:border-[#6B1D2F] appearance-none"
                        >
                          <option value="" disabled>
                            Select your craft
                          </option>
                          {specializations.map((spec) => (
                            <option key={spec.id} value={spec.id}>
                              {spec.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={14}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="studio-slug" className="text-xs font-medium text-stone-700">
                        Public studio URL
                      </Label>
                      <div className="flex">
                        <span className="h-10 inline-flex items-center px-3 bg-stone-50 border border-r-0 border-stone-200 rounded-l-xl text-xs font-mono text-stone-500">
                          /tz/
                        </span>
                        <Input
                          id="studio-slug"
                          value={businessForm.slug}
                          onChange={(e) =>
                            setBusinessForm({
                              ...businessForm,
                              slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                            })
                          }
                          className="h-10 rounded-l-none rounded-r-xl border-stone-200 font-mono text-xs focus-visible:ring-[#6B1D2F]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="studio-exp" className="text-xs font-medium text-stone-700">
                          Experience (yrs)
                        </Label>
                        <Input
                          id="studio-exp"
                          type="number"
                          min={0}
                          value={businessForm.experience}
                          onChange={(e) =>
                            setBusinessForm({
                              ...businessForm,
                              experience: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="h-10 rounded-xl border-stone-200 text-sm focus-visible:ring-[#6B1D2F]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="studio-loc" className="text-xs font-medium text-stone-700">
                          City / Location
                        </Label>
                        <div className="relative">
                          <MapPin
                            size={13}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                          />
                          <Input
                            id="studio-loc"
                            value={businessForm.location}
                            onChange={(e) =>
                              setBusinessForm({ ...businessForm, location: e.target.value })
                            }
                            placeholder="Accra"
                            className="h-10 pl-8 rounded-xl border-stone-200 text-sm focus-visible:ring-[#6B1D2F]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bio */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="studio-bio" className="text-xs font-medium text-stone-700">
                        Studio bio
                      </Label>
                      <span
                        className={cn(
                          'text-[11px] font-mono',
                          bioTooLong ? 'text-red-600 font-semibold' : 'text-stone-400'
                        )}
                      >
                        {bioWords} / {BIO_WORD_LIMIT} words
                      </span>
                    </div>
                    <Textarea
                      id="studio-bio"
                      value={businessForm.bio}
                      onChange={(e) => setBusinessForm({ ...businessForm, bio: e.target.value })}
                      rows={4}
                      placeholder="Tell clients about your craft, signature pieces, and tailoring style..."
                      className={cn(
                        'rounded-xl border-stone-200 text-sm leading-relaxed focus-visible:ring-[#6B1D2F]',
                        bioTooLong && 'border-red-300 bg-red-50/30'
                      )}
                    />
                  </div>
                </section>

                {/* Business Hours Card */}
                <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-[#6B1D2F]/10 text-[#6B1D2F] flex items-center justify-center">
                      <Clock size={15} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">Working hours</h3>
                      <p className="text-xs text-stone-500">Select the days your studio is open.</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(businessHours) as Array<keyof BusinessHours>).map((day) => {
                      const active = businessHours[day].enabled
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => updateBusinessHours(day, { enabled: !active })}
                          className={cn(
                            'rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors',
                            active
                              ? 'bg-[#6B1D2F] border-[#6B1D2F] text-white'
                              : 'bg-stone-50 border-stone-200 text-stone-600 hover:border-stone-400'
                          )}
                        >
                          {DAY_LABELS[day].short}
                        </button>
                      )
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(Object.keys(businessHours) as Array<keyof BusinessHours>)
                      .filter((d) => businessHours[d].enabled)
                      .map((day) => (
                        <div
                          key={day}
                          className="flex items-center justify-between rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5"
                        >
                          <span className="text-xs font-semibold text-stone-800">
                            {DAY_LABELS[day].full}
                          </span>
                          <div className="flex items-center gap-2 text-xs font-mono">
                            <select
                              value={businessHours[day].open}
                              onChange={(e) => updateBusinessHours(day, { open: e.target.value })}
                              className="bg-white border border-stone-200 rounded-md px-2 py-1 text-xs outline-none focus:border-[#6B1D2F]"
                            >
                              {Array.from({ length: 24 }).map((_, i) => {
                                const h = `${String(i).padStart(2, '0')}:00`
                                return (
                                  <option key={h} value={h}>
                                    {h}
                                  </option>
                                )
                              })}
                            </select>
                            <span className="text-stone-400">–</span>
                            <select
                              value={businessHours[day].close}
                              onChange={(e) => updateBusinessHours(day, { close: e.target.value })}
                              className="bg-white border border-stone-200 rounded-md px-2 py-1 text-xs outline-none focus:border-[#6B1D2F]"
                            >
                              {Array.from({ length: 24 }).map((_, i) => {
                                const h = `${String(i).padStart(2, '0')}:00`
                                return (
                                  <option key={h} value={h}>
                                    {h}
                                  </option>
                                )
                              })}
                            </select>
                          </div>
                        </div>
                      ))}
                  </div>
                </section>

                {/* Portfolio Collections Card */}
                <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-lg bg-[#6B1D2F]/10 text-[#6B1D2F] flex items-center justify-center">
                        <ImageIcon size={15} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-stone-900">
                          Portfolio collections
                        </h3>
                        <p className="text-xs text-stone-500">
                          Group your best looks for your public studio page.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full text-xs h-8 px-3 border-stone-200 hover:border-[#6B1D2F] hover:text-[#6B1D2F]"
                      onClick={() => setIsAddingCollection(true)}
                    >
                      <Plus size={13} className="mr-1" /> New
                    </Button>
                  </div>

                  {isAddingCollection && (
                    <div className="flex flex-col sm:flex-row gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 p-3">
                      <Input
                        placeholder="Collection name (e.g. Bridal 2026)"
                        value={newCollectionName}
                        onChange={(e) => setNewCollectionName(e.target.value)}
                        className="h-9 bg-white text-xs"
                      />
                      <div className="flex gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-9 px-3 text-xs"
                          onClick={() => setIsAddingCollection(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          className="h-9 px-4 text-xs bg-[#6B1D2F] hover:bg-[#521422] text-white"
                          onClick={createCollection}
                        >
                          Create
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {portfolioCollections.map((collection) => (
                      <div
                        key={collection.id}
                        className="rounded-xl border border-stone-200/80 overflow-hidden"
                      >
                        <div
                          className="flex items-center justify-between p-3 cursor-pointer hover:bg-stone-50 transition-colors"
                          onClick={() =>
                            setExpandedCollection(
                              expandedCollection === collection.id ? null : collection.id
                            )
                          }
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative h-11 w-9 shrink-0 rounded-md overflow-hidden bg-stone-100 border border-stone-200">
                              {collection.coverImage || collection.images[0] ? (
                                <Image
                                  src={collection.coverImage || collection.images[0]}
                                  alt=""
                                  fill
                                  sizes="36px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-stone-300">
                                  <ImageIcon size={14} />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-medium text-stone-900 truncate">
                                {collection.name}
                              </h4>
                              <p className="text-[11px] text-stone-400">
                                {collection.images.length} photo
                                {collection.images.length === 1 ? '' : 's'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Delete ${collection.name}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                deleteCollection(collection.id)
                              }}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                            {expandedCollection === collection.id ? (
                              <ChevronUp size={15} className="text-stone-400" />
                            ) : (
                              <ChevronDown size={15} className="text-stone-400" />
                            )}
                          </div>
                        </div>

                        <AnimatePresence>
                          {expandedCollection === collection.id && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden border-t border-stone-100 bg-stone-50/60"
                            >
                              <div className="p-4 space-y-3">
                                <Textarea
                                  value={collection.description || ''}
                                  onChange={(e) =>
                                    updateCollection(collection.id, { description: e.target.value })
                                  }
                                  rows={2}
                                  placeholder="Short note about this collection (optional)..."
                                  className="bg-white text-xs rounded-lg"
                                />
                                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                                  {collection.images.map((img, i) => (
                                    <div
                                      key={i}
                                      className="relative aspect-[3/4] rounded-lg overflow-hidden group/img bg-stone-200"
                                    >
                                      <Image src={img} alt="" fill sizes="120px" className="object-cover" />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateCollection(collection.id, {
                                            images: collection.images.filter((_, idx) => idx !== i),
                                          })
                                        }
                                        className="absolute top-1 right-1 bg-black/60 text-white w-5 h-5 rounded-full opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-[10px]"
                                      >
                                        ×
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateCollection(collection.id, { coverImage: img })
                                        }
                                        className={cn(
                                          'absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-medium transition-opacity',
                                          collection.coverImage === img
                                            ? 'bg-[#6B1D2F] text-white'
                                            : 'bg-black/60 text-white opacity-0 group-hover/img:opacity-100'
                                        )}
                                      >
                                        {collection.coverImage === img ? 'Cover' : 'Set cover'}
                                      </button>
                                    </div>
                                  ))}
                                  <label className="relative aspect-[3/4] rounded-lg border border-dashed border-stone-300 hover:border-[#6B1D2F] transition-colors flex flex-col items-center justify-center cursor-pointer bg-white text-stone-400 hover:text-[#6B1D2F]">
                                    {uploadingImage === 'gallery' ? (
                                      <LoadingMarker />
                                    ) : (
                                      <>
                                        <Plus size={16} className="mb-1" />
                                        <span className="text-[10px] font-medium">Add photos</span>
                                      </>
                                    )}
                                    <input
                                      type="file"
                                      multiple
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => handleCollectionUpload(e, collection.id)}
                                    />
                                  </label>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}

                    {portfolioCollections.length === 0 && !isAddingCollection && (
                      <div className="py-8 flex flex-col items-center justify-center text-stone-400 border border-dashed border-stone-200 rounded-xl">
                        <FolderPlus size={24} className="mb-2 opacity-50" />
                        <p className="text-xs font-medium text-stone-600">No collections yet</p>
                        <p className="text-[11px] text-stone-400">
                          Create a collection to showcase your work.
                        </p>
                      </div>
                    )}
                  </div>
                </section>

                {/* Social Media Card */}
                <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-[#6B1D2F]/10 text-[#6B1D2F] flex items-center justify-center">
                      <Link2 size={15} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">Social links</h3>
                      <p className="text-xs text-stone-500">
                        Toggle platforms to show on your studio profile.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {SOCIAL_PLATFORMS.map(({ id, Icon }) => {
                      const active = socialMedia.some((sm) => sm.platform === id)
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleSocial(id)}
                          aria-label={id}
                          className={cn(
                            'p-2.5 rounded-xl border transition-colors',
                            active
                              ? 'bg-[#6B1D2F] border-[#6B1D2F] text-white'
                              : 'bg-stone-50 border-stone-200 text-stone-500 hover:border-stone-400 hover:text-stone-900'
                          )}
                        >
                          <Icon size={16} />
                        </button>
                      )
                    })}
                  </div>

                  {socialMedia.length > 0 && (
                    <div className="space-y-2">
                      {socialMedia.map((sm) => {
                        const info = SOCIAL_PLATFORMS.find((p) => p.id === sm.platform)
                        if (!info) return null
                        return (
                          <div
                            key={sm.platform}
                            className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 focus-within:border-[#6B1D2F] focus-within:bg-white transition-colors"
                          >
                            <info.Icon size={14} className="text-[#6B1D2F] shrink-0" />
                            <span className="text-[11px] font-mono text-stone-400 hidden sm:inline">
                              {info.prefix}
                            </span>
                            <input
                              type="text"
                              value={sm.url}
                              onChange={(e) => updateSocialMedia(sm.platform, e.target.value)}
                              placeholder={info.placeholder}
                              className="bg-transparent flex-1 min-w-0 text-xs text-stone-900 outline-none placeholder-stone-400"
                            />
                            <button
                              type="button"
                              onClick={() => toggleSocial(sm.platform)}
                              aria-label={`Remove ${sm.platform}`}
                              className="text-stone-400 hover:text-red-600 p-1"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>

                <div className="flex justify-end">
                  <Button
                    onClick={saveBusinessInfo}
                    disabled={saving || bioTooLong}
                    className="h-10 rounded-full bg-[#6B1D2F] hover:bg-[#521422] px-6 text-xs font-semibold text-white"
                  >
                    {saving ? 'Saving...' : 'Save studio settings'}
                  </Button>
                </div>
              </div>
            )}

            {/* ── PAYOUTS TAB ── */}
            {activeTab === 'payouts' && isProfessional && (
              <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-stone-900">Payouts & Mobile Money</h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Configure where your order earnings are settled.
                  </p>
                </div>
                <PaymentSetupForm />
              </section>
            )}

            {/* ── NOTIFICATIONS TAB ── */}
            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'h-10 w-10 shrink-0 rounded-xl flex items-center justify-center',
                          permissionState === 'granted'
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-[#6B1D2F]/10 text-[#6B1D2F]'
                        )}
                      >
                        {permissionState === 'granted' ? (
                          <Bell size={18} />
                        ) : (
                          <BellOff size={18} />
                        )}
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-stone-900">
                          Desktop activity alerts
                        </h2>
                        <p className="text-xs text-stone-500 mt-0.5 max-w-md">
                          Get instant browser notifications for new messages, orders, and booking
                          updates.
                        </p>
                      </div>
                    </div>

                    {permissionState === 'granted' ? (
                      <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 size={13} /> Active
                      </span>
                    ) : (
                      <Button
                        onClick={requestNotificationPermission}
                        className="h-9 self-start sm:self-center rounded-full bg-[#6B1D2F] hover:bg-[#521422] px-4 text-xs font-semibold text-white"
                      >
                        Enable alerts
                      </Button>
                    )}
                  </div>

                  {permissionState === 'denied' && (
                    <p className="rounded-xl bg-red-50 border border-red-100 px-3.5 py-2.5 text-xs text-red-800">
                      Notifications are blocked by your browser. Reset site permissions in your
                      address bar to enable them.
                    </p>
                  )}
                </section>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-stone-200/80 bg-white p-5 space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-stone-900">Email updates</h3>
                      <span className="text-[11px] font-medium text-emerald-700">Always on</span>
                    </div>
                    <p className="text-xs text-stone-500 leading-relaxed">
                      Order receipts, booking confirmations, and payout notifications are always
                      sent to your email.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-stone-200/80 bg-white p-5 space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-stone-900">In-app activity bell</h3>
                      <span className="text-[11px] font-medium text-emerald-700">Always on</span>
                    </div>
                    <p className="text-xs text-stone-500 leading-relaxed">
                      All messages, order status changes, and studio alerts appear in your header
                      notification bell.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
