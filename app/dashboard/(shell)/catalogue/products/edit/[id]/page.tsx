'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import PhotoStudio from '../../../../ai/visual-studio/PhotoStudio';
import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { ColorPicker } from '@/components/ui/color-picker';
import { Switch } from '@/components/ui/switch';
import type { ParentCategory } from '@/app/components/MultiCategoryPicker';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Sliders,
  Upload,
  Video,
  X,
} from 'lucide-react';

type SizeOption =
  | 'US 2' | 'US 4' | 'US 6' | 'US 8' | 'US 10' | 'US 12' | 'US 14' | 'US 16'
  | 'EU 34' | 'EU 36' | 'EU 38' | 'EU 40' | 'EU 42' | 'EU 44' | 'EU 46' | 'EU 48'
  | 'UK 6' | 'UK 8' | 'UK 10' | 'UK 12' | 'UK 14' | 'UK 16' | 'UK 18' | 'UK 20'
  | 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

interface Collection {
  id: string;
  name: string;
  slug: string;
}

interface MediaItem {
  url: string;
  file?: File;
}

const SIZE_OPTIONS: Record<'General' | 'US' | 'EU' | 'UK', SizeOption[]> = {
  General: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  US: ['US 2', 'US 4', 'US 6', 'US 8', 'US 10', 'US 12', 'US 14', 'US 16'],
  EU: ['EU 34', 'EU 36', 'EU 38', 'EU 40', 'EU 42', 'EU 44', 'EU 46', 'EU 48'],
  UK: ['UK 6', 'UK 8', 'UK 10', 'UK 12', 'UK 14', 'UK 16', 'UK 18', 'UK 20'],
};

const MATERIAL_PRESETS = [
  'Cotton',
  'Linen',
  'Silk',
  'Kente',
  'Ankara',
  'Wool',
  'Leather',
  'Organza',
  'Lace',
  'Denim',
  'Satin',
  'Viscose',
];

