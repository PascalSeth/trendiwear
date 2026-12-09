'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Clock,
  Eye,
  Gem,
  HelpCircle,
  Home,
  ImageIcon,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type ServiceCategory = {
  id: string;
  name: string;
};

interface ServiceAddon {
  id?: string;
  name: string;
  price: string;
  description: string;
  isActive: boolean;
}

interface ServiceRequirement {
  id?: string;
  question: string;
  type: string;
  isRequired: boolean;
  options: string[];
}

export default function EditServicePage() {
  const router = useRouter();
  const { id } = useParams();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [serviceImages, setServiceImages] = useState<string[]>([]);
  const [serviceAddons, setServiceAddons] = useState<ServiceAddon[]>([]);
  const [serviceRequirements, setServiceRequirements] = useState<ServiceRequirement[]>([]);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    description: '',
    price: '',
    duration: '',
    isHomeService: false,
    requirements: '',
    isActive: true,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const meRes = await fetch('/api/me');
        let specializationId = '';
        if (meRes.ok) {
          const meData = await meRes.json();
          specializationId = meData.user?.professionalProfile?.specializationId || '';
        }

        const catRes = await fetch(
          `/api/service-categories?dashboard=true&professionalTypeId=${specializationId}`
        );
        if (catRes.ok) {
          const catData = await catRes.json();
          setCategories(catData);
        }

        const svcRes = await fetch(`/api/services/${id}`);
        if (!svcRes.ok) throw new Error('Failed to fetch service');
        const data = await svcRes.json();

        setFormData({
          name: data.name,
          categoryId: data.categoryId,
          description: data.description || '',
          price: data.price.toString(),
          duration: data.duration.toString(),
          isHomeService: data.isHomeService,
          requirements: data.requirements || '',
          isActive: data.isActive,
        });

        if (data.imageUrl) setImagePreview(data.imageUrl);
        if (data.images) setServiceImages(data.images.map((img: { url: string }) => img.url));
        if (data.addons) setServiceAddons(data.addons);
        if (data.customRequirements) setServiceRequirements(data.customRequirements);
      } catch (error) {
        console.error('Error:', error);
        toast.error('Could not load service data');
        router.back();
      } finally {
        setIsFetching(false);
      }
    };
    fetchData();
  }, [id, router]);

  const handleImageUpload = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('bucket', 'images');
    fd.append('folder', 'services');

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: fd,
    });

    if (!response.ok) {
      throw new Error('Image upload failed');
    }

    const { url } = await response.json();
    return url;
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingGallery(true);
    try {
      const uploadPromises = Array.from(files).map((file) => handleImageUpload(file));
      const urls = await Promise.all(uploadPromises);
      setServiceImages((prev) => [...prev, ...urls]);
      toast.success(`Uploaded ${urls.length} portfolio photo${urls.length === 1 ? '' : 's'}`);
    } catch (error) {
      console.error('Gallery upload failed:', error);
      toast.error('Failed to upload some portfolio images');
    } finally {
      setIsUploadingGallery(false);
      e.target.value = '';
    }
  };

  const removeGalleryImage = (index: number) => {
    setServiceImages((prev) => prev.filter((_, i) => i !== index));
  };

  const addAddon = () => {
    setServiceAddons((prev) => [
      ...prev,
      { name: '', price: '', description: '', isActive: true },
    ]);
  };

  const updateAddon = (index: number, field: string, value: string | boolean) => {
    setServiceAddons((prev) =>
      prev.map((item, i) => (i === index ? ({ ...item, [field]: value } as ServiceAddon) : item))
    );
  };

  const removeAddon = (index: number) => {
    setServiceAddons((prev) => prev.filter((_, i) => i !== index));
  };

  const addRequirement = () => {
    setServiceRequirements((prev) => [
      ...prev,
      { question: '', type: 'TEXT', isRequired: true, options: [] },
    ]);
  };

  const updateRequirement = (
    index: number,
    field: string,
    value: string | boolean | string[]
  ) => {
    setServiceRequirements((prev) =>
      prev.map((item, i) =>
        i === index ? ({ ...item, [field]: value } as ServiceRequirement) : item
      )
    );
  };

  const removeRequirement = (index: number) => {
    setServiceRequirements((prev) => prev.filter((_, i) => i !== index));
  };

  const isFormValid = Boolean(
    formData.name.trim() && formData.categoryId && formData.price && formData.duration
  );

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isFormValid) {
      toast.error('Name, category, price, and duration are required');
      return;
    }

    setIsLoading(true);
    try {
      let imageUrl = imagePreview || undefined;

      if (imageFile) {
        imageUrl = await handleImageUpload(imageFile);
      }

      const serviceData = {
        name: formData.name,
        categoryId: formData.categoryId,
        description: formData.description || undefined,
        price: parseFloat(formData.price),
        duration: parseInt(formData.duration, 10),
        imageUrl,
        isHomeService: formData.isHomeService,
        requirements: formData.requirements || undefined,
        isActive: formData.isActive,
        serviceImages,
        serviceAddons,
        serviceRequirements,
      };

      const response = await fetch(`/api/services/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(serviceData),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Failed to update service');
      }

      toast.success('Service updated');
      router.push('/dashboard/services?tab=services');
      router.refresh();
    } catch (error) {
      console.error('Error updating service:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update service');
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <div className="w-full max-w-4xl mx-auto p-3.5 sm:p-6 space-y-5">
        <LoadingMarker />
        <div className="h-24 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
        <div className="h-80 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-3.5 sm:p-6 pb-24 space-y-5">
      {/* Studio Composer Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Link
              href="/dashboard/services"
              aria-label="Back to services"
              className="h-10 w-10 rounded-full border border-slate-200/90 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Services Studio
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight">
                Edit Service
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Update pricing, duration, portfolio imagery, and booking options.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isLoading || !isFormValid}
            className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer disabled:opacity-50 self-start sm:self-center"
          >
            {isLoading ? (
              <>
                <LoadingMarker />
                <span>Saving…</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Update Service</span>
              </>
            )}
          </button>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Core Details */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
              Step 1 · Core Details
            </p>
            <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
              Service Identity &amp; Pricing
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block">
                Category <span className="text-rose-500">*</span>
              </label>
              <Select
                value={formData.categoryId}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, categoryId: value }))}
              >
                <SelectTrigger className="h-11 bg-[#F8FAFC] border-slate-200/90 focus:bg-white rounded-xl text-xs font-medium">
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="service-name"
                className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
              >
                Service Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="service-name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Custom Suit Tailoring"
                required
                className="w-full h-11 px-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="service-description"
              className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
            >
              Description
            </label>
            <textarea
              id="service-description"
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Describe what is included, fitting steps, and turnaround expectations..."
              className="w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 p-3.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 leading-relaxed resize-none transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div className="space-y-1.5">
              <label
                htmlFor="service-price"
                className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
              >
                Price (GH₵) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
                  GH₵
                </span>
                <input
                  id="service-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price}
                  onChange={(e) => setFormData((prev) => ({ ...prev, price: e.target.value }))}
                  required
                  className="w-full h-11 pl-12 pr-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-bold text-slate-900 tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="service-duration"
                className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
              >
                Duration (Minutes) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Clock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="service-duration"
                  type="number"
                  min="1"
                  value={formData.duration}
                  onChange={(e) => setFormData((prev) => ({ ...prev, duration: e.target.value }))}
                  required
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-bold text-slate-900 tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Availability Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-3">
                <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Home className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-slate-900">Home Service</p>
                  <p className="text-[11px] text-slate-500">Travel to client location</p>
                </div>
              </div>
              <Switch
                checked={formData.isHomeService}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({ ...prev, isHomeService: checked }))
                }
                className="data-[state=checked]:bg-[#2563EB]"
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-3">
                <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Eye className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-slate-900">Active on Storefront</p>
                  <p className="text-[11px] text-slate-500">Visible for new bookings</p>
                </div>
              </div>
              <Switch
                checked={formData.isActive}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({ ...prev, isActive: checked }))
                }
                className="data-[state=checked]:bg-[#2563EB]"
              />
            </div>
          </div>
        </section>

        {/* Visuals & Portfolio */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
              Step 2 · Visuals
            </p>
            <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
              Cover Photo &amp; Portfolio
            </h2>
          </div>

          {/* Main Service Image */}
          <div className="space-y-2">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block">
              Main Service Image
            </span>
            {imagePreview ? (
              <div className="relative w-full h-60 rounded-2xl overflow-hidden border border-slate-200/90 group">
                <Image
                  src={imagePreview}
                  alt="Service cover preview"
                  fill
                  sizes="(min-width: 768px) 720px, 100vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-[#081226]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    type="button"
                    onClick={removeImage}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Change Photo</span>
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="service-cover-image"
                className="block rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 py-10 px-6 text-center cursor-pointer transition-all group"
              >
                <div className="mx-auto h-11 w-11 rounded-2xl bg-white border border-slate-200 group-hover:border-blue-200 text-[#2563EB] flex items-center justify-center mb-2.5">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-900">
                  Click to upload a main cover photo
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">JPG, PNG or WebP</p>
                <input
                  id="service-cover-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Proof of Work Portfolio */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                <ImageIcon className="h-3.5 w-3.5 text-[#2563EB]" />
                Proof of Work Portfolio
              </span>
              <span className="text-[11px] text-slate-400">
                Showcase past samples of this service
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {serviceImages.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200/90 group bg-slate-100"
                >
                  <Image
                    src={url}
                    alt={`Portfolio ${idx + 1}`}
                    fill
                    sizes="180px"
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeGalleryImage(idx)}
                    aria-label={`Remove portfolio image ${idx + 1}`}
                    className="absolute top-2 right-2 h-6 w-6 rounded-full bg-white/95 hover:bg-rose-600 hover:text-white text-slate-700 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              <label className="aspect-square rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 flex flex-col items-center justify-center cursor-pointer transition-all">
                {isUploadingGallery ? (
                  <LoadingMarker />
                ) : (
                  <>
                    <Plus className="h-5 w-5 text-[#2563EB] mb-1" />
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                      Add Photos
                    </span>
                  </>
                )}
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleGalleryUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Add-ons & Booking Questions */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-6">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
              Step 3 · Customization (Optional)
            </p>
            <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
              Upsell Add-ons &amp; Booking Questions
            </h2>
          </div>

          {/* Upsell Add-ons */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                <Gem className="h-3.5 w-3.5 text-[#2563EB]" />
                Upsell Add-ons
              </span>
              <button
                type="button"
                onClick={addAddon}
                className="inline-flex items-center gap-1 h-8 px-3.5 rounded-full bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200/80 text-xs font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Option</span>
              </button>
            </div>

            {serviceAddons.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] py-6 px-4 text-center">
                <p className="text-xs text-slate-500">
                  Offer extras like &ldquo;Express Delivery&rdquo; or &ldquo;Premium Fabric&rdquo;.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {serviceAddons.map((addon, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 flex items-start gap-3"
                  >
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        placeholder="Name (e.g. Express Delivery)"
                        value={addon.name}
                        onChange={(e) => updateAddon(idx, 'name', e.target.value)}
                        className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                      />
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold text-slate-400">
                          GH₵
                        </span>
                        <input
                          type="number"
                          placeholder="Extra Price"
                          value={addon.price}
                          onChange={(e) => updateAddon(idx, 'price', e.target.value)}
                          className="w-full h-10 pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none tabular-nums"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Short description"
                        value={addon.description}
                        onChange={(e) => updateAddon(idx, 'description', e.target.value)}
                        className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAddon(idx)}
                      aria-label="Remove add-on"
                      className="h-10 w-10 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Booking Questions */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                <HelpCircle className="h-3.5 w-3.5 text-[#2563EB]" />
                Booking Questions
              </span>
              <button
                type="button"
                onClick={addRequirement}
                className="inline-flex items-center gap-1 h-8 px-3.5 rounded-full bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200/80 text-xs font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Question</span>
              </button>
            </div>

            {serviceRequirements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] py-6 px-4 text-center">
                <p className="text-xs text-slate-500">
                  Ask clients for measurements, event dates, or reference photos before booking.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {serviceRequirements.map((req, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <input
                      type="text"
                      placeholder="e.g. What are your measurements or event date?"
                      value={req.question}
                      onChange={(e) => updateRequirement(idx, 'question', e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Select
                        value={req.type}
                        onValueChange={(val) => updateRequirement(idx, 'type', val)}
                      >
                        <SelectTrigger className="w-44 h-9 bg-white border-slate-200 text-xs rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="TEXT">Text Answer</SelectItem>
                          <SelectItem value="MULTIPLE_CHOICE">Multiple Choice</SelectItem>
                          <SelectItem value="YES_NO">Yes / No</SelectItem>
                        </SelectContent>
                      </Select>

                      <div className="flex items-center gap-2">
                        <Switch
                          checked={req.isRequired}
                          onCheckedChange={(val) => updateRequirement(idx, 'isRequired', val)}
                          className="data-[state=checked]:bg-[#2563EB]"
                        />
                        <span className="text-xs font-semibold text-slate-600">Required</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeRequirement(idx)}
                        aria-label="Remove question"
                        className="ml-auto h-8 px-2.5 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>

                    {req.type === 'MULTIPLE_CHOICE' && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Choices (comma separated)
                        </p>
                        <input
                          type="text"
                          placeholder="Choice 1, Choice 2, Choice 3"
                          value={req.options.join(', ')}
                          onChange={(e) =>
                            updateRequirement(
                              idx,
                              'options',
                              e.target.value.split(',').map((s) => s.trim())
                            )
                          }
                          className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Bottom Submit Row */}
        <div className="flex items-center justify-end gap-3">
          <Link
            href="/dashboard/services"
            className="inline-flex items-center h-10 px-5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isLoading || !isFormValid}
            className="inline-flex items-center gap-2 h-10 px-6 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <LoadingMarker />
                <span>Saving…</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Update Service</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
