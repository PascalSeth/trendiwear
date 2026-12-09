'use client';
/* eslint-disable @next/next/no-img-element -- renders user uploads, remote inspiration cards, and AI outputs of arbitrary aspect ratios */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  Aperture,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  Image as ImageIcon,
  Maximize2,
  Package,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';

type Product = {
  id: string;
  name: string;
  images: string[];
  categories?: { name: string }[];
};

type Source = {
  url: string;
  name: string;
  productId?: string;
};

type Props = {
  initial?: Source;
  onApply?: (file: File) => void;
  close?: () => void;
};

type StudioMode = 'looks' | 'brand';
type BrandAssetType = 'logo' | 'flyer' | 'poster' | 'label' | 'social' | 'packaging';
type PresentationMode = 'auto' | 'female' | 'male' | 'couple' | 'product_only' | 'from_photo';
type OutputFormat = 'portrait' | 'square' | 'landscape';
type QualityTier = 'pro' | 'exclusive';

interface StudioTurn {
  id: string;
  studioMode: StudioMode;
  prompt: string;
  referenceUrl?: string;
  referenceName?: string;
  productId?: string;
  resultUrl: string;
  engineUsed: string;
  tags: string[];
  settings: {
    studioMode: StudioMode;
    presentationMode: PresentationMode;
    modelEthnicity: string;
    modelBuild: string;
    modelPose: string;
    targetBackground: string;
    brandAssetType: BrandAssetType;
    brandName: string;
    brandStyle: string;
    outputFormat: OutputFormat;
    provider: QualityTier;
  };
  attachedToProduct?: boolean;
}

interface VisualModelPreset {
  id: string;
  label: string;
  mode: PresentationMode;
  ethnicity: string;
  image: string;
}

interface VisualScenePreset {
  id: string;
  label: string;
  value: string;
  image: string;
}

const MODEL_PRESETS: VisualModelPreset[] = [
  {
    id: 'black_female',
    label: 'Black Female',
    mode: 'female',
    ethnicity: 'west_african',
    image: '/studio-presets/models/black-female.jpg',
  },
  {
    id: 'white_female',
    label: 'White Female',
    mode: 'female',
    ethnicity: 'white',
    image: '/studio-presets/models/white-female.jpg',
  },
  {
    id: 'mixed_female',
    label: 'Mixed Female',
    mode: 'female',
    ethnicity: 'mixed',
    image: '/studio-presets/models/mixed-female.jpg',
  },
  {
    id: 'asian_female',
    label: 'Asian Female',
    mode: 'female',
    ethnicity: 'east_asian',
    image: '/studio-presets/models/asian-female.jpg',
  },
  {
    id: 'black_male',
    label: 'Black Male',
    mode: 'male',
    ethnicity: 'black',
    image: '/studio-presets/models/black-male.jpg',
  },
  {
    id: 'white_male',
    label: 'White Male',
    mode: 'male',
    ethnicity: 'white',
    image: '/studio-presets/models/white-male.jpg',
  },
  {
    id: 'couple',
    label: 'Editorial Duo',
    mode: 'couple',
    ethnicity: 'black',
    image: '/studio-presets/models/editorial-duo.jpg',
  },
  {
    id: 'product_only',
    label: 'Product Only',
    mode: 'product_only',
    ethnicity: 'any',
    image: '/studio-presets/models/product-only.jpg',
  },
];

const SCENE_PRESETS: VisualScenePreset[] = [
  {
    id: 'auto',
    label: 'Auto Scene',
    value: 'none',
    image: '/studio-presets/scenes/auto-scene.jpg',
  },
  {
    id: 'ivory',
    label: 'Warm Studio',
    value: 'warm ivory studio',
    image: '/studio-presets/scenes/warm-studio.jpg',
  },
  {
    id: 'boutique',
    label: 'Boutique',
    value: 'luxury boutique',
    image: '/studio-presets/scenes/luxury-boutique.jpg',
  },
  {
    id: 'beach',
    label: 'Golden Beach',
    value: 'golden hour beach sunset',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=360&q=80',
  },
  {
    id: 'street',
    label: 'City Street',
    value: 'modernist city street editorial',
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=360&q=80',
  },
  {
    id: 'gallery',
    label: 'Art Gallery',
    value: 'minimalist art gallery',
    image: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=360&q=80',
  },
  {
    id: 'garden',
    label: 'Garden',
    value: 'botanical courtyard garden',
    image: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=360&q=80',
  },
  {
    id: 'runway',
    label: 'Paris Runway',
    value: 'paris fashion week runway',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=360&q=80',
  },
];

const BUILD_CHIPS = [
  { value: 'standard', label: 'Runway' },
  { value: 'curvy', label: 'Curvy' },
  { value: 'athletic', label: 'Athletic' },
  { value: 'petite', label: 'Petite' },
];

const POSE_CHIPS = [
  { value: 'full_body', label: 'Full-Body' },
  { value: 'three_quarter', label: '3/4 Shot' },
  { value: 'walking', label: 'Walk' },
  { value: 'close_up', label: 'Detail' },
  { value: 'seated', label: 'Seated' },
];

