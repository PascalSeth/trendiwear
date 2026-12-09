'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState, useEffect } from 'react'
import { Settings, Activity, Save, RefreshCw, Layers, ShieldAlert } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'

interface SystemSetting {
  id: string
  key: string
  value: string
  description?: string
  category: string
  updatedBy: string
  updatedAt: string
}

interface AuditLog {
  id: string
  userId?: string
  action: string
  entity?: string
  entityId?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
  ipAddress?: string
  createdAt: string
  user?: {
    firstName: string
    lastName: string
  }
}

export default function SystemAdministration() {
  const [settings, setSettings] = useState<SystemSetting[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({})

  useEffect(() => {
    fetchData(false)
  }, [])

  const fetchData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)

      const [settingsRes, auditRes] = await Promise.all([
        fetch('/api/system-settings'),
        fetch('/api/audit-logs?limit=50'),
      ])

      const settingsData = await settingsRes.json()
      const auditData = await auditRes.json()

      setSettings(settingsData.settings || [])
      setAuditLogs(auditData.logs || [])

      // Initialize form with current values
      const formData: Record<string, string> = {}
      settingsData.settings?.forEach((setting: SystemSetting) => {
        formData[setting.key] = setting.value
      })
      setSettingsForm(formData)
    } catch {
      toast.error('Failed to load system data')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleSettingUpdate = async (key: string) => {
    setSaving(key)
    try {
      const response = await fetch('/api/system-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key,
          value: settingsForm[key],
        }),
      })

      if (!response.ok) throw new Error('Failed to update setting')

      toast.success('Setting updated successfully')
      fetchData(true)
    } catch {
      toast.error('Failed to update setting')
    } finally {
      setSaving(null)
    }
  }

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case 'create':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
      case 'update':
        return 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200/80'
      case 'delete':
        return 'bg-rose-50 text-rose-700 border-rose-200/80'
      case 'login':
        return 'bg-sky-50 text-sky-700 border-sky-200/80'
      default:
        return 'bg-[#F8FAFC] text-slate-700 border-slate-200/80'
    }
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
        <div className="h-72 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    )
  }

  // Group settings by category
  const settingsByCategory = settings.reduce((acc, setting) => {
    if (!acc[setting.category]) acc[setting.category] = []
    acc[setting.category].push(setting)
    return acc
  }, {} as Record<string, SystemSetting[]>)

  const totalCategories = Object.keys(settingsByCategory).length
  const criticalEventsCount = auditLogs.filter((l) => l.action.toLowerCase() === 'delete').length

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
              Platform Infrastructure
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              System Administration
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Platform-wide configuration keys, immutable audit logs, and system maintenance controls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors self-start sm:self-center cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            <span>Refresh Data</span>
          </button>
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
              Config Keys
            </span>
            <Settings className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {settings.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            Active platform parameters
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Categories
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {totalCategories}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Configuration groups</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Audit Events
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {auditLogs.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Recent tracked actions</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Critical Events
            </span>
            <span className="h-8 w-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {criticalEventsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Destructive operations</p>
        </div>
      </section>

      <Tabs defaultValue="settings" className="space-y-4">
        <TabsList className="bg-white p-1.5 rounded-full h-auto border border-slate-200/80 inline-flex flex-wrap gap-1 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.08)]">
          <TabsTrigger
            value="settings"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="tabular-nums">System Settings ({settings.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="audit"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Activity className="h-3.5 w-3.5" />
            <span className="tabular-nums">Audit Logs ({auditLogs.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="space-y-4">
          {Object.entries(settingsByCategory).map(([category, categorySettings]) => (
            <div
              key={category}
              className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] p-5 space-y-4"
            >
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <h2 className="font-mono text-xs font-semibold text-slate-900 uppercase tracking-[0.14em]">
                  {category} Configuration
                </h2>
                <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-100 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[#1D4ED8] tabular-nums">
                  {categorySettings.length} keys
                </span>
              </div>
              <div className="space-y-3">
                {categorySettings.map((setting) => (
                  <div
                    key={setting.key}
                    className="space-y-2 p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <Label htmlFor={setting.key} className="text-xs font-semibold text-slate-900">
                          {setting.key.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                        </Label>
                        {setting.description && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{setting.description}</p>
                        )}
                      </div>
                      <span className="inline-flex items-center rounded-full bg-white border border-slate-200/80 px-2.5 py-0.5 text-[10px] text-slate-500 font-mono tabular-nums">
                        Updated {new Date(setting.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex gap-2.5 items-center pt-1">
                      {setting.value.length > 100 ? (
                        <Textarea
                          id={setting.key}
                          value={settingsForm[setting.key] || ''}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, [setting.key]: e.target.value })
                          }
                          rows={2}
                          className="flex-1 text-xs rounded-xl border-slate-200 bg-white focus:border-[#2563EB] min-h-[54px] resize-none"
                        />
                      ) : (
                        <Input
                          id={setting.key}
                          value={settingsForm[setting.key] || ''}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, [setting.key]: e.target.value })
                          }
                          className="flex-1 h-9 text-xs rounded-xl border-slate-200 bg-white focus:border-[#2563EB]"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleSettingUpdate(setting.key)}
                        disabled={saving === setting.key}
                        className="h-9 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-colors shrink-0 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {saving === setting.key ? (
                          <LoadingMarker />
                        ) : (
                          <>
                            <Save className="h-3.5 w-3.5" />
                            <span>Save</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {Object.keys(settingsByCategory).length === 0 && (
            <div className="flex flex-col items-center justify-center py-14 bg-white rounded-3xl border border-dashed border-slate-200/90 text-center p-6">
              <div className="h-12 w-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
                <Settings className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-lg text-slate-900 mb-1">No system settings</h3>
              <p className="text-xs text-slate-500 max-w-sm">
                System settings will appear here when configured.
              </p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="audit" className="space-y-3">
          <div className="space-y-3">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-2.5 hover:border-blue-200 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${getActionColor(
                        log.action
                      )}`}
                    >
                      {log.action}
                    </span>
                    {log.entity && (
                      <span className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-0.5 text-[10px] font-mono text-slate-700">
                        {log.entity}
                      </span>
                    )}
                    {log.user && (
                      <span className="text-xs text-slate-700 font-medium">
                        by {log.user.firstName} {log.user.lastName}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums self-end sm:self-auto">
                    {new Date(log.createdAt).toLocaleString()}
                  </div>
                </div>
                {(log.entityId || log.ipAddress) && (
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 font-mono flex-wrap">
                    {log.entityId && <span>Entity: {log.entityId}</span>}
                    {log.ipAddress && <span>IP: {log.ipAddress}</span>}
                  </div>
                )}
                {(log.oldValues || log.newValues) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2.5 border-t border-slate-100 text-xs">
                    {log.oldValues && (
                      <div>
                        <p className="text-[10px] font-mono uppercase tracking-wider text-rose-600 font-semibold mb-1.5">
                          Old State
                        </p>
                        <pre className="text-[11px] font-mono bg-rose-50/60 p-3 rounded-2xl border border-rose-100 overflow-x-auto text-rose-900 max-h-36">
                          {JSON.stringify(log.oldValues, null, 2)}
                        </pre>
                      </div>
                    )}
                    {log.newValues && (
                      <div>
                        <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 font-semibold mb-1.5">
                          New State
                        </p>
                        <pre className="text-[11px] font-mono bg-emerald-50/60 p-3 rounded-2xl border border-emerald-100 overflow-x-auto text-emerald-900 max-h-36">
                          {JSON.stringify(log.newValues, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {auditLogs.length === 0 && (
            <div className="flex flex-col items-center justify-center py-14 bg-white rounded-3xl border border-dashed border-slate-200/90 text-center p-6">
              <div className="h-12 w-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
                <Activity className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-lg text-slate-900 mb-1">No audit logs</h3>
              <p className="text-xs text-slate-500 max-w-sm">
                Audit logs will appear here as system activities occur.
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
