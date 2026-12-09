'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import { ArrowLeft, Check, ImageIcon, Save, Upload, Users, X } from 'lucide-react';
import { LoadingMarker } from '@/app/components/LoadingOverlay';

interface ProfessionalType {
  id: string;
  name: string;
  isActive: boolean;
}

export default function EditServiceCategoryPage() {
  const router = useRouter();
  const { id } = useParams();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [isFetchingRoles, setIsFetchingRoles] = useState(false);
  const [userRole, setUserRole] = useState<string>('CUSTOMER');
  const [professionalTypes, setProfessionalTypes] = useState<ProfessionalType[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    selectedRoleIds: [] as string[],
  });

  const isAdmin = userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';

  useEffect(() => {
    const fetchData = async () => {
      try {
        const meRes = await fetch('/api/me');
        if (meRes.ok) {
          const meData = await meRes.json();
          const role = meData.user?.role || 'CUSTOMER';
          setUserRole(role);

          if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
            setIsFetchingRoles(true);
            const rolesRes = await fetch('/api/professional-types');
            if (rolesRes.ok) {
              const rolesData = await rolesRes.json();
              setProfessionalTypes(rolesData);
            }
          }
        }

        const response = await fetch(`/api/service-categories/${id}`);
        if (!response.ok) throw new Error('Failed to fetch category');
        const data = await response.json();

        setFormData({
          name: data.name,
          description: data.description || '',
          selectedRoleIds: data.professionalTypes?.map((t: { id: string }) => t.id) || [],
        });

        if (data.imageUrl) setImagePreview(data.imageUrl);
      } catch (error) {
        console.error('Error:', error);
        toast.error('Could not load category data');
        router.back();
      } finally {
        setIsFetching(false);
        setIsFetchingRoles(false);
      }
    };
    fetchData();
  }, [id, router]);

  const handleImageUpload = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('bucket', 'images');
    fd.append('folder', 'service-categories');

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

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Category name is required');
      return;
    }

    setIsLoading(true);
    try {
      let imageUrl = imagePreview;

      if (imageFile) {
        imageUrl = await handleImageUpload(imageFile);
      }

      const categoryData = {
        name: formData.name,
        description: formData.description || undefined,
        imageUrl,
        professionalTypeIds: formData.selectedRoleIds,
      };

      const response = await fetch(`/api/service-categories/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(categoryData),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Failed to update category');
      }

      toast.success('Service category updated');
      router.push('/dashboard/services?tab=categories');
      router.refresh();
    } catch (error) {
      console.error('Error updating category:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update category');
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <div className="w-full max-w-3xl mx-auto p-3.5 sm:p-6 space-y-5">
        <LoadingMarker />
        <div className="h-24 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
        <div className="h-80 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto p-3.5 sm:p-6 pb-20 space-y-5">
      {/* Header Card */}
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
                Service Taxonomy
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight">
                Edit Category
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Update category name, role visibility, description, and cover photo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isLoading || !formData.name.trim()}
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
                <span>Update Category</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5"
      >
        {/* Category Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="category-name"
            className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
          >
            Category Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="category-name"
            type="text"
            value={formData.name}
            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g., Fashion Tailoring"
            required
            className="w-full h-11 px-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal transition-all"
          />
        </div>

        {/* Role Selection (Admin only) */}
        {isAdmin && (
          <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Target Professional Roles <span className="text-rose-500">*</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Select which professional specializations can list under this category.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {professionalTypes.map((type) => {
                const selected = formData.selectedRoleIds.includes(type.id);
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        selectedRoleIds: selected
                          ? prev.selectedRoleIds.filter((roleId) => roleId !== type.id)
                          : [...prev.selectedRoleIds, type.id],
                      }));
                    }}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    <span>{type.name}</span>
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
              {isFetchingRoles && (
                <div className="col-span-full py-3 text-center text-xs text-slate-400">
                  Loading roles…
                </div>
              )}
            </div>
          </div>
        )}

        {/* Description */}
        <div className="space-y-1.5">
          <label
            htmlFor="category-description"
            className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
          >
            Description (Optional)
          </label>
          <textarea
            id="category-description"
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Briefly explain what services belong in this category..."
            className="w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 p-3.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 leading-relaxed resize-none transition-all"
          />
        </div>

        {/* Category Image */}
        <div className="space-y-2 pt-3 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
            <ImageIcon className="h-3.5 w-3.5 text-[#2563EB]" />
            Category Cover Image
          </span>

          {imagePreview ? (
            <div className="relative w-full h-56 rounded-2xl overflow-hidden border border-slate-200/90 group">
              <Image
                src={imagePreview}
                alt="Category preview"
                fill
                sizes="(min-width: 768px) 680px, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-[#081226]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button
                  type="button"
                  onClick={removeImage}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Remove Image</span>
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="category-image"
              className="block rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 py-10 px-6 text-center cursor-pointer transition-all group"
            >
              <div className="mx-auto h-11 w-11 rounded-2xl bg-white border border-slate-200 group-hover:border-blue-200 text-[#2563EB] flex items-center justify-center mb-2.5">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-slate-900">Click to upload a photo</p>
              <p className="text-[11px] text-slate-500 mt-0.5">JPEG, PNG or WebP (Max 5MB)</p>
              <input
                id="category-image"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          )}
        </div>
      </form>
    </div>
  );
}