const BRAND_ASSET_PRESETS: Array<{
  id: BrandAssetType;
  label: string;
  ratio: OutputFormat;
  image: string;
}> = [
  {
    id: 'logo',
    label: 'Brand Logo',
    ratio: 'square',
    image: '/studio-presets/brand/minimal-logo.jpg',
  },
  {
    id: 'flyer',
    label: 'Event Flyer',
    ratio: 'portrait',
    image: '/studio-presets/brand/collection-flyer.jpg',
  },
  {
    id: 'poster',
    label: 'Sale Poster',
    ratio: 'portrait',
    image: '/studio-presets/brand/sale-poster.jpg',
  },
  {
    id: 'label',
    label: 'Neck Label',
    ratio: 'square',
    image: '/studio-presets/brand/woven-label.jpg',
  },
  {
    id: 'social',
    label: 'Social Banner',
    ratio: 'landscape',
    image: '/studio-presets/brand/social-banner.jpg',
  },
  {
    id: 'packaging',
    label: 'Packaging',
    ratio: 'square',
    image: '/studio-presets/brand/packaging-bag.jpg',
  },
];

const BRAND_STYLES = [
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'luxury_gold', label: 'Luxury Gold' },
  { value: 'afro_modern', label: 'Afro-Modern' },
  { value: 'editorial', label: 'Editorial Serif' },
  { value: 'streetwear', label: 'Streetwear' },
];

const BRAND_INSPIRATIONS: Array<{
  id: string;
  label: string;
  image: string;
  assetType: BrandAssetType;
  style: string;
  ratio: OutputFormat;
  prompt: string;
}> = [
  {
    id: 'brand-1',
    label: 'Minimalist Logo',
    image: '/studio-presets/brand/minimal-logo.jpg',
    assetType: 'logo',
    style: 'minimalist',
    ratio: 'square',
    prompt: 'Clean luxury fashion house wordmark and geometric needle monogram on a warm ivory background.',
  },
  {
    id: 'brand-2',
    label: 'Gold Crest Emblem',
    image: '/studio-presets/brand/gold-crest.jpg',
    assetType: 'logo',
    style: 'luxury_gold',
    ratio: 'square',
    prompt: 'Bespoke couture fashion emblem in brushed gold foil on deep obsidian matte background.',
  },
  {
    id: 'brand-3',
    label: 'Collection Flyer',
    image: '/studio-presets/brand/collection-flyer.jpg',
    assetType: 'flyer',
    style: 'editorial',
    ratio: 'portrait',
    prompt: 'New Season Collection launch flyer featuring the attached piece with crisp serif headline and dates.',
  },
  {
    id: 'brand-4',
    label: 'Flash Sale Poster',
    image: '/studio-presets/brand/sale-poster.jpg',
    assetType: 'poster',
    style: 'afro_modern',
    ratio: 'portrait',
    prompt: 'Bold Afro-modern seasonal sale poster showcasing this piece with clean "NEW DROP" typography.',
  },
  {
    id: 'brand-5',
    label: 'Woven Neck Label',
    image: '/studio-presets/brand/woven-label.jpg',
    assetType: 'label',
    style: 'minimalist',
    ratio: 'square',
    prompt: 'Macro studio photo of a luxury woven cream satin clothing neck label stitched into linen fabric.',
  },
  {
    id: 'brand-6',
    label: 'Boutique Bag & Box',
    image: '/studio-presets/brand/packaging-bag.jpg',
    assetType: 'packaging',
    style: 'luxury_gold',
    ratio: 'square',
    prompt: 'Luxury boutique matte shopping bag, ribboned apparel box, and tissue wrap with clean brand mark.',
  },
];

const VISUAL_INSPIRATIONS = [
  {
    id: 'insp-1',
    label: 'Black Model · Boutique',
    image: '/studio-presets/models/black-female.jpg',
    modelId: 'black_female',
    sceneId: 'boutique',
    pose: 'full_body',
    prompt: 'Put this piece on a confident Black female model in a sunlit luxury boutique, full-body editorial shot.',
  },
  {
    id: 'insp-2',
    label: 'White Model · Gallery',
    image: '/studio-presets/models/white-female.jpg',
    modelId: 'white_female',
    sceneId: 'gallery',
    pose: 'three_quarter',
    prompt: 'Put this piece on a stylish White female model in a minimalist daylight art gallery, 3/4 editorial lookbook.',
  },
  {
    id: 'insp-3',
    label: 'Male · Street Editorial',
    image: '/studio-presets/models/black-male.jpg',
    modelId: 'black_male',
    sceneId: 'street',
    pose: 'walking',
    prompt: 'Feature this piece on a sharp Black male model walking through a sunlit modern city street.',
  },
  {
    id: 'insp-4',
    label: 'Clean Ghost Studio',
    image: '/studio-presets/models/product-only.jpg',
    modelId: 'product_only',
    sceneId: 'ivory',
    pose: 'three_quarter',
    prompt: 'Clean product-only ghost mannequin photograph on a warm ivory cyclorama with crisp studio shadows.',
  },
  {
    id: 'insp-5',
    label: 'Editorial Duo · Studio',
    image: '/studio-presets/models/editorial-duo.jpg',
    modelId: 'couple',
    sceneId: 'ivory',
    pose: 'full_body',
    prompt: 'Editorial studio duo lookbook shot in warm diffused daylight with coordinated luxury tailoring.',
  },
  {
    id: 'insp-6',
    label: 'Mixed Model · Resort',
    image: '/studio-presets/models/mixed-female.jpg',
    modelId: 'mixed_female',
    sceneId: 'beach',
    pose: 'full_body',
    prompt: 'Sunlit golden hour resort campaign by the ocean, effortless fabric movement and warm sunset bokeh.',
  },
];

