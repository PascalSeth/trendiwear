'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SystemSetting } from '@prisma/client';
import { toast } from 'sonner';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { PaymentSetupForm } from '@/components/ui/payment-setup-form';
import VerificationCenter from '@/app/dashboard/components/VerificationCenter';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Save,
  Settings,
  ShieldCheck,
  Store,
  User,
  Wallet,
} from 'lucide-react';

interface UserProfileSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  professionalProfile?: {
    id: string;
    isActive: boolean;
    businessName: string;
  };
}

export default function DashboardSettingsPage() {
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get('tab') || 'account';

  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [profileSummary, setProfileSummary] = useState<UserProfileSummary | null>(null);
  const [superAdminRequireSubscription, setSuperAdminRequireSubscription] = useState(false);
  const [savingSubscription, setSavingSubscription] = useState(false);
  const [, setLoadingProfile] = useState(true);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [meRes, sysRes] = await Promise.all([fetch('/api/me'), fetch('/api/system-settings')]);
      if (meRes.ok) {
        const me = await meRes.json();
        try {
          const uRes = await fetch(`/api/users/${me.user.id}`);
          if (uRes.ok) setProfileSummary(await uRes.json());
        } catch {}
      }

      if (sysRes.ok) {
        const sys = await sysRes.json();
        setSettings(sys.settings || []);
        const form: Record<string, string> = {};
        (sys.settings || []).forEach((s: SystemSetting) => {
          form[s.key] = s.value;
          if (s.key === 'superAdminRequireSubscription') {
            setSuperAdminRequireSubscription(s.value === 'true');
          }
        });
        setSettingsForm(form);
      }
    } catch {
      toast.error('Failed to load dashboard settings');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleUpdate = async (key: string) => {
    setSavingKey(key);
    try {
      const res = await fetch('/api/system-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: settingsForm[key] }),
      });
      if (!res.ok) throw new Error('failed');
      toast.success('System setting updated successfully');
      fetchAll();
    } catch {
      toast.error('Failed to update system setting');
    } finally {
      setSavingKey(null);
    }
  };

  const handleShopStatusToggle = async (value: boolean) => {
    if (!profileSummary?.professionalProfile?.id) return;

    try {
      const res = await fetch(
        `/api/professional-profiles/${profileSummary.professionalProfile.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: value }),
        }
      );

      if (res.ok) {
        setProfileSummary({
          ...profileSummary,
          professionalProfile: {
            ...profileSummary.professionalProfile,
            isActive: value,
          },
        });
        toast.success(
          value ? 'Shop is now visible to customers' : 'Shop is now hidden from public search'
        );
      } else {
        throw new Error('Failed to update status');
      }
    } catch {
      toast.error('Failed to update shop visibility status');
    }
  };

  const handleSuperAdminSubscriptionToggle = async (value: boolean) => {
    setSavingSubscription(true);
    try {
      const res = await fetch('/api/system-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'superAdminRequireSubscription',
          value: value.toString(),
          description:
            'Whether super admin users need an active subscription to access dashboard features',
          category: 'subscription',
        }),
      });
      if (!res.ok) throw new Error('failed');
      setSuperAdminRequireSubscription(value);
      toast.success(
        value
          ? 'Super admins now require an active subscription'
          : 'Super admins exempt from subscription'
      );
    } catch {
      toast.error('Failed to update subscription policy');
    } finally {
      setSavingSubscription(false);
    }
  };

  const settingsByCategory = settings.reduce((acc: Record<string, SystemSetting[]>, s) => {
    acc[s.category] = acc[s.category] || [];
    acc[s.category].push(s);
    return acc;
  }, {});

  return (
    <div className="w-full min-h-full bg-[#F8FAFC]">
      <div className="w-full max-w-7xl mx-auto space-y-5 p-4 sm:p-6 pb-8 font-sans">
        {/* Header Card */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
          />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Merchant Configuration
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
                Dashboard Settings
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Manage your merchant account profile, storefront visibility, payouts setup, verification documents, and platform parameters.
              </p>
            </div>

            <Link
              href="/settings"
              className="inline-flex items-center gap-2 self-start sm:self-center h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all shrink-0"
            >
              <User className="h-3.5 w-3.5" />
              <span>Account Profile</span>
            </Link>
          </div>
        </section>

        {/* Navigation Tabs */}
        <Tabs defaultValue={defaultTab} className="space-y-5">
          <TabsList className="bg-white p-1.5 rounded-full border border-slate-200/80 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.08)] inline-flex flex-wrap gap-1 h-auto">
            <TabsTrigger
              value="account"
              className="data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] text-slate-600 font-semibold text-xs px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <User className="h-3.5 w-3.5" /> Account Profile
            </TabsTrigger>
            <TabsTrigger
              value="payments"
              className="data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] text-slate-600 font-semibold text-xs px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5" /> Payouts &amp; MoMo
            </TabsTrigger>
            <TabsTrigger
              value="verification"
              className="data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] text-slate-600 font-semibold text-xs px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Verification Center
            </TabsTrigger>
            <TabsTrigger
              value="system"
              className="data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] text-slate-600 font-semibold text-xs px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" /> Platform Settings
            </TabsTrigger>
            {profileSummary?.role === 'SUPER_ADMIN' && (
              <TabsTrigger
                value="subscription"
                className="data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_14px_-4px_rgba(37,99,235,0.55)] text-slate-600 font-semibold text-xs px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" /> Subscriptions Policy
              </TabsTrigger>
            )}
          </TabsList>

          {/* TAB 1: ACCOUNT PROFILE & SHOP VISIBILITY */}
          <TabsContent value="account">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-serif text-lg sm:text-xl text-slate-900 tracking-tight">
                    Merchant Account Summary
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Overview of your registered business profile and live storefront state.
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/80 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  {profileSummary?.role || 'PROFESSIONAL'}
                </span>
              </div>

              {profileSummary ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 sm:p-5">
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                        Merchant Name
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {profileSummary.firstName} {profileSummary.lastName}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                        Account Email
                      </span>
                      <span className="text-sm font-semibold text-slate-900 truncate block">
                        {profileSummary.email}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                        Business Name
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {profileSummary.professionalProfile?.businessName || 'Independent Vendor'}
                      </span>
                    </div>
                  </div>

                  {profileSummary.professionalProfile && (
                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5 space-y-4">
                      <div className="flex items-start sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                            <Store className="h-4 w-4" />
                          </span>
                          <div className="space-y-0.5">
                            <Label className="text-sm font-semibold text-slate-900">
                              Public Shop Visibility
                            </Label>
                            <p className="text-xs text-slate-500 max-w-lg leading-relaxed">
                              When switched off, your products, services, and profile will be hidden
                              from customer search results and marketplace collections.
                            </p>
                          </div>
                        </div>
                        <Switch
                          checked={profileSummary.professionalProfile.isActive}
                          onCheckedChange={handleShopStatusToggle}
                        />
                      </div>

                      <div
                        className={`text-xs font-medium px-3.5 py-2.5 rounded-xl flex items-center gap-2 border ${
                          profileSummary.professionalProfile.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                            : 'bg-amber-50 text-amber-800 border-amber-200/80'
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            profileSummary.professionalProfile.isActive
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }`}
                        />
                        <span>
                          Your storefront is currently{' '}
                          <strong>
                            {profileSummary.professionalProfile.isActive
                              ? 'ONLINE & VISIBLE'
                              : 'OFFLINE / HIDDEN'}
                          </strong>{' '}
                          to marketplace shoppers.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex items-center justify-end">
                    <Link
                      href="/settings"
                      className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all"
                    >
                      <span>Manage Detailed Profile Settings</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-slate-400 text-xs">
                  Loading profile summary...
                </div>
              )}
            </div>
          </TabsContent>

          {/* TAB 2: PAYMENTS & MOMO SETUP */}
          <TabsContent value="payments">
            <PaymentSetupForm />
          </TabsContent>

          {/* TAB 3: VERIFICATION CENTER */}
          <TabsContent value="verification">
            <VerificationCenter />
          </TabsContent>

          {/* TAB 4: PLATFORM SYSTEM SETTINGS */}
          <TabsContent value="system" className="space-y-5">
            {Object.entries(settingsByCategory).length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-slate-400 text-xs font-medium shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
                No custom platform parameters registered.
              </div>
            ) : (
              Object.entries(settingsByCategory).map(([cat, items]) => (
                <div
                  key={cat}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-4"
                >
                  <div className="border-b border-slate-100 pb-3">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                      {cat}
                    </p>
                    <h3 className="font-serif text-lg text-slate-900 capitalize mt-0.5">
                      {cat} System Parameters
                    </h3>
                  </div>

                  <div className="space-y-3">
                    {items.map((s) => (
                      <div
                        key={s.key}
                        className="space-y-2 p-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Label className="font-mono text-xs font-semibold text-slate-900">
                            {s.key}
                          </Label>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString('en-GB') : ''}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          {s.value.length > 120 ? (
                            <Textarea
                              value={settingsForm[s.key] || ''}
                              onChange={(e) =>
                                setSettingsForm({ ...settingsForm, [s.key]: e.target.value })
                              }
                              className="flex-1 text-xs bg-white rounded-xl border-slate-200 min-h-[72px] focus-visible:ring-[#2563EB]/20"
                            />
                          ) : (
                            <Input
                              value={settingsForm[s.key] || ''}
                              onChange={(e) =>
                                setSettingsForm({ ...settingsForm, [s.key]: e.target.value })
                              }
                              className="flex-1 h-10 text-xs bg-white rounded-xl border-slate-200 focus-visible:ring-[#2563EB]/20"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => handleUpdate(s.key)}
                            disabled={savingKey === s.key}
                            aria-label={`Save ${s.key}`}
                            className="inline-flex items-center justify-center h-10 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                          >
                            {savingKey === s.key ? (
                              <LoadingMarker />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        {s.description && (
                          <p className="text-[11px] text-slate-500">{s.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </TabsContent>

          {/* TAB 5: SUBSCRIPTIONS POLICY (SUPER ADMIN ONLY) */}
          {profileSummary?.role === 'SUPER_ADMIN' && (
            <TabsContent value="subscription">
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                    Access Governance
                  </p>
                  <h3 className="font-serif text-lg text-slate-900 mt-0.5">
                    Super Admin Membership Policy
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enforce or exempt super admins from active subscription checks.
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] space-y-4">
                  <div className="flex items-start sm:items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-semibold text-slate-900">
                        Require Active Subscription for Super Admins
                      </Label>
                      <p className="text-xs text-slate-500">
                        When disabled, super admin accounts have full unrestricted access without
                        subscription checks.
                      </p>
                    </div>
                    <Switch
                      checked={superAdminRequireSubscription}
                      onCheckedChange={handleSuperAdminSubscriptionToggle}
                      disabled={savingSubscription}
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-200/80 text-xs font-medium text-[#1D4ED8] flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0" />
                    <span>
                      Super admins are currently{' '}
                      <strong>{superAdminRequireSubscription ? 'REQUIRED' : 'EXEMPT'}</strong> from
                      active plan checks.
                    </span>
                  </div>
                </div>
              </div>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}
