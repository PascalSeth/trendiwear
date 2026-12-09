"use client";

import { LoadingMarker } from "@/app/components/LoadingOverlay";
import { useEffect, useState, useMemo } from "react";
import Image from "next/image";
import {
  Calendar,
  Plus,
  Pencil,
  Trash2,
  Tag,
  Search,
  LayoutGrid,
  List,
  Layers,
  Image as ImageIcon,
  Check,
  Compass,
  RefreshCw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

// Valid Season enum values from Prisma schema
const SEASON_OPTIONS = [
  { value: "SPRING", label: "Spring" },
  { value: "SUMMER", label: "Summer" },
  { value: "FALL", label: "Fall" },
  { value: "WINTER", label: "Winter" },
  { value: "ALL_SEASON", label: "All Season" },
] as const;

interface TrendEvent {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  dressCodes: string[];
  seasonality: string[];
  _count: {
    outfitInspirations: number;
  };
}

interface EventFormData {
  name: string;
  description: string;
  imageUrl: string;
  dressCodes: string;
  seasonality: string[];
}

const getDefaultEventForm = (): EventFormData => ({
  name: "",
  description: "",
  imageUrl: "",
  dressCodes: "",
  seasonality: [],
});

function EventCardSkeleton() {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white p-4 flex gap-3.5 items-center shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
      <Skeleton className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shrink-0" />
      <div className="flex-1 space-y-2.5 min-w-0">
        <div className="flex justify-between items-center">
          <Skeleton className="h-3.5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <Skeleton className="h-4 w-3/4 rounded" />
        <Skeleton className="h-3 w-5/6 rounded" />
        <div className="flex gap-1.5 pt-1">
          <Skeleton className="h-4 w-14 rounded-full" />
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export default function EventsTrendsPage() {
  const [events, setEvents] = useState<TrendEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<TrendEvent | null>(null);
  const [formData, setFormData] = useState<EventFormData>(getDefaultEventForm());
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Search, filtering, and view mode
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSeason, setSelectedSeason] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  useEffect(() => {
    fetchEvents(false);
  }, []);

  const fetchEvents = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const res = await fetch("/api/events");
      if (!res.ok) throw new Error("Failed to load events");
      const data: TrendEvent[] = await res.json();
      setEvents(data || []);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load events");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openCreateDialog = () => {
    setSelectedEvent(null);
    setFormData(getDefaultEventForm());
    setImageFile(null);
    setImagePreview(null);
    setIsDialogOpen(true);
  };

  const openEditDialog = (event: TrendEvent) => {
    setSelectedEvent(event);
    setFormData({
      name: event.name,
      description: event.description || "",
      imageUrl: event.imageUrl || "",
      dressCodes: (event.dressCodes || []).join(", "),
      seasonality: event.seasonality || [],
    });
    setImageFile(null);
    setImagePreview(event.imageUrl || null);
    setIsDialogOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const toggleSeasonalityInForm = (seasonValue: string) => {
    setFormData((prev) => {
      const exists = prev.seasonality.includes(seasonValue);
      return {
        ...prev,
        seasonality: exists
          ? prev.seasonality.filter((s) => s !== seasonValue)
          : [...prev.seasonality, seasonValue],
      };
    });
  };

  const handleSave = async () => {
    if (!formData.name) {
      toast.error("Name is required");
      return;
    }

    let imageUrl = formData.imageUrl;

    if (imageFile) {
      try {
        const uploadData = new FormData();
        uploadData.append("file", imageFile);
        uploadData.append("bucket", "images");
        uploadData.append("folder", "events");

        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: uploadData,
        });

        if (!uploadRes.ok) {
          const err = await uploadRes.json().catch(() => null);
          throw new Error(err?.error || "Failed to upload image");
        }

        const uploaded = await uploadRes.json();
        imageUrl = uploaded.url;
      } catch (error) {
        console.error(error);
        toast.error(error instanceof Error ? error.message : "Image upload failed");
        return;
      }
    }

    const payload = {
      name: formData.name,
      description: formData.description || undefined,
      imageUrl: imageUrl || undefined,
      dressCodes: formData.dressCodes
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean),
      seasonality: formData.seasonality,
    };

    try {
      setSaving(true);
      const isEdit = Boolean(selectedEvent);
      const url = isEdit ? `/api/events/${selectedEvent!.id}` : "/api/events";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to save event");
      }

      toast.success(isEdit ? "Event updated" : "Event created");
      setIsDialogOpen(false);
      setSelectedEvent(null);
      setFormData(getDefaultEventForm());
      setImageFile(null);
      setImagePreview(null);
      fetchEvents(true);
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Failed to save event");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (event: TrendEvent) => {
    if (!confirm(`Delete event "${event.name}"?`)) return;

    try {
      setDeletingId(event.id);
      const res = await fetch(`/api/events/${event.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to delete event");
      }
      toast.success("Event deleted");
      fetchEvents(true);
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Failed to delete event");
    } finally {
      setDeletingId(null);
    }
  };

  // Computed metrics
  const totalLooks = useMemo(() => {
    return events.reduce((acc, ev) => acc + (ev._count?.outfitInspirations || 0), 0);
  }, [events]);

  const uniqueDressCodesCount = useMemo(() => {
    const codes = new Set<string>();
    events.forEach((ev) => ev.dressCodes?.forEach((c) => codes.add(c.toLowerCase())));
    return codes.size;
  }, [events]);

  const activeSeasonsCount = useMemo(() => {
    const seasons = new Set<string>();
    events.forEach((ev) => ev.seasonality?.forEach((s) => seasons.add(s)));
    return seasons.size;
  }, [events]);

  // Filtered list
  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        event.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (event.description && event.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        event.dressCodes?.some((dc) => dc.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesSeason =
        selectedSeason === "ALL" ||
        event.seasonality?.includes(selectedSeason) ||
        (selectedSeason === "ALL_SEASON" &&
          (event.seasonality?.length === 0 || event.seasonality?.includes("ALL_SEASON")));

      return matchesSearch && matchesSeason;
    });
  }, [events, searchQuery, selectedSeason]);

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
              Occasions &amp; Moments
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Events &amp; Occasions
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Curate fashion moments, dress codes, and seasonal styles that organize the outfit inspiration catalog.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => fetchEvents(true)}
              disabled={refreshing}
              aria-label="Refresh events"
              title="Refresh events"
              className="inline-flex items-center justify-center h-10 w-10 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin text-[#2563EB]" : ""}`} />
            </button>
            <button
              type="button"
              onClick={openCreateDialog}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Event</span>
            </button>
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
              Total Occasions
            </span>
            <Calendar className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {events.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1">
            Curated fashion moments
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Catalog Looks
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Compass className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {totalLooks.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Linked outfit inspirations</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Seasons
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {activeSeasonsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Seasonal tags covered</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Dress Codes
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Tag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {uniqueDressCodesCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Unique styling rules</p>
        </div>
      </section>

      {/* Filter & View Toolbar */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Search occasions or dress codes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-9 text-xs rounded-full border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
            />
          </div>

          {/* Season Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedSeason("ALL")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedSeason === "ALL"
                  ? "bg-[#2563EB] text-white shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)]"
                  : "bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-[#2563EB]"
              }`}
            >
              All
            </button>
            {SEASON_OPTIONS.map((season) => (
              <button
                type="button"
                key={season.value}
                onClick={() => setSelectedSeason(season.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedSeason === season.value
                    ? "bg-[#2563EB] text-white shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)]"
                    : "bg-[#F8FAFC] border border-slate-200/80 text-slate-600 hover:border-blue-200 hover:text-[#2563EB]"
                }`}
              >
                {season.label}
              </button>
            ))}
          </div>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center justify-between sm:justify-end gap-3 border-t md:border-t-0 pt-2.5 md:pt-0 border-slate-100">
          <span className="text-[11px] text-slate-400 font-mono tabular-nums">
            {filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"}
          </span>
          <div className="p-1 bg-[#F8FAFC] rounded-full border border-slate-200/80 flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-full text-xs transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Compact Card View"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-full text-xs transition-all cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Table View"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Content Rendering: Loading / Empty / Grid / Table */}
      {loading ? (
        <>
          <LoadingMarker />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <EventCardSkeleton key={idx} />
            ))}
          </div>
        </>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200/90 p-12 text-center bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.06)]">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
            <Calendar className="h-5 w-5" />
          </div>
          <p className="font-serif text-lg text-slate-900">No matching events found</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Try adjusting your search terms or seasonal filters, or create a new event occasion.
          </p>
          {(searchQuery || selectedSeason !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedSeason("ALL");
              }}
              className="mt-4 inline-flex items-center h-9 px-4 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:text-[#2563EB] text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredEvents.map((event) => (
            <div
              key={event.id}
              className="group rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] hover:border-blue-200 hover:shadow-[0_14px_32px_-16px_rgba(37,99,235,0.18)] transition-all p-4 flex gap-3.5 items-center relative overflow-hidden"
            >
              {/* Left Compact Square Thumbnail */}
              <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-2xl bg-[#F8FAFC] overflow-hidden shrink-0 border border-slate-200/80">
                {event.imageUrl ? (
                  <Image
                    src={event.imageUrl}
                    alt={event.name}
                    fill
                    sizes="88px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-[#F8FAFC]">
                    <ImageIcon className="h-5 w-5 stroke-1" />
                    <span className="text-[9px] mt-0.5 font-mono">No Image</span>
                  </div>
                )}
                {/* Look count overlay badge */}
                <div className="absolute bottom-1.5 right-1.5 bg-[#081226]/85 backdrop-blur-xs text-white text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 tabular-nums">
                  <Compass className="h-2.5 w-2.5 text-sky-300" />
                  {event._count?.outfitInspirations ?? 0}
                </div>
              </div>

              {/* Right Content */}
              <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#2563EB] truncate">
                      {event.seasonality.length > 0 ? event.seasonality.join(" · ") : "All Season"}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        className="h-7 w-7 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                        onClick={() => openEditDialog(event)}
                        title="Edit Event"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="h-7 w-7 rounded-full inline-flex items-center justify-center text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                        onClick={() => handleDelete(event)}
                        disabled={deletingId === event.id}
                        title="Delete Event"
                      >
                        {deletingId === event.id ? (
                          <LoadingMarker />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <h3 className="font-semibold text-slate-900 text-sm truncate group-hover:text-[#2563EB] transition-colors">
                    {event.name}
                  </h3>

                  <p className="text-[11px] text-slate-500 line-clamp-1 leading-snug mt-0.5">
                    {event.description || "No description provided."}
                  </p>
                </div>

                {/* Bottom Dress Codes Tags */}
                <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-slate-100">
                  {event.dressCodes && event.dressCodes.length > 0 ? (
                    event.dressCodes.slice(0, 3).map((code) => (
                      <span
                        key={code}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-slate-200/80 text-slate-600 truncate max-w-[95px]"
                      >
                        {code}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-slate-400 italic">Casual / Open</span>
                  )}
                  {event.dressCodes && event.dressCodes.length > 3 && (
                    <span className="text-[10px] font-mono text-slate-400 self-center tabular-nums">
                      +{event.dressCodes.length - 3}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* High-Density Administrative Table View */
        <div className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#F8FAFC] border-b border-slate-200/80">
                <tr className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  <th className="text-left py-3 px-4 font-semibold">Occasion</th>
                  <th className="text-left py-3 px-4 font-semibold">Seasonality</th>
                  <th className="text-left py-3 px-4 font-semibold">Dress Codes</th>
                  <th className="text-center py-3 px-4 font-semibold">Looks</th>
                  <th className="text-right py-3 px-4 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-9 h-9 rounded-xl bg-[#F8FAFC] overflow-hidden shrink-0 border border-slate-200/80">
                          {event.imageUrl ? (
                            <Image src={event.imageUrl} alt={event.name} fill sizes="36px" className="object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{event.name}</p>
                          <p className="text-[11px] text-slate-400 truncate max-w-xs">
                            {event.description || "No description"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 text-[10px] font-mono uppercase font-semibold text-[#1D4ED8]">
                        {event.seasonality.length > 0 ? event.seasonality.join(", ") : "All Season"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {event.dressCodes && event.dressCodes.length > 0 ? (
                          event.dressCodes.map((code) => (
                            <span
                              key={code}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-slate-200/80 text-slate-600"
                            >
                              {code}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-100 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-[#1D4ED8] tabular-nums">
                        {event._count?.outfitInspirations ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                          onClick={() => openEditDialog(event)}
                          title="Edit Event"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                          onClick={() => handleDelete(event)}
                          disabled={deletingId === event.id}
                          title="Delete Event"
                        >
                          {deletingId === event.id ? (
                            <LoadingMarker />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sapphire-Header Create / Edit Dialog Modal */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md rounded-3xl border-slate-200 p-0 overflow-hidden bg-white [&>button]:text-white/80 [&>button]:hover:text-white">
          <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white">
            <DialogHeader className="text-left space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                Occasion Studio
              </p>
              <DialogTitle className="font-serif text-xl font-normal text-white">
                {selectedEvent ? "Edit Occasion" : "Create New Occasion"}
              </DialogTitle>
              <DialogDescription className="text-xs text-sky-100/85">
                Occasions help shoppers discover inspirations tailored for specific events and dress codes.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {/* Occasion Name */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Occasion Name *
              </label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Traditional Wedding, Sunday Brunch, Red Carpet"
                className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            {/* Image Upload / Preview */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Cover Image
              </label>
              <div className="flex gap-3 items-center rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                {imagePreview ? (
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                    <Image src={imagePreview} alt="Preview" fill sizes="56px" className="object-cover" />
                  </div>
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="h-8 text-xs rounded-xl border-slate-200 bg-white file:mr-2 file:h-6 file:px-2.5 file:rounded-full file:border-0 file:bg-[#EFF6FF] file:text-[#1D4ED8] file:text-[11px] file:font-semibold"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">JPG, PNG or WEBP up to 5MB.</p>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Description
              </label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                rows={2}
                placeholder="Short styling context or mood summary..."
                className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] resize-none min-h-[60px]"
              />
            </div>

            {/* Dress Codes */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Dress Codes
              </label>
              <Input
                value={formData.dressCodes}
                onChange={(e) => setFormData((prev) => ({ ...prev, dressCodes: e.target.value }))}
                placeholder="Comma-separated: Smart Casual, Traditional Glam, Black Tie"
                className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            {/* Seasonality Interactive Toggle Pills */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Applicable Seasons
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SEASON_OPTIONS.map((season) => {
                  const isSelected = formData.seasonality.includes(season.value);
                  return (
                    <button
                      type="button"
                      key={season.value}
                      onClick={() => toggleSeasonalityInForm(season.value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#2563EB] border-[#2563EB] text-white shadow-xs"
                          : "bg-[#F8FAFC] border-slate-200 text-slate-600 hover:border-blue-200 hover:text-[#2563EB]"
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 text-white" />}
                      {season.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-slate-100 flex gap-2 sm:gap-2">
              <button
                type="button"
                onClick={() => setIsDialogOpen(false)}
                className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex-1 h-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {saving && <LoadingMarker />}
                {selectedEvent ? "Save Changes" : "Create Occasion"}
              </button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