export default function PhotoStudio({ initial, onApply, close }: Props) {
  const searchParams = useSearchParams();
  const isModalMode = Boolean(initial || onApply || close);

  // Store catalog & reference
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [mobileRackOpen, setMobileRackOpen] = useState(false);
  const [reference, setReference] = useState<Source | null>(initial || null);

  // Studio mode (Looks vs Brand)
  const [studioMode, setStudioMode] = useState<StudioMode>('looks');

  // Visual director state (Looks)
  const [prompt, setPrompt] = useState('');
  const [selectedModelId, setSelectedModelId] = useState<string>('black_female');
  const [selectedSceneId, setSelectedSceneId] = useState<string>('auto');
  const [modelBuild, setModelBuild] = useState('standard');
  const [modelPose, setModelPose] = useState('full_body');

  // Brand director state (Logos, Flyers, Labels, Packaging)
  const [brandAssetType, setBrandAssetType] = useState<BrandAssetType>('logo');
  const [brandStyle, setBrandStyle] = useState('minimalist');
  const [brandName, setBrandName] = useState('');

  const [outputFormat, setOutputFormat] = useState<OutputFormat>('portrait');
  const [provider, setProvider] = useState<QualityTier>('pro');
  const [openPopover, setOpenPopover] = useState<'model' | 'scene' | 'brand_asset' | null>(null);

  // Feed & UI state
  const [turns, setTurns] = useState<StudioTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [credits, setCredits] = useState<number | undefined>(undefined);
  const [compareTurnIds, setCompareTurnIds] = useState<Record<string, boolean>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [attachingId, setAttachingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const promptInputRef = useRef<HTMLTextAreaElement>(null);
  const blobUrlsRef = useRef<string[]>([]);

  const activeModel = useMemo(
    () => MODEL_PRESETS.find((m) => m.id === selectedModelId) || MODEL_PRESETS[0],
    [selectedModelId]
  );
  const activeScene = useMemo(
    () => SCENE_PRESETS.find((s) => s.id === selectedSceneId) || SCENE_PRESETS[0],
    [selectedSceneId]
  );
  const activeBrandAsset = useMemo(
    () => BRAND_ASSET_PRESETS.find((b) => b.id === brandAssetType) || BRAND_ASSET_PRESETS[0],
    [brandAssetType]
  );

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    fetch('/api/subscriptions/trial')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.data) setCredits(res.data.aiCreditsBalance);
      })
      .catch(() => {});

    fetch('/api/professional-profiles')
      .then((r) => (r.ok ? r.json() : null))
      .then((prof) => {
        if (prof?.businessName) {
          setBrandName((prev) => prev || prof.businessName);
        }
      })
      .catch(() => {});

    if (!isModalMode) {
      fetch('/api/products?dashboard=true&limit=100')
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          const list: Product[] = (res?.products || []).filter(
            (p: Product) => Array.isArray(p.images) && p.images.length > 0
          );
          setProducts(list);

          const preselectedPrompt = searchParams?.get('prompt');
          if (preselectedPrompt) {
            setPrompt(preselectedPrompt);
          }

          const preselectedId = searchParams?.get('productId');
          if (preselectedId) {
            const found = list.find((p) => p.id === preselectedId);
            if (found) {
              setReference({ url: found.images[0], name: found.name, productId: found.id });
            }
          }
        })
        .catch(() => {});
    }
  }, [isModalMode, searchParams]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categories?.some((c) => c.name.toLowerCase().includes(q))
    );
  }, [products, catalogSearch]);

  const activeProduct = useMemo(
    () => (reference?.productId ? products.find((p) => p.id === reference.productId) || null : null),
    [products, reference]
  );

  const creditCost = provider === 'exclusive' ? 4 : 1;

  const uploadLocalFile = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) throw new Error(data.error || 'Could not upload photo');
    return data.url as string;
  };

  const handleAttachDeviceFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    const url = URL.createObjectURL(file);
    blobUrlsRef.current.push(url);
    setReference({ url, name: file.name });
    setMobileRackOpen(false);
    toast.success(`Attached "${file.name}"`);
  };

  const generate = useCallback(
    async (override?: {
      prompt?: string;
      reference?: Source | null;
      settings?: StudioTurn['settings'];
    }) => {
      if (busy) return;
      setOpenPopover(null);

      const activeRef = override?.reference !== undefined ? override.reference : reference;
      const activePrompt = (override?.prompt !== undefined ? override.prompt : prompt).trim();
      const cfg = override?.settings || {
        studioMode,
        presentationMode: activeModel.mode,
        modelEthnicity: activeModel.ethnicity,
        modelBuild,
        modelPose,
        targetBackground: activeScene.value,
        brandAssetType,
        brandName,
        brandStyle,
        outputFormat,
        provider,
      };

      if (!activeRef && !activePrompt) {
        toast.error(
          cfg.studioMode === 'brand'
            ? 'Describe your logo, flyer or brand asset first'
            : 'Describe your shot or tap a store piece first'
        );
        promptInputRef.current?.focus();
        return;
      }

      setBusy(true);
      setBusyLabel(
        cfg.studioMode === 'brand'
          ? `Designing ${activeBrandAsset.label.toLowerCase()}…`
          : activeRef
          ? 'Locking garment DNA & rendering…'
          : 'Generating fashion image…'
      );

      try {
        let resolvedImageUrl = '';
        if (activeRef) {
          if (activeRef.url.startsWith('blob:')) {
            const blob = await (await fetch(activeRef.url)).blob();
            resolvedImageUrl = await uploadLocalFile(
              new File([blob], activeRef.name || 'garment.png', {
                type: blob.type || 'image/png',
              })
            );
          } else {
            resolvedImageUrl = activeRef.url;
          }
        }

        const res = await fetch('/api/ai/product-transform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageUrl: resolvedImageUrl || undefined,
            productId: activeRef?.productId || '',
            studioMode: cfg.studioMode,
            brandAssetType: cfg.brandAssetType,
            brandName: cfg.brandName,
            brandStyle: cfg.brandStyle,
            customInstruction: activePrompt,
            presentationMode: cfg.presentationMode,
            modelEthnicity: cfg.modelEthnicity,
            modelBuild: cfg.modelBuild,
            modelPose: cfg.modelPose,
            targetBackground: cfg.targetBackground,
            outputFormat: cfg.outputFormat,
            provider: cfg.provider,
            preservePrint: true,
            preserveShirtDesign: true,
            preservePerson: cfg.presentationMode === 'from_photo',
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.transformedImageUrl) {
          throw new Error(data.error || 'Could not generate image. No credits were deducted.');
        }

        const tags =
          cfg.studioMode === 'brand'
            ? [
                BRAND_ASSET_PRESETS.find((b) => b.id === cfg.brandAssetType)?.label || 'Brand',
                BRAND_STYLES.find((s) => s.value === cfg.brandStyle)?.label || '',
                cfg.outputFormat === 'portrait'
                  ? '3:4'
                  : cfg.outputFormat === 'landscape'
                  ? '16:9'
                  : '1:1',
              ].filter(Boolean)
            : [
                activeModel.label,
                activeScene.value !== 'none' ? activeScene.label : null,
                cfg.outputFormat === 'portrait'
                  ? '3:4'
                  : cfg.outputFormat === 'landscape'
                  ? '16:9'
                  : '1:1',
              ].filter((t): t is string => Boolean(t));

        const newTurn: StudioTurn = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          studioMode: cfg.studioMode,
          prompt:
            activePrompt ||
            (cfg.studioMode === 'brand'
              ? `${activeBrandAsset.label}${cfg.brandName ? ` · ${cfg.brandName}` : ''}`
              : activeRef
              ? activeRef.name
              : 'Fashion editorial'),
          referenceUrl: resolvedImageUrl || activeRef?.url,
          referenceName: activeRef?.name,
          productId: activeRef?.productId,
          resultUrl: data.transformedImageUrl,
          engineUsed: data.providerUsed || (cfg.provider === 'exclusive' ? 'Ultra' : 'Pro'),
          tags,
          settings: cfg,
        };

        setTurns((prev) => [...prev, newTurn]);
        if (typeof data.remainingCredits === 'number') setCredits(data.remainingCredits);
        if (!override?.prompt) setPrompt('');

        setTimeout(() => {
          feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }, 120);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Generation failed');
      } finally {
        setBusy(false);
        setBusyLabel('');
      }
    },
    [
      busy,
      reference,
      prompt,
      studioMode,
      activeModel,
      activeScene,
      activeBrandAsset,
      modelBuild,
      modelPose,
      brandAssetType,
      brandName,
      brandStyle,
      outputFormat,
      provider,
    ]
  );

  const handleDownload = async (url: string, filename: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      blobUrlsRef.current.push(objUrl);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      a.click();
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleApplyToListing = async (turn: StudioTurn) => {
    if (!onApply) return;
    try {
      const res = await fetch(turn.resultUrl);
      const blob = await res.blob();
      const file = new File([blob], `studio-${Date.now()}.png`, {
        type: blob.type || 'image/png',
      });
      onApply(file);
      toast.success('Applied photo to your listing');
    } catch {
      toast.error('Could not apply photo');
    }
  };

  const handleAttachToStoreProduct = async (turn: StudioTurn) => {
    const targetProductId = turn.productId || reference?.productId;
    if (!targetProductId) {
      toast.info('Pick a product from your Store Rack to save this shot to its gallery');
      return;
    }
    setAttachingId(turn.id);
    try {
      const res = await fetch('/api/ai/attach-to-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: turn.resultUrl, productId: targetProductId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not save to gallery');
      }
      setTurns((prev) =>
        prev.map((t) => (t.id === turn.id ? { ...t, attachedToProduct: true } : t))
      );
      toast.success('Added to product gallery');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save to gallery');
    } finally {
      setAttachingId(null);
    }
  };

  const renderStoreRack = () => (
    <div className="flex flex-col h-full bg-white">
      {/* Rack Header */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Garment Board
            </p>
            <h2 className="font-serif text-base text-slate-900 leading-tight">
              Your Store Rack
            </h2>
          </div>
          <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 tabular-nums">
            {products.length}
          </span>
        </div>

        {/* Pinned Active Garment OR Drop/Upload Card */}
        {reference ? (
          <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-br from-[#EFF6FF] via-white to-[#F8FAFC] p-2.5 shadow-[0_8px_20px_-12px_rgba(37,99,235,0.35)] space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="relative h-14 w-11 rounded-xl overflow-hidden border border-blue-200 bg-white shrink-0 shadow-2xs">
                <img
                  src={reference.url}
                  alt={reference.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                  Pinned Piece
                </span>
                <p className="text-xs font-semibold text-slate-900 line-clamp-1 mt-0.5">
                  {reference.name}
                </p>
                <button
                  type="button"
                  onClick={() => setReference(null)}
                  className="text-[10px] font-semibold text-slate-400 hover:text-rose-600 transition-colors mt-0.5 cursor-pointer"
                >
                  Detach · Free-form mode
                </button>
              </div>
            </div>

            {activeProduct && activeProduct.images.length > 1 && (
              <div className="flex items-center gap-1.5 pt-1.5 border-t border-blue-100/80 overflow-x-auto no-scrollbar">
                {activeProduct.images.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() =>
                      setReference({
                        url: img,
                        name: activeProduct.name,
                        productId: activeProduct.id,
                      })
                    }
                    className={cn(
                      'h-9 w-7 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer',
                      reference.url === img
                        ? 'border-[#2563EB] ring-2 ring-[#2563EB]/30'
                        : 'border-slate-200 opacity-60 hover:opacity-100'
                    )}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-2xl border border-dashed border-blue-200 hover:border-[#2563EB] bg-gradient-to-b from-[#EFF6FF]/60 to-white hover:from-[#EFF6FF] px-3 py-3 flex items-center gap-3 text-left transition-all cursor-pointer group"
          >
            <div className="h-9 w-9 rounded-xl bg-white border border-blue-100 text-[#2563EB] shadow-2xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Plus className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900">Upload garment photo</p>
              <p className="text-[10px] text-slate-500">Or pick from your store below</p>
            </div>
          </button>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder="Filter store pieces…"
            className="w-full h-8 pl-8 pr-3 rounded-full bg-[#F8FAFC] border border-slate-200/80 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Editorial Garment List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {filteredProducts.length > 0 ? (
          filteredProducts.map((p) => {
            const selected = reference?.productId === p.id;
            const catName = p.categories?.[0]?.name || 'Studio Piece';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setReference(
                    selected ? null : { url: p.images[0], name: p.name, productId: p.id }
                  );
                  setMobileRackOpen(false);
                }}
                className={cn(
                  'w-full group flex items-center gap-3 p-2 rounded-2xl border text-left transition-all cursor-pointer',
                  selected
                    ? 'border-[#2563EB] bg-[#EFF6FF]/70 shadow-[0_6px_18px_-10px_rgba(37,99,235,0.45)]'
                    : 'border-transparent hover:border-slate-200/80 hover:bg-[#F8FAFC]'
                )}
              >
                <div className="relative h-14 w-11 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0">
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'text-xs font-semibold line-clamp-1 transition-colors',
                      selected ? 'text-[#1D4ED8]' : 'text-slate-900 group-hover:text-[#2563EB]'
                    )}
                  >
                    {p.name}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {catName}
                    {p.images.length > 1 ? ` · ${p.images.length} photos` : ''}
                  </p>
                </div>
                {selected ? (
                  <span className="h-5 w-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-slate-300 group-hover:text-[#2563EB] transition-colors shrink-0 pr-1">
                    Pin
                  </span>
                )}
              </button>
            );
          })
        ) : (
          <div className="py-10 px-4 text-center space-y-1.5">
            <Package className="h-6 w-6 text-slate-300 mx-auto" />
            <p className="text-xs font-medium text-slate-500">
              {products.length === 0 ? 'No store pieces yet' : 'No matching pieces'}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        'w-full',
        isModalMode ? 'p-3 sm:p-4 bg-[#F8FAFC]' : 'max-w-6xl mx-auto px-3 sm:px-5 py-3 sm:py-4'
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleAttachDeviceFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Sapphire Blue-Glow Studio Masthead */}
      <header className="relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-r from-[#081226] via-[#132C6E] to-[#2563EB] px-4 sm:px-6 py-3.5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] mb-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-sky-400/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/3 -bottom-16 h-32 w-56 rounded-full bg-blue-400/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Studio Identity */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 text-white flex items-center justify-center shrink-0">
              <Aperture className="h-4.5 w-4.5 text-sky-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg sm:text-xl font-normal tracking-tight leading-none">
                  Fashion Studio
                </h1>
                <span className="hidden md:inline-flex items-center rounded-full bg-white/15 border border-white/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-sky-100">
                  GPT-Image
                </span>
              </div>
              <p className="text-[11px] text-sky-100/80 mt-0.5">
                {studioMode === 'looks'
                  ? '99% garment-locked shoots, models & scenes'
                  : 'Luxury logos, campaign flyers, labels & packaging'}
              </p>
            </div>
          </div>

          {/* Center: Glassmorphic Looks | Brand Switcher */}
          <div
            role="tablist"
            aria-label="Studio workspace mode"
            className="inline-flex items-center rounded-full bg-white/10 backdrop-blur-md border border-white/20 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'looks'}
              onClick={() => {
                setStudioMode('looks');
                setOpenPopover(null);
              }}
              className={cn(
                'h-8 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer',
                studioMode === 'looks'
                  ? 'bg-white text-[#081226] shadow-sm'
                  : 'text-sky-100 hover:text-white'
              )}
            >
              Looks
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'brand'}
              onClick={() => {
                setStudioMode('brand');
                setOpenPopover(null);
                if (brandAssetType === 'logo' && outputFormat === 'portrait') {
                  setOutputFormat('square');
                }
              }}
              className={cn(
                'h-8 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer',
                studioMode === 'brand'
                  ? 'bg-white text-[#081226] shadow-sm'
                  : 'text-sky-100 hover:text-white'
              )}
            >
              Brand
            </button>
          </div>

          {/* Right: Credits & Utilities */}
          <div className="flex items-center gap-2">
            {!isModalMode && (
              <button
                type="button"
                onClick={() => setMobileRackOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                <Package className="h-3.5 w-3.5 text-sky-200" />
                <span>Rack</span>
              </button>
            )}

            {credits !== undefined && (
              <Link
                href="/dashboard/subscription"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white transition-colors tabular-nums"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />
                <span>{credits} credits</span>
              </Link>
            )}

            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTurns([]);
                  setPrompt('');
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-sky-100 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            {close && (
              <button
                type="button"
                onClick={close}
                className="h-8 px-3.5 rounded-full bg-white text-[#081226] hover:bg-sky-50 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className={cn('flex flex-col lg:flex-row gap-4 items-stretch')}>
        {/* Left Visual Store Rack */}
        {!isModalMode && (
          <aside className="hidden lg:flex w-[262px] xl:w-[280px] shrink-0 flex-col rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden h-[calc(100vh-168px)] max-h-[670px] min-h-[500px]">
            {renderStoreRack()}
          </aside>
        )}

        {/* Right Visual Canvas + Floating Composer */}
        <section
          className={cn(
            'relative flex-1 min-w-0 flex flex-col rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden',
            isModalMode
              ? 'h-[76dvh] min-h-[480px] max-h-[670px]'
              : 'h-[calc(100dvh-168px)] min-h-[500px] max-h-[670px]'
          )}
        >
          {/* Canvas Feed */}
          <div
            onClick={() => openPopover && setOpenPopover(null)}
            className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 bg-[#F8FAFC]/60"
          >
            {turns.length === 0 && !busy ? (
              studioMode === 'looks' ? (
                /* Looks: Compact Single-Row Visual Lookbook Strip */
                <div className="max-w-3xl mx-auto h-full flex flex-col justify-center gap-4">
                  <div className="text-center space-y-1">
                    <h2 className="font-serif text-xl sm:text-2xl text-slate-900">
                      Tap a look or describe any shot
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-500">
                      Pick a store piece for 99% garment accuracy, or generate from scratch.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5">
                    {VISUAL_INSPIRATIONS.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setSelectedModelId(card.modelId);
                          setSelectedSceneId(card.sceneId);
                          setModelPose(card.pose);
                          setPrompt(card.prompt);
                          promptInputRef.current?.focus();
                        }}
                        className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 hover:border-[#2563EB] hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-10px_rgba(37,99,235,0.45)] transition-all duration-200 cursor-pointer text-left"
                      >
                        <img
                          src={card.image}
                          alt={card.label}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-[#081226]/10 to-transparent" />
                        <span className="absolute inset-x-1.5 bottom-1.5 text-[10px] font-semibold text-white leading-tight drop-shadow-xs">
                          {card.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* Brand: Compact Single-Row Visual Logos, Flyers & Packaging Strip */
                <div className="max-w-3xl mx-auto h-full flex flex-col justify-center gap-4">
                  <div className="text-center space-y-1">
                    <h2 className="font-serif text-xl sm:text-2xl text-slate-900">
                      Create logos, flyers &amp; brand visuals
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-500">
                      Design standalone brand assets or attach a store piece to feature it in a flyer.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5">
                    {BRAND_INSPIRATIONS.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setBrandAssetType(card.assetType);
                          setBrandStyle(card.style);
                          setOutputFormat(card.ratio);
                          setPrompt(card.prompt);
                          promptInputRef.current?.focus();
                        }}
                        className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 hover:border-[#2563EB] hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-10px_rgba(37,99,235,0.45)] transition-all duration-200 cursor-pointer text-left"
                      >
                        <img
                          src={card.image}
                          alt={card.label}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-[#081226]/15 to-transparent" />
                        <span className="absolute inset-x-1.5 bottom-1.5 text-[10px] font-semibold text-white leading-tight drop-shadow-xs">
                          {card.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            ) : (
              /* Generated Results Stream */
              <div className="max-w-2xl mx-auto space-y-5 pb-2">
                {turns.map((turn) => {
                  const showOriginal = Boolean(compareTurnIds[turn.id] && turn.referenceUrl);
                  return (
                    <div key={turn.id} className="space-y-2.5">
                      {/* Compact User Prompt */}
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#EFF6FF] border border-blue-200/70 px-3 py-2 flex items-center gap-2">
                          {turn.referenceUrl && (
                            <img
                              src={turn.referenceUrl}
                              alt=""
                              className="h-9 w-7 rounded-md object-cover border border-blue-200 shrink-0"
                            />
                          )}
                          <p className="text-xs text-slate-900 leading-snug">{turn.prompt}</p>
                        </div>
                      </div>

                      {/* Image Showcase Card */}
                      <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm space-y-2.5">
                        <div className="relative rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center group">
                          <img
                            src={showOriginal && turn.referenceUrl ? turn.referenceUrl : turn.resultUrl}
                            alt={turn.prompt}
                            onClick={() =>
                              setLightboxUrl(
                                showOriginal && turn.referenceUrl ? turn.referenceUrl : turn.resultUrl
                              )
                            }
                            className="max-h-[380px] sm:max-h-[430px] w-auto max-w-full object-contain cursor-zoom-in"
                          />

                          {/* Floating Top Controls on Image */}
                          <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                            {turn.referenceUrl ? (
                              <div className="inline-flex rounded-full bg-white/95 backdrop-blur-md p-0.5 border border-slate-200/80 shadow-xs">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCompareTurnIds((prev) => ({ ...prev, [turn.id]: false }))
                                  }
                                  className={cn(
                                    'h-6 px-2.5 rounded-full text-[10px] font-semibold cursor-pointer',
                                    !showOriginal ? 'bg-[#2563EB] text-white' : 'text-slate-600'
                                  )}
                                >
                                  Result
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCompareTurnIds((prev) => ({ ...prev, [turn.id]: true }))
                                  }
                                  className={cn(
                                    'h-6 px-2.5 rounded-full text-[10px] font-semibold cursor-pointer',
                                    showOriginal ? 'bg-[#2563EB] text-white' : 'text-slate-600'
                                  )}
                                >
                                  Original
                                </button>
                              </div>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setLightboxUrl(
                                  showOriginal && turn.referenceUrl ? turn.referenceUrl : turn.resultUrl
                                )
                              }
                              aria-label="Fullscreen"
                              className="h-8 w-8 rounded-full bg-white/95 backdrop-blur-md border border-slate-200/80 text-slate-700 hover:text-[#2563EB] flex items-center justify-center shadow-xs cursor-pointer"
                            >
                              <Maximize2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Clean Icon Action Strip */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setReference({
                                  url: turn.resultUrl,
                                  name: turn.referenceName || 'Generated Look',
                                  productId: turn.productId,
                                });
                                promptInputRef.current?.focus();
                                toast.info('Attached — describe what to refine');
                              }}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#EFF6FF] hover:bg-blue-100 text-[11px] font-semibold text-[#1D4ED8] cursor-pointer"
                            >
                              <ImageIcon className="h-3.5 w-3.5" />
                              <span>Refine</span>
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                generate({
                                  prompt: turn.prompt,
                                  reference: turn.referenceUrl
                                    ? {
                                        url: turn.referenceUrl,
                                        name: turn.referenceName || 'Garment',
                                        productId: turn.productId,
                                      }
                                    : null,
                                  settings: turn.settings,
                                })
                              }
                              className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>Retry</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleDownload(turn.resultUrl, `trendizip-studio-${turn.id}.png`)
                              }
                              className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                              <span>Save</span>
                            </button>
                          </div>

                          {onApply ? (
                            <button
                              type="button"
                              onClick={() => handleApplyToListing(turn)}
                              className="inline-flex items-center gap-1.5 h-8 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)] cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Use in Listing</span>
                            </button>
                          ) : (
                            (turn.productId || reference?.productId) && (
                              <button
                                type="button"
                                disabled={turn.attachedToProduct || attachingId === turn.id}
                                onClick={() => handleAttachToStoreProduct(turn)}
                                className={cn(
                                  'inline-flex items-center gap-1.5 h-8 px-4 rounded-full text-[11px] font-semibold cursor-pointer disabled:opacity-70',
                                  turn.attachedToProduct
                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
                                )}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {turn.attachedToProduct
                                    ? 'In Gallery'
                                    : attachingId === turn.id
                                    ? 'Saving…'
                                    : 'Add to Product'}
                                </span>
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {busy && (
                  <div className="rounded-3xl border border-blue-200/80 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)] space-y-3">
                    <div className="flex items-center gap-2.5 text-xs font-semibold">
                      <RefreshCw className="h-4 w-4 animate-spin text-sky-200" />
                      <span>{busyLabel}</span>
                    </div>
                    <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
                  </div>
                )}

                <div ref={feedEndRef} />
              </div>
            )}
          </div>

          {/* Visual Popovers (Compact & Responsive) */}
          {openPopover === 'model' && (
            <div className="absolute bottom-[106px] left-3 right-3 sm:left-4 sm:right-auto sm:w-[380px] z-30 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl space-y-2.5 max-h-[60vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Model &amp; Race
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {MODEL_PRESETS.map((m) => {
                  const selected = m.id === selectedModelId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedModelId(m.id)}
                      className={cn(
                        'group relative aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer',
                        selected
                          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/40'
                          : 'border-slate-200 hover:border-blue-300'
                      )}
                    >
                      <img src={m.image} alt={m.label} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-transparent to-transparent" />
                      {selected && (
                        <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span className="absolute inset-x-1 bottom-1 text-[9px] font-semibold text-white leading-tight text-left truncate">
                        {m.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeModel.mode !== 'product_only' && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    {BUILD_CHIPS.map((b) => (
                      <button
                        key={b.value}
                        type="button"
                        onClick={() => setModelBuild(b.value)}
                        className={cn(
                          'h-6 px-2.5 rounded-full text-[10px] font-semibold cursor-pointer transition-colors',
                          modelBuild === b.value
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#F1F5F9] text-slate-600 hover:text-slate-900'
                        )}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {POSE_CHIPS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setModelPose(p.value)}
                        className={cn(
                          'h-6 px-2.5 rounded-full text-[10px] font-semibold cursor-pointer transition-colors',
                          modelPose === p.value
                            ? 'bg-[#081226] text-white'
                            : 'bg-[#F1F5F9] text-slate-600 hover:text-slate-900'
                        )}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {openPopover === 'scene' && (
            <div className="absolute bottom-[106px] left-3 right-3 sm:left-4 sm:right-auto sm:w-[380px] z-30 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Scene
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {SCENE_PRESETS.map((s) => {
                  const selected = s.id === selectedSceneId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSceneId(s.id);
                        setOpenPopover(null);
                      }}
                      className={cn(
                        'relative aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer',
                        selected
                          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/40'
                          : 'border-slate-200 hover:border-blue-300'
                      )}
                    >
                      <img src={s.image} alt={s.label} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-transparent to-transparent" />
                      {selected && (
                        <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span className="absolute inset-x-1 bottom-1 text-[9px] font-semibold text-white leading-tight text-left truncate">
                        {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {openPopover === 'brand_asset' && (
            <div className="absolute bottom-[106px] left-3 right-3 sm:left-4 sm:right-auto sm:w-[380px] z-30 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Brand Asset &amp; Style
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {BRAND_ASSET_PRESETS.map((asset) => {
                  const selected = asset.id === brandAssetType;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setBrandAssetType(asset.id);
                        setOutputFormat(asset.ratio);
                      }}
                      className={cn(
                        'relative aspect-[4/3] rounded-xl overflow-hidden border transition-all cursor-pointer',
                        selected
                          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/40'
                          : 'border-slate-200 hover:border-blue-300'
                      )}
                    >
                      <img src={asset.image} alt={asset.label} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081226]/85 via-transparent to-transparent" />
                      {selected && (
                        <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span className="absolute inset-x-1.5 bottom-1 text-[10px] font-semibold text-white leading-tight text-left truncate">
                        {asset.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1">
                {BRAND_STYLES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => setBrandStyle(st.value)}
                    className={cn(
                      'h-6 px-2.5 rounded-full text-[10px] font-semibold cursor-pointer transition-colors',
                      brandStyle === st.value
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#F1F5F9] text-slate-600 hover:text-slate-900'
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Clean Bottom Floating Composer */}
          <div className="border-t border-slate-200/80 bg-white px-3 sm:px-4 py-2.5 space-y-2">
            {/* Compact Visual Director Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {studioMode === 'looks' ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Model Visual Pill */}
                  <button
                    type="button"
                    onClick={() => setOpenPopover(openPopover === 'model' ? null : 'model')}
                    className={cn(
                      'inline-flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer',
                      openPopover === 'model'
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-slate-200 bg-[#F8FAFC] hover:border-blue-200 text-slate-800'
                    )}
                  >
                    <img
                      src={activeModel.image}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover"
                    />
                    <span>{activeModel.label}</span>
                    <ChevronDown className="h-3 w-3 text-slate-400" />
                  </button>

                  {/* Scene Visual Pill */}
                  <button
                    type="button"
                    onClick={() => setOpenPopover(openPopover === 'scene' ? null : 'scene')}
                    className={cn(
                      'inline-flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer',
                      openPopover === 'scene'
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-slate-200 bg-[#F8FAFC] hover:border-blue-200 text-slate-800'
                    )}
                  >
                    <img
                      src={activeScene.image}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover"
                    />
                    <span>{activeScene.label}</span>
                    <ChevronDown className="h-3 w-3 text-slate-400" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Brand Asset Visual Pill */}
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPopover(openPopover === 'brand_asset' ? null : 'brand_asset')
                    }
                    className={cn(
                      'inline-flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer',
                      openPopover === 'brand_asset'
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-slate-200 bg-[#F8FAFC] hover:border-blue-200 text-slate-800'
                    )}
                  >
                    <img
                      src={activeBrandAsset.image}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover"
                    />
                    <span>{activeBrandAsset.label}</span>
                    <ChevronDown className="h-3 w-3 text-slate-400" />
                  </button>

                  {/* Optional Brand Name Input Pill */}
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Brand name (optional)"
                    className="h-8 w-40 sm:w-44 px-3 rounded-full border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              )}

              {/* Ratio & Quality Compact Pills */}
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-full bg-[#F1F5F9] p-0.5">
                  {(
                    [
                      ['portrait', '3:4'],
                      ['square', '1:1'],
                      ['landscape', '16:9'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setOutputFormat(val)}
                      className={cn(
                        'h-6 px-2 rounded-full font-mono text-[10px] font-semibold cursor-pointer',
                        outputFormat === val ? 'bg-[#2563EB] text-white' : 'text-slate-600'
                      )}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setProvider(provider === 'pro' ? 'exclusive' : 'pro')}
                  className={cn(
                    'h-7 px-2.5 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors',
                    provider === 'exclusive'
                      ? 'bg-[#081226] border-[#081226] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-blue-200'
                  )}
                >
                  {provider === 'exclusive' ? 'Ultra · 4cr' : 'Pro · 1cr'}
                </button>
              </div>
            </div>

            {/* Sleek Gemini-Style Prompt Input */}
            <div className="flex items-center gap-2 rounded-full border border-slate-200 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15 bg-[#F8FAFC] focus-within:bg-white pl-2 pr-1.5 py-1.5 transition-all">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach garment photo"
                title="Attach photo"
                className="h-8 w-8 rounded-full bg-white border border-slate-200 hover:border-blue-300 text-slate-600 hover:text-[#2563EB] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Paperclip className="h-3.5 w-3.5" />
              </button>

              {reference && (
                <span className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-[#EFF6FF] border border-blue-200 text-[11px] font-semibold text-[#1D4ED8] shrink-0 max-w-[140px]">
                  <img
                    src={reference.url}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover shrink-0"
                  />
                  <span className="truncate">{reference.name}</span>
                  <button
                    type="button"
                    onClick={() => setReference(null)}
                    aria-label="Remove reference"
                    className="text-blue-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              <textarea
                ref={promptInputRef}
                rows={1}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    generate();
                  }
                }}
                placeholder={
                  studioMode === 'brand'
                    ? `Describe your ${activeBrandAsset.label.toLowerCase()} (colors, vibe, text)…`
                    : reference
                    ? `Describe the shot for "${reference.name}"…`
                    : 'Describe any fashion image…'
                }
                className="flex-1 bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none py-1 leading-snug max-h-24"
              />

              <button
                type="button"
                disabled={busy || (!prompt.trim() && !reference)}
                onClick={() => generate()}
                aria-label="Generate image"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_6px_16px_-4px_rgba(37,99,235,0.6)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{busy ? 'Working…' : `${creditCost}cr`}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile Store Rack Sheet */}
      {mobileRackOpen && !isModalMode && (
        <div className="fixed inset-0 z-50 lg:hidden bg-[#081226]/55 backdrop-blur-xs flex justify-end">
          <div className="w-[85%] max-w-xs bg-white h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <span className="font-serif text-base text-slate-900">Store Rack</span>
              <button
                type="button"
                onClick={() => setMobileRackOpen(false)}
                className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{renderStoreRack()}</div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-[#081226]/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close"
            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Fullscreen studio output"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

    </div>
  );
}