const COLOR_MAP: Record<string, string> = {
  black: '#000000',
  white: '#FFFFFF',
  red: '#DC2626',
  blue: '#2563EB',
  navy: '#1E3A8A',
  green: '#16A34A',
  emerald: '#065F46',
  yellow: '#EAB308',
  gold: '#EAB308',
  orange: '#F97316',
  purple: '#9333EA',
  pink: '#EC4899',
  brown: '#78350F',
  beige: '#F5F5DC',
  grey: '#6B7280',
  gray: '#6B7280',
};

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;

  // Loading & submission states
  const [fetchLoading, setFetchLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Core Form State
  const [name, setName] = useState('');
  const [slug, setSlug] = useState<string | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<'GHS' | 'USD' | 'EUR'>('GHS');
  const [stockQuantity, setStockQuantity] = useState('0');

  // Media State (unified so existing URLs & new Files can be reordered cleanly)
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null);
  const [originalPhotos, setOriginalPhotos] = useState<Record<string, MediaItem>>({});
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState('');

  // Sizing, Colors & Craftsmanship
  const [selectedSizes, setSelectedSizes] = useState<SizeOption[]>([]);
  const [denomination, setDenomination] = useState<'General' | 'US' | 'EU' | 'UK'>('General');
  const [colors, setColors] = useState<string[]>([]);
  const [material, setMaterial] = useState('');
  const [careInstructions, setCareInstructions] = useState('');
  const [isCustomizable, setIsCustomizable] = useState(false);
  const [isUnisex, setIsUnisex] = useState(true);
  const [submittedForShowcase, setSubmittedForShowcase] = useState(false);

  // Promotions & Pre-orders
  const [isOnSale, setIsOnSale] = useState(false);
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [discountPercentage, setDiscountPercentage] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [isPreorder, setIsPreorder] = useState(false);
  const [preorderLimit, setPreorderLimit] = useState('0');
  const [estimatedDelivery, setEstimatedDelivery] = useState('0');

  // Category selector UI state
  const [parentCategories, setParentCategories] = useState<ParentCategory[]>([]);
  const [selectedCategoryCollections, setSelectedCategoryCollections] = useState<Collection[]>([]);
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [categorySearch, setCategorySearch] = useState('');

  // Success Modal
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const priceInputRef = useRef<HTMLInputElement>(null);

  // Initial fetch of product + verification status
  useEffect(() => {
    const fetchAll = async () => {
      setFetchLoading(true);
      try {
        const pRes = await fetch(`/api/products/${productId}`);
        if (!pRes.ok) throw new Error('Failed to fetch product');
        const productData = await pRes.json();

        setName(productData.name || '');
        setSlug(productData.slug || undefined);
        setDescription(productData.description || '');

        const catIds: string[] =
          productData.categories?.map((c: { id: string }) => c.id) ||
          (productData.categoryId ? [productData.categoryId] : []);
        setSelectedCategoryIds(catIds);

        setSelectedCollections(productData.collections?.map((c: Collection) => c.id) || []);
        const loadedSizes: SizeOption[] = productData.sizes || [];
        setSelectedSizes(loadedSizes);
        if (loadedSizes.length > 0) {
          if (loadedSizes.some((s) => s.startsWith('US '))) setDenomination('US');
          else if (loadedSizes.some((s) => s.startsWith('EU '))) setDenomination('EU');
          else if (loadedSizes.some((s) => s.startsWith('UK '))) setDenomination('UK');
          else setDenomination('General');
        }

        setColors(productData.colors || []);
        setMaterial(productData.material || '');
        setCareInstructions(productData.careInstructions || '');
        setIsCustomizable(Boolean(productData.isCustomizable));
        setIsUnisex(productData.isUnisex ?? true);
        setSubmittedForShowcase(Boolean(productData.submittedForShowcase));
        setIsOnSale(Boolean(productData.isOnSale));

        setDiscountType(productData.discountType === 'FIXED' ? 'FIXED' : 'PERCENTAGE');
        setDiscountPercentage(productData.discountPercentage?.toString() || '');
        setDiscountPrice(productData.discountPrice?.toString() || '');

        setIsPreorder(Boolean(productData.isPreorder));
        setPreorderLimit(productData.preorderLimit?.toString() || '0');
        setEstimatedDelivery(productData.estimatedDelivery?.toString() || '0');
        setMediaItems(((productData.images || []) as string[]).map((url) => ({ url })));
        setUploadedVideoUrl(productData.videoUrl || '');
        setPrice(productData.price?.toString() || '0');
        setCurrency(
          productData.currency === 'USD' || productData.currency === 'EUR'
            ? productData.currency
            : 'GHS'
        );
        setStockQuantity(productData.stockQuantity?.toString() || '0');

        try {
          const vRes = await fetch('/api/professional-profiles');
          if (vRes.ok) {
            const vData = await vRes.json();
            setIsVerified(Boolean(vData.isVerified));
          }
        } catch {
          // ignore
        }
      } catch (err) {
        console.error(err);
        toast.error('Could not load product details');
        router.push('/dashboard/catalogue/products');
      } finally {
        setFetchLoading(false);
      }
    };
    fetchAll();
  }, [productId, router]);

  // Load categories & matching collections whenever primary category changes
  useEffect(() => {
    const mainCatId = selectedCategoryIds[0] || '';
    const url = mainCatId
      ? `/api/product-selection-filters?categoryId=${mainCatId}`
      : '/api/product-selection-filters';

    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const parents: ParentCategory[] = data.parentCategories || [];
        setParentCategories(parents);
        setSelectedCategoryCollections(data.selectedCategoryCollections || []);
        setActiveParentId((prev) => {
          if (prev) return prev;
          if (mainCatId) {
            const matchedParent = parents.find(
              (p) => p.id === mainCatId || (p.children || []).some((c) => c.id === mainCatId)
            );
            if (matchedParent) return matchedParent.id;
          }
          return parents[0]?.id || null;
        });
      })
      .catch((err) => console.error('Failed to fetch selection filters:', err));
  }, [selectedCategoryIds]);

  const categoryLookup = useMemo(() => {
    const map = new Map<string, { label: string; parentName?: string; imageUrl?: string }>();
    for (const parent of parentCategories) {
      map.set(parent.id, { label: parent.name, imageUrl: parent.imageUrl });
      for (const child of parent.children || []) {
        map.set(child.id, {
          label: child.name,
          parentName: parent.name,
          imageUrl: child.imageUrl || parent.imageUrl,
        });
      }
    }
    return map;
  }, [parentCategories]);

  const filteredCategoryResults = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return null;
    const matches: Array<{ id: string; name: string; parentName?: string; imageUrl?: string }> = [];
    for (const parent of parentCategories) {
      if (parent.children?.length) {
        for (const child of parent.children) {
          if (
            child.name.toLowerCase().includes(q) ||
            parent.name.toLowerCase().includes(q)
          ) {
            matches.push({
              id: child.id,
              name: child.name,
              parentName: parent.name,
              imageUrl: child.imageUrl || parent.imageUrl,
            });
          }
        }
      } else if (parent.name.toLowerCase().includes(q)) {
        matches.push({ id: parent.id, name: parent.name, imageUrl: parent.imageUrl });
      }
    }
    return matches;
  }, [parentCategories, categorySearch]);

  const activeParent = useMemo(
    () => parentCategories.find((p) => p.id === activeParentId) || parentCategories[0] || null,
    [parentCategories, activeParentId]
  );

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) => {
      if (prev.includes(id)) return prev.filter((c) => c !== id);
      if (prev.length >= 3) {
        toast.info('You can select up to 3 categories');
        return prev;
      }
      return [...prev, id];
    });
  };

  const addImageFiles = (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (!imageFiles.length) return;
    const remaining = 4 - mediaItems.length;
    if (remaining <= 0) {
      toast.error('Maximum 4 photos per piece');
      return;
    }
    const accepted = imageFiles.slice(0, remaining);
    if (accepted.length < imageFiles.length) {
      toast.info(`Added ${accepted.length} photo(s) — maximum is 4`);
    }
    const newItems: MediaItem[] = accepted.map((file) => ({
      url: URL.createObjectURL(file),
      file,
    }));
    setMediaItems((prev) => [...prev, ...newItems]);
  };

  const handleImageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    addImageFiles(Array.from(e.target.files || []));
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    addImageFiles(Array.from(e.dataTransfer.files || []));
  };

  const removeImage = (index: number) => {
    setMediaItems((prev) => prev.filter((_, i) => i !== index));
  };

  const setCoverImage = (index: number) => {
    if (index === 0) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      return [item, ...copy];
    });
    toast.success('Updated cover photo');
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error('Video exceeds 50MB limit');
      return;
    }
    setSelectedVideo(file);
    setUploadedVideoUrl(URL.createObjectURL(file));
  };

  const handleAiAutofill = async () => {
    const firstItem = mediaItems[0];
    if (!name.trim() && !firstItem) {
      toast.error('Upload a photo or enter a title first to auto-fill details');
      return;
    }

    setAiGenerating(true);
    const activeCatName = selectedCategoryIds[0]
      ? categoryLookup.get(selectedCategoryIds[0])?.label || ''
      : '';

    try {
      const imagePayload: string[] = [];
      if (firstItem?.file) {
        try {
          imagePayload.push(await fileToBase64(firstItem.file));
        } catch {
          // continue without image
        }
      } else if (firstItem?.url?.startsWith('http')) {
        imagePayload.push(firstItem.url);
      }

      const res = await fetch('/api/ai/product-enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: name,
          description,
          categoryName: activeCatName,
          material,
          colors,
          images: imagePayload,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || 'Could not auto-fill details right now');
        return;
      }

      const data = await res.json();
      if (data.productName && !name.trim()) setName(data.productName);
      if (data.enhancedDescription) setDescription(data.enhancedDescription);
      if (data.suggestedMaterial) setMaterial(data.suggestedMaterial);
      if (data.suggestedCare) setCareInstructions(data.suggestedCare);
      if (Array.isArray(data.suggestedColors) && data.suggestedColors.length > 0) {
        const mapped = data.suggestedColors.map((c: string) => {
          const clean = c.toLowerCase().trim();
          return COLOR_MAP[clean] || c;
        });
        setColors((prev) => Array.from(new Set([...prev, ...mapped])).slice(0, 8));
      }
      if (data.suggestedCategory && selectedCategoryIds.length === 0) {
        const query = String(data.suggestedCategory).toLowerCase();
        for (const parent of parentCategories) {
          const childMatch = parent.children?.find(
            (c) =>
              c.name.toLowerCase().includes(query) || query.includes(c.name.toLowerCase())
          );
          if (childMatch) {
            setSelectedCategoryIds([childMatch.id]);
            setActiveParentId(parent.id);
            break;
          }
          if (
            parent.name.toLowerCase().includes(query) ||
            query.includes(parent.name.toLowerCase())
          ) {
            setSelectedCategoryIds([parent.children?.[0]?.id || parent.id]);
            setActiveParentId(parent.id);
            break;
          }
        }
      }

      toast.success('Updated story, fabric & colors from your piece');
    } catch (error) {
      console.error('AI autofill error:', error);
      toast.error('Network error while running auto-fill');
    } finally {
      setAiGenerating(false);
    }
  };

  const currencySymbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'GH₵';

  const finalPrice = useMemo(() => {
    const base = parseFloat(price || '0') || 0;
    if (!isOnSale) return base;
    if (discountType === 'PERCENTAGE') {
      const pct = Math.min(Math.max(parseFloat(discountPercentage || '0') || 0, 0), 99);
      return base * (1 - pct / 100);
    }
    return Math.max(0, parseFloat(discountPrice || price || '0') || 0);
  }, [price, isOnSale, discountType, discountPercentage, discountPrice]);

  const readiness = useMemo(
    () => [
      {
        key: 'media',
        label: `Garment photos (${mediaItems.length}/4)`,
        done: mediaItems.length > 0,
        targetId: 'section-media',
      },
      {
        key: 'title',
        label: 'Piece title',
        done: name.trim().length > 0,
        targetId: 'section-basics',
      },
      {
        key: 'category',
        label: 'Marketplace category',
        done: selectedCategoryIds.length > 0,
        targetId: 'section-category',
      },
      {
        key: 'price',
        label: 'Retail price',
        done: Boolean(price && parseFloat(price) > 0),
        targetId: 'section-pricing',
      },
    ],
    [mediaItems.length, name, selectedCategoryIds.length, price]
  );

  const readyCount = readiness.filter((r) => r.done).length;
  const isReadyToSave = readyCount === readiness.length;

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const validateBeforeSubmit = () => {
    if (mediaItems.length === 0) {
      toast.error('Keep at least one photo of your piece');
      scrollToSection('section-media');
      return false;
    }
    if (!name.trim()) {
      toast.error('Enter a title for this piece');
      scrollToSection('section-basics');
      titleInputRef.current?.focus();
      return false;
    }
    if (selectedCategoryIds.length === 0) {
      toast.error('Choose at least one marketplace category');
      scrollToSection('section-category');
      return false;
    }
    if (!price || Number.isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
      toast.error('Enter a valid retail price');
      scrollToSection('section-pricing');
      priceInputRef.current?.focus();
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateBeforeSubmit()) return;

    setSubmitting(true);
    try {
      const finalImages: string[] = [];
      let uploadCount = 0;
      const filesToUpload = mediaItems.filter((item) => Boolean(item.file)).length;

      for (const item of mediaItems) {
        if (item.file) {
          uploadCount += 1;
          setSubmitStatus(`Uploading photo ${uploadCount} of ${filesToUpload}…`);
          const fd = new FormData();
          fd.append('file', item.file);
          const res = await fetch('/api/upload', { method: 'POST', body: fd });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.url) {
            throw new Error(data.error || `Failed to upload photo ${uploadCount}`);
          }
          finalImages.push(data.url);
        } else {
          finalImages.push(item.url);
        }
      }

      let finalVideoUrl = uploadedVideoUrl;
      if (selectedVideo) {
        setSubmitStatus('Uploading lookbook video…');
        const fd = new FormData();
        fd.append('file', selectedVideo);
        fd.append('bucket', 'videos');
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Failed to upload lookbook video');
        }
        finalVideoUrl = data.url;
      }

      setSubmitStatus('Saving changes…');
      const productData = {
        name: name.trim(),
        description: description.trim() || name.trim(),
        price: parseFloat(price),
        currency,
        stockQuantity: Math.max(0, parseInt(stockQuantity || '0', 10) || 0),
        images: finalImages,
        videoUrl: finalVideoUrl || undefined,
        categoryIds: selectedCategoryIds,
        collectionIds: selectedCollections,
        sizes: selectedSizes,
        colors,
        material: material.trim() || undefined,
        careInstructions: careInstructions.trim() || undefined,
        isCustomizable,
        isUnisex,
        isPreorder,
        preorderLimit: parseInt(preorderLimit || '0', 10) || 0,
        estimatedDelivery: parseInt(estimatedDelivery || '0', 10) || 0,
        submittedForShowcase,
        discountType,
        discountPercentage:
          discountType === 'PERCENTAGE' ? parseFloat(discountPercentage) || undefined : undefined,
        discountPrice:
          discountType === 'FIXED' ? parseFloat(discountPrice) || undefined : undefined,
        isOnSale,
      };

      const res = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData),
      });

      if (res.ok) {
        const updated = await res.json().catch(() => null);
        if (updated?.slug) setSlug(updated.slug);
        setMediaItems(finalImages.map((url) => ({ url })));
        setSelectedVideo(null);
        setUploadedVideoUrl(finalVideoUrl || '');
        setShowSuccessModal(true);
        toast.success('Changes saved to your catalogue');
      } else {
        const errorData = await res.json().catch(() => ({}));
        toast.error(errorData.error || 'Failed to save changes');
      }
    } catch (error) {
      console.error('Update failed:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save changes');
    } finally {
      setSubmitting(false);
      setSubmitStatus('');
    }
  };

  const currentSizes = SIZE_OPTIONS[denomination];
  const allCurrentSizesSelected = currentSizes.every((s) => selectedSizes.includes(s));

  const toggleAllCurrentSizes = () => {
    if (allCurrentSizesSelected) {
      setSelectedSizes((prev) => prev.filter((s) => !currentSizes.includes(s)));
    } else {
      setSelectedSizes((prev) => Array.from(new Set([...prev, ...currentSizes])));
    }
  };

  const previewCategoryLabel = selectedCategoryIds[0]
    ? categoryLookup.get(selectedCategoryIds[0])?.label || 'Uncategorized'
    : 'Category';

  if (fetchLoading) {
    return (
      <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5">
        <LoadingMarker />
        <div className="h-24 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <div className="h-72 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
            <div className="h-80 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="h-96 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 pb-28 lg:pb-12 space-y-5">
      {/* Studio Composer Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Link
              href="/dashboard/catalogue/products"
              aria-label="Back to products"
              className="h-10 w-10 rounded-full border border-slate-200/90 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-slate-600 hover:text-[#2563EB] flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                Studio Composer
              </p>
              <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight">
                Edit Piece
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Refine photos, pricing, sizing, and story — changes go live immediately when saved.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-blue-100 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isReadyToSave ? 'bg-emerald-500' : 'bg-[#2563EB]'
                }`}
              />
              {readyCount}/4 ready
            </span>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <LoadingMarker />
                  <span>{submitStatus || 'Saving…'}</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Photo Studio Polish Dialog */}
      {editingPhoto && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setEditingPhoto(null)}
          className="fixed inset-0 m-auto max-h-[90dvh] w-[min(96vw,68rem)] overflow-y-auto rounded-3xl border border-slate-200 p-0 backdrop:bg-[#081226]/55 backdrop:backdrop-blur-xs shadow-2xl"
        >
          <PhotoStudio
            initial={{ url: editingPhoto, name: name || 'Listing photo' }}
            close={() => setEditingPhoto(null)}
            onApply={(file) => {
              const index = mediaItems.findIndex((m) => m.url === editingPhoto);
              if (index < 0) return;
              const editedUrl = URL.createObjectURL(file);
              setOriginalPhotos((prev) => ({
                ...prev,
                [editedUrl]: prev[editingPhoto] ?? mediaItems[index],
              }));
              setMediaItems((prev) =>
                prev.map((item, i) => (i === index ? { url: editedUrl, file } : item))
              );
              setEditingPhoto(null);
            }}
          />
        </dialog>
      )}

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COMPOSER COLUMN (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. PHOTOS & MEDIA */}
          <section
            id="section-media"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Step 1 · Visuals
                </p>
                <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                  Garment Photos <span className="text-rose-500 text-sm">*</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Drag and drop up to 4 photos. Your first photo is the storefront cover.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAiAutofill}
                disabled={aiGenerating || (mediaItems.length === 0 && !name.trim())}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-full bg-gradient-to-r from-[#0B1D48] to-[#2563EB] hover:from-[#132C6E] hover:to-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed self-start sm:self-center shrink-0"
              >
                <ScanLine className="h-3.5 w-3.5 text-sky-200" />
                <span>{aiGenerating ? 'Analyzing photo…' : 'Enhance Copy with AI'}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageInput}
              className="hidden"
            />

            {/* Drag-and-drop Photo Grid */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'rounded-2xl transition-all',
                isDragging && 'ring-2 ring-[#2563EB] bg-[#EFF6FF]/60 p-2'
              )}
            >
              {mediaItems.length === 0 ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 py-10 px-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer group"
                >
                  <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 group-hover:border-blue-200 text-[#2563EB] shadow-2xs flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <Camera className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Drop garment photos here or click to browse
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    JPG, PNG or WebP · Up to 4 photos · Portrait 4:5 looks sharpest
                  </p>
                </button>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {mediaItems.map((item, idx) => (
                    <div
                      key={`${item.url}-${idx}`}
                      className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-100 group"
                    >
                      <Image
                        src={item.url}
                        alt={`Garment photo ${idx + 1}`}
                        fill
                        sizes="(min-width: 640px) 25vw, 50vw"
                        className="object-cover"
                      />

                      {/* Top Controls */}
                      <div className="absolute top-2 inset-x-2 flex items-start justify-between gap-1">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingPhoto(item.url)}
                            className="h-6 px-2 rounded-full bg-white/95 hover:bg-[#2563EB] hover:text-white text-[10px] font-semibold text-slate-800 shadow-xs transition-colors cursor-pointer"
                          >
                            Polish
                          </button>
                          {originalPhotos[item.url] && (
                            <button
                              type="button"
                              onClick={() => {
                                const orig = originalPhotos[item.url];
                                setMediaItems((prev) =>
                                  prev.map((m, i) => (i === idx ? orig : m))
                                );
                              }}
                              className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white/95 text-[10px] font-semibold text-slate-700 shadow-xs cursor-pointer"
                            >
                              <RotateCcw className="h-2.5 w-2.5" /> Restore
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          aria-label={`Remove photo ${idx + 1}`}
                          className="h-6 w-6 rounded-full bg-white/95 hover:bg-rose-600 hover:text-white text-slate-700 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Cover Badge / Make Cover */}
                      {idx === 0 ? (
                        <span className="absolute bottom-2 left-2 rounded-full bg-[#081226]/90 px-2.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-white">
                          Cover
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCoverImage(idx)}
                          className="absolute bottom-2 left-2 rounded-full bg-white/95 hover:bg-[#2563EB] hover:text-white px-2.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-800 shadow-xs transition-colors cursor-pointer"
                        >
                          Set Cover
                        </button>
                      )}
                    </div>
                  ))}

                  {mediaItems.length < 4 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-[4/5] rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 flex flex-col items-center justify-center text-center p-3 transition-all cursor-pointer"
                    >
                      <Upload className="h-5 w-5 text-[#2563EB] mb-1.5" />
                      <span className="text-xs font-semibold text-slate-800">Add Photo</span>
                      <span className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {mediaItems.length}/4
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Optional Lookbook Video */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {uploadedVideoUrl ? (
                <div className="flex items-center gap-3 w-full">
                  <div className="relative h-14 w-24 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                    <video
                      src={uploadedVideoUrl}
                      className="w-full h-full object-cover"
                      autoPlay
                      loop
                      muted
                      playsInline
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {selectedVideo?.name || 'Lookbook video attached'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {selectedVideo ? 'Ready to upload on save' : 'Currently live on piece'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVideo(null);
                      setUploadedVideoUrl('');
                    }}
                    className="h-8 px-3 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5">
                    <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                      <Video className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Lookbook Video (Optional)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Short MP4/MOV clip up to 50MB to show movement &amp; drape.
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-slate-200 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] cursor-pointer transition-colors self-start sm:self-center shrink-0">
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={handleVideoUpload}
                    />
                    <Plus className="h-3.5 w-3.5" />
                    <span>Attach Video</span>
                  </label>
                </>
              )}
            </div>
          </section>

          {/* 2. IDENTITY & CATEGORY */}
          <section
            id="section-basics"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5"
          >
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                Step 2 · Identity
              </p>
              <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                Title, Category &amp; Story
              </h2>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <label
                htmlFor="piece-title"
                className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500"
              >
                <span>
                  Piece Title <span className="text-rose-500">*</span>
                </span>
                {name.trim() && (
                  <span className="text-emerald-600 inline-flex items-center gap-1 normal-case font-sans font-semibold">
                    <Check className="h-3 w-3" /> Ready
                  </span>
                )}
              </label>
              <input
                ref={titleInputRef}
                id="piece-title"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Tailored Kente Accent Linen Shirt"
                className="w-full h-11 px-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal transition-all"
              />
            </div>

            {/* Compact Inline Category Selector */}
            <div id="section-category" className="space-y-3 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                  Marketplace Category <span className="text-rose-500">*</span>
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {selectedCategoryIds.length}/3 selected
                </span>
              </div>

              {/* Selected visual chips */}
              {selectedCategoryIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedCategoryIds.map((id) => {
                    const info = categoryLookup.get(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleCategory(id)}
                        className="inline-flex items-center gap-2 h-9 pl-1.5 pr-3 rounded-full bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] text-xs font-semibold shadow-2xs hover:bg-blue-100/80 transition-colors cursor-pointer group"
                      >
                        <span className="relative h-6 w-6 rounded-full overflow-hidden bg-gradient-to-br from-[#081226] to-[#2563EB] shrink-0">
                          {info?.imageUrl ? (
                            <Image
                              src={info.imageUrl}
                              alt={info.label}
                              fill
                              sizes="24px"
                              className="object-cover"
                            />
                          ) : (
                            <span className="w-full h-full flex items-center justify-center text-[10px] font-bold text-white">
                              {(info?.label || 'C').charAt(0)}
                            </span>
                          )}
                        </span>
                        <span className="truncate max-w-[180px]">
                          {info?.parentName ? `${info.parentName} › ${info.label}` : info?.label || id}
                        </span>
                        <X className="h-3.5 w-3.5 text-blue-400 group-hover:text-rose-500 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Search + Visual Parent & Subcategory Grid */}
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder="Quick search categories (e.g. Dresses, Shirts, Bags)..."
                    className="w-full h-9 pl-9 pr-8 rounded-full bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                  {categorySearch && (
                    <button
                      type="button"
                      onClick={() => setCategorySearch('')}
                      aria-label="Clear category search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {filteredCategoryResults ? (
                  filteredCategoryResults.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto pr-0.5">
                      {filteredCategoryResults.map((cat) => {
                        const selected = selectedCategoryIds.includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => toggleCategory(cat.id)}
                            className={cn(
                              'group relative h-24 rounded-2xl overflow-hidden border text-left transition-all cursor-pointer',
                              selected
                                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/40 shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)]'
                                : 'border-slate-200/80 hover:border-blue-300'
                            )}
                          >
                            {cat.imageUrl ? (
                              <Image
                                src={cat.imageUrl}
                                alt={cat.name}
                                fill
                                sizes="160px"
                                className="object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB]" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-[#081226]/25 to-transparent" />
                            {selected && (
                              <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-sm">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                            )}
                            <div className="absolute inset-x-2.5 bottom-2">
                              {cat.parentName && (
                                <p className="font-mono text-[9px] uppercase tracking-wider text-sky-200 truncate">
                                  {cat.parentName}
                                </p>
                              )}
                              <p className="text-xs font-semibold text-white truncate">
                                {cat.name}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      No categories match &ldquo;{categorySearch}&rdquo;.
                    </p>
                  )
                ) : (
                  <>
                    {/* Visual Parent Category Strip */}
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                      {parentCategories.map((parent) => {
                        const isActive = activeParent?.id === parent.id;
                        const selectedInParent = (parent.children || []).filter((c) =>
                          selectedCategoryIds.includes(c.id)
                        ).length;
                        return (
                          <button
                            key={parent.id}
                            type="button"
                            onClick={() => setActiveParentId(parent.id)}
                            className={cn(
                              'shrink-0 flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-2xl border transition-all cursor-pointer',
                              isActive
                                ? 'bg-gradient-to-r from-[#081226] to-[#1D4ED8] border-[#1D4ED8] text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)]'
                                : 'bg-white border-slate-200/90 text-slate-700 hover:border-blue-300'
                            )}
                          >
                            <span className="relative h-8 w-8 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                              {parent.imageUrl ? (
                                <Image
                                  src={parent.imageUrl}
                                  alt={parent.name}
                                  fill
                                  sizes="32px"
                                  className="object-cover"
                                />
                              ) : (
                                <span className="w-full h-full flex items-center justify-center bg-[#EFF6FF] text-[#2563EB] font-serif text-xs font-bold">
                                  {parent.name.charAt(0)}
                                </span>
                              )}
                            </span>
                            <div className="text-left">
                              <p className="text-xs font-semibold whitespace-nowrap leading-tight">
                                {parent.name}
                              </p>
                              <p
                                className={cn(
                                  'text-[10px] font-mono leading-tight mt-0.5',
                                  isActive ? 'text-sky-200' : 'text-slate-400'
                                )}
                              >
                                {selectedInParent > 0
                                  ? `${selectedInParent} picked`
                                  : `${parent.children?.length || 1} styles`}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Visual Subcategory Image Tiles */}
                    {activeParent && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pt-0.5 max-h-64 overflow-y-auto pr-0.5">
                        {(activeParent.children?.length ? activeParent.children : [activeParent]).map(
                          (item) => {
                            const selected = selectedCategoryIds.includes(item.id);
                            const tileImg = item.imageUrl || activeParent.imageUrl;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => toggleCategory(item.id)}
                                className={cn(
                                  'group relative h-24 rounded-2xl overflow-hidden border text-left transition-all cursor-pointer',
                                  selected
                                    ? 'border-[#2563EB] ring-2 ring-[#2563EB]/40 shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)]'
                                    : 'border-slate-200/80 hover:border-blue-300'
                                )}
                              >
                                {tileImg ? (
                                  <Image
                                    src={tileImg}
                                    alt={item.name}
                                    fill
                                    sizes="160px"
                                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB]" />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-[#081226]/20 to-transparent" />
                                {selected && (
                                  <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-sm">
                                    <Check className="h-3 w-3 stroke-[3]" />
                                  </span>
                                )}
                                <div className="absolute inset-x-2.5 bottom-2">
                                  <p className="text-xs font-semibold text-white leading-tight line-clamp-2 drop-shadow-xs">
                                    {item.name}
                                  </p>
                                </div>
                              </button>
                            );
                          }
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Optional Brand Collections */}
            {selectedCategoryCollections.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block">
                  Collections (Optional)
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedCategoryCollections.map((col) => {
                    const selected = selectedCollections.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setSelectedCollections((prev) =>
                            selected ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                          )
                        }
                        className={cn(
                          'inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer',
                          selected
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-blue-200'
                        )}
                      >
                        <span>{col.name}</span>
                        {selected && <Check className="h-3 w-3" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="space-y-1.5 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="piece-description"
                  className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500"
                >
                  Description
                </label>
                <span className="font-mono text-[10px] text-slate-400">
                  {description.length}/1000
                </span>
              </div>
              <textarea
                id="piece-description"
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share the cut, fabric feel, occasion, or styling notes..."
                className="w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 p-3.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 leading-relaxed resize-none transition-all"
              />
            </div>
          </section>

          {/* 3. PRICING & INVENTORY */}
          <section
            id="section-pricing"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5"
          >
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                Step 3 · Pricing &amp; Stock
              </p>
              <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                Retail Price &amp; Availability
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              {/* Price */}
              <div className="sm:col-span-5 space-y-1.5">
                <label
                  htmlFor="piece-price"
                  className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
                >
                  Retail Price <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-400">
                    {currencySymbol}
                  </span>
                  <input
                    ref={priceInputRef}
                    id="piece-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 pl-12 pr-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              {/* Currency */}
              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="piece-currency"
                  className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
                >
                  Currency
                </label>
                <select
                  id="piece-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'GHS' | 'USD' | 'EUR')}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="GHS">GH₵ (GHS)</option>
                  <option value="USD">$ (USD)</option>
                  <option value="EUR">€ (EUR)</option>
                </select>
              </div>

              {/* Stock Stepper */}
              <div className="sm:col-span-4 space-y-1.5">
                <label
                  htmlFor="piece-stock"
                  className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
                >
                  Stock Quantity
                </label>
                <div className="flex items-center h-11 rounded-xl border border-slate-200/90 bg-[#F8FAFC] overflow-hidden">
                  <button
                    type="button"
                    aria-label="Decrease stock"
                    onClick={() =>
                      setStockQuantity((q) => String(Math.max(0, (parseInt(q || '0', 10) || 0) - 1)))
                    }
                    className="h-full px-3 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    id="piece-stock"
                    type="number"
                    min="0"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full h-full bg-transparent text-center text-sm font-bold text-slate-900 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Increase stock"
                    onClick={() =>
                      setStockQuantity((q) => String((parseInt(q || '0', 10) || 0) + 1))
                    }
                    className="h-full px-3 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Promotional Sale Toggle */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Put on Sale</p>
                  <p className="text-[11px] text-slate-500">
                    Show a discounted price with strikethrough on the storefront.
                  </p>
                </div>
                <Switch
                  checked={isOnSale}
                  onCheckedChange={setIsOnSale}
                  className="data-[state=checked]:bg-[#2563EB]"
                />
              </div>

              {isOnSale && (
                <div className="rounded-2xl border border-blue-200/80 bg-[#EFF6FF]/60 p-4 space-y-3.5">
                  <div className="inline-flex rounded-full bg-white p-1 border border-blue-100">
                    <button
                      type="button"
                      onClick={() => setDiscountType('PERCENTAGE')}
                      className={cn(
                        'h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer',
                        discountType === 'PERCENTAGE'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      Percentage (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('FIXED')}
                      className={cn(
                        'h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer',
                        discountType === 'FIXED'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      Fixed Sale Price
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    {discountType === 'PERCENTAGE' ? (
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#1D4ED8] block">
                          Discount Percentage
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="95"
                          value={discountPercentage}
                          onChange={(e) => setDiscountPercentage(e.target.value)}
                          placeholder="e.g. 15"
                          className="w-full h-10 px-3.5 rounded-xl bg-white border border-blue-200 text-sm font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none tabular-nums"
                        />
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#1D4ED8] block">
                          Sale Price ({currencySymbol})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={discountPrice}
                          onChange={(e) => setDiscountPrice(e.target.value)}
                          placeholder="e.g. 180.00"
                          className="w-full h-10 px-3.5 rounded-xl bg-white border border-blue-200 text-sm font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none tabular-nums"
                        />
                      </div>
                    )}

                    <div className="rounded-xl bg-white border border-blue-200/80 px-4 py-2.5 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">Customer pays</span>
                      <span className="text-base font-bold text-[#1D4ED8] tabular-nums">
                        {currencySymbol} {finalPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Pre-order Toggle */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Pre-order Mode</p>
                  <p className="text-[11px] text-slate-500">
                    Accept orders when stock hits 0 (Verified Studios only).
                  </p>
                </div>
                <Switch
                  checked={isPreorder}
                  onCheckedChange={(checked) => {
                    if (checked && !isVerified) {
                      toast.error('Pre-order mode is available for Verified Studios');
                      return;
                    }
                    setIsPreorder(checked);
                  }}
                  className="data-[state=checked]:bg-[#2563EB]"
                />
              </div>

              {isPreorder && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-blue-200/80 bg-[#EFF6FF]/50 p-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#1D4ED8] block">
                      Pre-order Cap
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={preorderLimit}
                      onChange={(e) => setPreorderLimit(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-white border border-blue-200 text-xs font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#1D4ED8] block">
                      Lead Time (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={estimatedDelivery}
                      onChange={(e) => setEstimatedDelivery(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-white border border-blue-200 text-xs font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4. SIZING, COLORS & CRAFTSMANSHIP */}
          <section
            id="section-details"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                  Step 4 · Craftsmanship (Optional)
                </p>
                <h2 className="font-serif text-lg sm:text-xl text-slate-900 mt-0.5">
                  Sizes, Colors &amp; Fabric
                </h2>
              </div>
              <Sliders className="h-4 w-4 text-[#2563EB]" />
            </div>

            {/* Sizes */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                    Available Sizes
                  </span>
                  <button
                    type="button"
                    onClick={toggleAllCurrentSizes}
                    className="text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    {allCurrentSizesSelected ? 'Clear set' : 'Select all'}
                  </button>
                </div>

                <div className="inline-flex rounded-full bg-[#F1F5F9] p-0.5 border border-slate-200/80">
                  {(['General', 'US', 'EU', 'UK'] as const).map((sys) => (
                    <button
                      key={sys}
                      type="button"
                      onClick={() => setDenomination(sys)}
                      className={cn(
                        'h-7 px-3 rounded-full text-[11px] font-semibold transition-all cursor-pointer',
                        denomination === sys
                          ? 'bg-[#2563EB] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      {sys}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {currentSizes.map((size) => {
                  const selected = selectedSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() =>
                        setSelectedSizes((prev) =>
                          selected ? prev.filter((s) => s !== size) : [...prev, size]
                        )
                      }
                      className={cn(
                        'h-9 min-w-[56px] px-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                        selected
                          ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)]'
                          : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-blue-300'
                      )}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colors */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block">
                Color Swatches
              </span>
              <ColorPicker value={colors} onChange={setColors} />
            </div>

            {/* Material */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <label
                htmlFor="piece-material"
                className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
              >
                Fabric / Material
              </label>
              <input
                id="piece-material"
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="Type any fabric or tap a preset below..."
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium text-slate-900"
              />
              <div className="flex flex-wrap gap-1.5">
                {MATERIAL_PRESETS.map((preset) => {
                  const active = material.toLowerCase() === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMaterial(active ? '' : preset)}
                      className={cn(
                        'h-7 px-3 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer',
                        active
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-[#F8FAFC] border-slate-200 text-slate-600 hover:border-blue-300 hover:text-[#1D4ED8]'
                      )}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Care Instructions */}
            <div className="pt-4 border-t border-slate-100 space-y-1.5">
              <label
                htmlFor="piece-care"
                className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 block"
              >
                Care Instructions
              </label>
              <input
                id="piece-care"
                type="text"
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                placeholder="e.g. Dry clean or gentle cold wash. Steam inside out."
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium text-slate-900"
              />
            </div>

            {/* Studio Toggles */}
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Made-to-Measure</p>
                  <p className="text-[11px] text-slate-500">Custom measurements</p>
                </div>
                <Switch
                  checked={isCustomizable}
                  onCheckedChange={setIsCustomizable}
                  className="data-[state=checked]:bg-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Unisex Fit</p>
                  <p className="text-[11px] text-slate-500">Fits all genders</p>
                </div>
                <Switch
                  checked={isUnisex}
                  onCheckedChange={setIsUnisex}
                  className="data-[state=checked]:bg-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Community Showcase</p>
                  <p className="text-[11px] text-slate-500">Editorial feature</p>
                </div>
                <Switch
                  checked={submittedForShowcase}
                  onCheckedChange={setSubmittedForShowcase}
                  className="data-[state=checked]:bg-[#2563EB]"
                />
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT STICKY PREVIEW & CHECKLIST COLUMN (4 cols) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          {/* Live Storefront Preview */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
                <Eye className="h-3.5 w-3.5" />
                Live Shopper Card
              </span>
              <span className="rounded-full bg-[#EFF6FF] border border-blue-100 px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                Preview
              </span>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200/80 bg-white shadow-2xs">
              <div className="relative aspect-[4/5] bg-slate-100 overflow-hidden">
                {mediaItems.length > 0 ? (
                  <Image
                    src={mediaItems[0].url}
                    alt="Storefront preview"
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                    <ImageIcon className="h-8 w-8 text-slate-300 mb-2" />
                    <p className="text-xs font-semibold text-slate-500">Cover photo preview</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Add a photo to see how shoppers view it
                    </p>
                  </div>
                )}

                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  {isOnSale && (
                    <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                      Sale
                    </span>
                  )}
                  {isPreorder && (
                    <span className="rounded-full bg-[#081226]/90 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                      Pre-order
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 space-y-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB] truncate">
                    {previewCategoryLabel}
                  </p>
                  <p className="font-semibold text-sm text-slate-900 truncate mt-0.5">
                    {name.trim() || 'Untitled Piece'}
                  </p>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="font-bold text-base text-slate-900 tabular-nums">
                    {currencySymbol} {finalPrice > 0 ? finalPrice.toFixed(2) : '0.00'}
                  </span>
                  {isOnSale && parseFloat(price || '0') > finalPrice && (
                    <span className="text-xs text-slate-400 line-through tabular-nums">
                      {currencySymbol} {parseFloat(price || '0').toFixed(2)}
                    </span>
                  )}
                </div>

                {(colors.length > 0 || selectedSizes.length > 0) && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1">
                      {colors.slice(0, 5).map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          className="h-3.5 w-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      {colors.length > 5 && (
                        <span className="text-[10px] text-slate-400 font-semibold">
                          +{colors.length - 5}
                        </span>
                      )}
                    </div>
                    {selectedSizes.length > 0 && (
                      <span className="font-mono text-[10px] text-slate-500 truncate">
                        {selectedSizes.slice(0, 4).join(' · ')}
                        {selectedSizes.length > 4 ? '…' : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Readiness Checklist */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] space-y-3.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Listing Checklist
              </p>
              <span className="font-mono text-xs font-bold text-[#2563EB]">
                {readyCount}/{readiness.length}
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#60A5FA] transition-all duration-300"
                style={{ width: `${(readyCount / readiness.length) * 100}%` }}
              />
            </div>

            <div className="space-y-1">
              {readiness.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => scrollToSection(item.targetId)}
                  className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs">
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                    )}
                    <span className={item.done ? 'font-semibold text-slate-800' : 'text-slate-500'}>
                      {item.label}
                    </span>
                  </span>
                  {!item.done && (
                    <span className="text-[10px] font-semibold text-[#2563EB]">Add</span>
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full h-11 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <LoadingMarker />
                  <span>{submitStatus || 'Saving…'}</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Save Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            {readyCount}/4 required
          </p>
          <p className="text-xs font-bold text-slate-900 tabular-nums">
            {currencySymbol} {finalPrice > 0 ? finalPrice.toFixed(2) : '0.00'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="h-10 px-6 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.6)] transition-colors cursor-pointer disabled:opacity-60"
        >
          {submitting ? submitStatus || 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {/* Saved Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081226]/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-6 text-white text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center mb-3">
                <Check className="h-6 w-6 text-white" />
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-200">
                Catalogue Updated
              </p>
              <h3 className="font-serif text-2xl mt-1">Changes Saved</h3>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {name.trim() || 'Updated Piece'}
                  </p>
                  <p className="text-xs font-bold text-[#2563EB] mt-0.5 tabular-nums">
                    {currencySymbol} {finalPrice.toFixed(2)}
                  </p>
                </div>
                <Link
                  href={`/shopping/products/${slug || productId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] shrink-0"
                >
                  <span>View Live</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => router.push('/dashboard/catalogue/products')}
                  className="h-11 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors cursor-pointer"
                >
                  Back to Catalogue
                </button>
                <button
                  type="button"
                  onClick={() => setShowSuccessModal(false)}
                  className="h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Continue Editing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
