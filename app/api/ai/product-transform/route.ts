import { withAllowance, sellerUsage } from '@/lib/seller-allowances';
import { type NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { supabaseAdmin } from '@/lib/supabase';
import sharp from 'sharp';

interface GarmentVisionInfo {
  garmentType: string;
  silhouette: string;
  colorPalette: string;
  fabricTexture: string;
  hasPerson: boolean;
  personDescription: string;
  exactText: string;
  graphicDetails: string;
}

const garmentDescCache = new Map<string, { data: GarmentVisionInfo; expiresAt: number }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

const ETHNICITY_MAP: Record<string, string> = {
  black: 'Black African fashion model with rich melanin skin tone',
  west_african: 'West African Black fashion model with rich radiant melanin skin tone',
  east_african: 'East African Black fashion model with graceful features and warm dark skin tone',
  white: 'White / European Caucasian fashion model with natural fair skin tone',
  mixed: 'Mixed-heritage fashion model with warm golden-brown skin tone',
  asian: 'East Asian fashion model with natural features',
  east_asian: 'East Asian fashion model with natural features',
  south_asian: 'South Asian fashion model with warm olive-brown skin tone',
  latino: 'Hispanic / Latino fashion model with sun-kissed skin tone',
  middle_eastern: 'Middle Eastern fashion model with warm olive skin tone',
};

const POSE_MAP: Record<string, string> = {
  full_body: 'full-body head-to-toe editorial standing pose showing the complete silhouette and drape',
  three_quarter: 'three-quarter lookbook framing from head to mid-thigh emphasizing tailoring and fit',
  close_up: 'editorial mid-close framing highlighting neckline, fabric texture, embroidery, and craftsmanship',
  walking: 'dynamic mid-stride runway walking pose with natural fabric movement and fluid drape',
  seated: 'relaxed luxury editorial seated pose on a minimalist studio plinth or lounge chair',
};

const BUILD_MAP: Record<string, string> = {
  curvy: 'curvy plus-size',
  athletic: 'toned athletic',
  petite: 'petite slender',
  standard: 'runway-proportioned',
};

const MODEL_CANDIDATES = (): string[] => {
  const configured = process.env.STUDIO_IMAGE_MODEL?.trim();
  const list = [configured, 'gpt-image-1.5', 'gpt-image-1'].filter(
    (m): m is string => Boolean(m)
  );
  return Array.from(new Set(list));
};

/**
 * High-precision Garment DNA extraction via GPT-4o-mini Vision.
 * Locks exact garment type (dress, gown, blazer, tee, bag, etc.), cut, fabric, colors, prints & text.
 */
async function analyzeGarmentForEdit(imageUrl: string, apiKey: string): Promise<GarmentVisionInfo> {
  const cached = garmentDescCache.get(imageUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `You are a luxury fashion catalog computer vision specialist. Analyze this product image with 100% precision so an image editor can reproduce the EXACT item without a single alteration.

Return STRICTLY in these 8 labeled lines:
TYPE: Exact item category (e.g. "midi wrap dress", "sleeveless evening gown", "two-piece linen set", "oversized graphic hoodie", "handwoven kente skirt", "leather handbag")
SILHOUETTE: Exact neckline, straps/sleeves, waist, hemline length, pleats, slits, buttons, zippers, pockets, and tailoring structure
COLORS: Exact primary color, secondary colors, trim colors, and tone/shade
FABRIC: Exact fabric material, weave, sheen, weight, and surface texture (e.g. matte cotton, glossy satin, beaded lace, woven kente, ribbed knit)
MODEL: Is a real human wearing it? Describe posture/framing or write None
TEXT: Quote every single printed or embroidered word/lettering verbatim with placement, or write None
GRAPHIC: Describe every pattern, print, embroidery, motif, or logo with exact placement, or write None`,
              },
              {
                type: 'image_url',
                image_url: { url: imageUrl, detail: 'high' },
              },
            ],
          },
        ],
        max_tokens: 650,
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (res.ok) {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content?.trim() || '';

      if (content && !content.toLowerCase().includes('unable to help')) {
        const pick = (label: string) => {
          const rx = new RegExp(
            `${label}:\\s*([^\\n]+(?:\\n(?!(?:TYPE|SILHOUETTE|COLORS|FABRIC|MODEL|TEXT|GRAPHIC):)[^\\n]+)*)`,
            'i'
          );
          return content.match(rx)?.[1]?.trim() || '';
        };

        const modelRaw = pick('MODEL');
        const textRaw = pick('TEXT');
        const graphicRaw = pick('GRAPHIC');

        const isNone = (v: string) =>
          !v || /^(none|n\/a|no text|no graphic|no person|not applicable)\.?$/i.test(v.trim());

        const hasPerson = Boolean(
          modelRaw &&
            !isNone(modelRaw) &&
            !modelRaw.toLowerCase().includes('mannequin') &&
            !modelRaw.toLowerCase().includes('hanger') &&
            !modelRaw.toLowerCase().includes('flat lay')
        );

        const result: GarmentVisionInfo = {
          garmentType: pick('TYPE') || 'fashion garment',
          silhouette: pick('SILHOUETTE') || 'exact cut and tailoring shown in the reference image',
          colorPalette: pick('COLORS') || 'exact original colors shown in the reference image',
          fabricTexture: pick('FABRIC') || 'authentic fabric weave and finish from the reference image',
          hasPerson,
          personDescription: hasPerson ? modelRaw : '',
          exactText: isNone(textRaw) ? '' : textRaw,
          graphicDetails: isNone(graphicRaw) ? '' : graphicRaw,
        };

        garmentDescCache.set(imageUrl, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
        return result;
      }
    }
  } catch (err) {
    console.warn('[Vision] Garment DNA analysis failed, using fallback:', err);
  }

  return {
    garmentType: 'fashion piece',
    silhouette: 'exact silhouette, cut, neckline, sleeves, and seams shown in the reference photo',
    colorPalette: 'exact original colors shown in the reference photo',
    fabricTexture: 'authentic material weave and finish from the reference photo',
    hasPerson: false,
    personDescription: '',
    exactText: '',
    graphicDetails: '',
  };
}

async function prepareImageForEdits(imageUrl: string): Promise<{ buffer: Buffer; mimeType: string }> {
  let rawBuf: Buffer;
  let rawMime = 'image/png';

  if (imageUrl.startsWith('data:')) {
    const matches = imageUrl.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    if (matches) {
      rawMime = matches[1] || 'image/png';
      rawBuf = Buffer.from(matches[2], 'base64');
    } else {
      rawBuf = Buffer.from(imageUrl.replace(/^data:[^;]+;base64,/, ''), 'base64');
    }
  } else {
    let parsed: URL;
    try {
      parsed = new URL(imageUrl);
    } catch {
      throw new Error('Invalid image URL');
    }
    const host = parsed.hostname.toLowerCase();
    const isBlockedHost =
      parsed.protocol !== 'https:' ||
      host === 'localhost' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
    if (isBlockedHost) {
      throw new Error('Disallowed image URL host or protocol');
    }
    const res = await fetch(parsed.toString(), { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`Could not download image (HTTP ${res.status})`);
    rawBuf = Buffer.from(await res.arrayBuffer());
    const ct = res.headers.get('content-type');
    if (ct) rawMime = ct.split(';')[0].trim();
  }

  try {
    let pipeline = sharp(rawBuf);
    const meta = await pipeline.metadata();
    if (meta.width && meta.height && (meta.width > 1536 || meta.height > 1536)) {
      pipeline = pipeline.resize({
        width: 1536,
        height: 1536,
        fit: 'inside',
        withoutEnlargement: true,
      });
    }
    const pngBuf = await pipeline.png({ compressionLevel: 6, adaptiveFiltering: true }).toBuffer();
    return { buffer: pngBuf, mimeType: 'image/png' };
  } catch (sharpErr) {
    console.warn('[AI Product Transform] sharp normalization fallback:', sharpErr);
    return { buffer: rawBuf, mimeType: rawMime };
  }
}

async function finalizeAndUploadImage(
  item: { url?: string; b64_json?: string },
  userId: string
): Promise<string> {
  if (item.b64_json) {
    let buf = Buffer.from(item.b64_json, 'base64');
    try {
      buf = await sharp(buf)
        .sharpen({ sigma: 0.9, m1: 0.5, m2: 2.2 })
        .png({ compressionLevel: 6 })
        .toBuffer();
    } catch (sharpErr) {
      console.warn('[Post-process Sharpening Warning]', sharpErr);
    }

    let publicUrl = `data:image/png;base64,${buf.toString('base64')}`;
    if (supabaseAdmin) {
      try {
        const storagePath = `ai-transforms/${userId}/${Date.now()}.png`;
        const { error: upErr } = await supabaseAdmin.storage
          .from('images')
          .upload(storagePath, buf, { contentType: 'image/png', upsert: true });
        if (!upErr) {
          const { data: pd } = supabaseAdmin.storage.from('images').getPublicUrl(storagePath);
          if (pd?.publicUrl) publicUrl = pd.publicUrl;
        }
      } catch (storageErr) {
        console.warn('[Supabase Upload Warning]', storageErr);
      }
    }
    return publicUrl;
  }
  return item.url || '';
}

async function runOpenAIImageEdit(
  imageUrl: string,
  prompt: string,
  tier: 'exclusive' | 'pro',
  size: '1024x1024' | '1024x1536' | '1536x1024',
  apiKey: string,
  userId: string
): Promise<{ imageUrl: string; engineUsed: string; error?: string }> {
  const cleanKey = apiKey.trim();
  const { buffer: imgBuf, mimeType } = await prepareImageForEdits(imageUrl);
  const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';

  let lastError = 'Image generation failed';
  for (const model of MODEL_CANDIDATES()) {
    try {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array(imgBuf)], { type: mimeType });
      formData.append('image', blob, `garment-source.${ext}`);
      formData.append('prompt', prompt);
      formData.append('model', model);
      formData.append('size', size);
      formData.append('quality', tier === 'exclusive' ? 'high' : 'medium');
      if (model.startsWith('gpt-image')) {
        formData.append('input_fidelity', 'high');
      }

      const res = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${cleanKey}` },
        body: formData,
        signal: AbortSignal.timeout(95000),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.data?.[0]) {
        const outputUrl = await finalizeAndUploadImage(data.data[0], userId);
        if (outputUrl) {
          return {
            imageUrl: outputUrl,
            engineUsed: tier === 'exclusive' ? 'Ultra Editorial' : 'Studio Pro',
          };
        }
      }

      lastError = data?.error?.message || `OpenAI edit failed (${res.status})`;
      console.warn(`[OpenAI edit] model=${model} status=${res.status}:`, lastError);
      // Only fall back to next model if the model itself is unavailable/invalid
      if (res.status !== 400 && res.status !== 404) break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error';
      console.warn(`[OpenAI edit] model=${model} exception:`, lastError);
    }
  }

  return { imageUrl: '', engineUsed: 'OpenAI', error: lastError };
}

async function runOpenAITextGeneration(
  prompt: string,
  tier: 'exclusive' | 'pro',
  size: '1024x1024' | '1024x1536' | '1536x1024',
  apiKey: string,
  userId: string
): Promise<{ imageUrl: string; engineUsed: string; error?: string }> {
  const cleanKey = apiKey.trim();

  let lastError = 'Image generation failed';
  for (const model of MODEL_CANDIDATES()) {
    try {
      const res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
        },
        body: JSON.stringify({
          model,
          prompt,
          size,
          quality: tier === 'exclusive' ? 'high' : 'medium',
          n: 1,
        }),
        signal: AbortSignal.timeout(95000),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.data?.[0]) {
        const outputUrl = await finalizeAndUploadImage(data.data[0], userId);
        if (outputUrl) {
          return {
            imageUrl: outputUrl,
            engineUsed: tier === 'exclusive' ? 'Ultra Editorial' : 'Studio Pro',
          };
        }
      }

      lastError = data?.error?.message || `OpenAI generation failed (${res.status})`;
      console.warn(`[OpenAI generate] model=${model} status=${res.status}:`, lastError);
      if (res.status !== 400 && res.status !== 404) break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error';
      console.warn(`[OpenAI generate] model=${model} exception:`, lastError);
    }
  }

  return { imageUrl: '', engineUsed: 'OpenAI', error: lastError };
}

function buildBackgroundDirective(targetBackground: string, hasReference: boolean): string {
  const bgKey = (targetBackground || '').toLowerCase().trim();
  const isCutout = bgKey === 'cutout' || bgKey === 'transparent' || bgKey.includes('cutout') || bgKey.includes('isolated');
  const keepOriginalBg = !bgKey || ['original', 'keep original', 'none'].includes(bgKey);

  if (keepOriginalBg && !isCutout) {
    return hasReference
      ? 'ENVIRONMENT: Preserve the original background and scene naturally, upgrading lighting to crisp commercial studio clarity.'
      : 'ENVIRONMENT: Clean, refined luxury fashion studio backdrop with soft architectural depth and diffused editorial lighting.';
  }
  if (isCutout) {
    return 'ENVIRONMENT: Pure seamless solid white cyclorama e-commerce studio backdrop with a soft, natural contact shadow underneath.';
  }
  if (bgKey.includes('ivory') || bgKey.includes('warm')) {
    return 'ENVIRONMENT: Warm ivory seamless plaster studio cyclorama with soft diffused natural window light and gentle editorial shadows.';
  }
  if (bgKey.includes('cyclorama') || bgKey.includes('white')) {
    return 'ENVIRONMENT: Commercial photography studio with seamless neutral white cyclorama backdrop, softbox lighting, and crisp natural shadows.';
  }
  if (bgKey.includes('boutique') || bgKey.includes('lagos')) {
    return 'ENVIRONMENT: Opulent modern luxury fashion boutique interior with travertine marble floors, warm architectural arches, and ambient gallery spotlighting.';
  }
  if (bgKey.includes('beach') || bgKey.includes('sunset')) {
    return 'ENVIRONMENT: Sunlit coastal beach at golden hour with warm sunset rim lighting, soft ocean bokeh, and natural breeze.';
  }
  if (bgKey.includes('street') || bgKey.includes('accra') || bgKey.includes('city')) {
    return 'ENVIRONMENT: Sunlit contemporary urban fashion street editorial setting with clean modernist architecture and natural depth-of-field bokeh.';
  }
  if (bgKey.includes('gallery')) {
    return 'ENVIRONMENT: Contemporary minimalist art gallery interior with tall concrete-and-plaster walls, warm sculptural sunlight, and refined shadows.';
  }
  if (bgKey.includes('garden') || bgKey.includes('botanical')) {
    return 'ENVIRONMENT: Lush sunlit Mediterranean botanical courtyard with stone arches, warm dappled daylight, and editorial greenery.';
  }
  if (bgKey.includes('runway')) {
    return 'ENVIRONMENT: High-fashion Paris runway catwalk with dramatic overhead studio beams, sleek dark depth, and front-row bokeh.';
  }
  return `ENVIRONMENT: ${targetBackground} with magazine-grade natural lighting and authentic shadows.`;
}

function buildModelSubjectDirective(
  presentationMode: string,
  modelEthnicity: string,
  modelPose: string,
  modelBuild: string,
  rawModelDirective: string,
  preservePerson: boolean,
  hasReference: boolean
): string {
  const mode = (presentationMode || '').toLowerCase();
  const isProductOnly = ['shirt_only', 'ghost', 'product_only'].includes(mode);
  const isFromPhoto = mode === 'from_photo' || (mode === 'original' && preservePerson);
  const isModelMode = ['imagined', 'female', 'male', 'model', 'couple'].includes(mode);

  if (isProductOnly) {
    return 'SUBJECT PRESENTATION: Strictly product-only presentation. Do NOT include any human model, face, hands, skin, or body parts. Show ONLY the garment cleanly on an invisible 3D ghost mannequin or crisp commercial flat-lay with pristine tailoring.';
  }

  if (isFromPhoto && hasReference) {
    return 'SUBJECT PRESENTATION: Keep the EXACT same person from the source photo — preserve their identical face, skin tone, hair, expression, and body proportions without swapping or altering their identity.';
  }

  if (isModelMode) {
    const ethnicityPhrase = ETHNICITY_MAP[modelEthnicity.toLowerCase()] || 'stylish fashion model';
    const buildPhrase = BUILD_MAP[modelBuild.toLowerCase()] || '';
    const posePhrase = POSE_MAP[modelPose.toLowerCase()] || POSE_MAP.three_quarter;

    const subjectDesc =
      mode === 'couple'
        ? `an editorial duo (female and male) of ${ethnicityPhrase}s`
        : mode === 'male'
        ? `a confident ${buildPhrase ? buildPhrase + ' ' : ''}male ${ethnicityPhrase}`
        : `a confident ${buildPhrase ? buildPhrase + ' ' : ''}female ${ethnicityPhrase}`;

    const customModelAdd =
      rawModelDirective && rawModelDirective !== 'none' ? ` (${rawModelDirective})` : '';

    return `SUBJECT PRESENTATION: Feature ${subjectDesc}${customModelAdd} in a ${posePhrase}. Natural realistic skin texture, authentic hair, expressive runway composure, realistic anatomical proportions, and lifelike garment fit & drape.`;
  }

  return hasReference
    ? 'SUBJECT PRESENTATION: Follow the user creative direction faithfully while keeping the presentation authentic and magazine-grade.'
    : 'SUBJECT PRESENTATION: High-fashion editorial photography following the user prompt faithfully with lifelike realism.';
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      imageUrl = '',
      productId = '',
      studioMode = 'looks',
      brandAssetType = 'logo',
      brandName = '',
      brandStyle = 'minimalist',
      targetColor = 'none',
      targetBackground = 'none',
      stylePreset = '',
      customInstruction = '',
      prompt: rawPrompt = '',
      presentationMode = 'auto',
      modelDirective: rawModelDirective = 'none',
      modelEthnicity = 'any',
      modelPose = 'three_quarter',
      modelBuild = 'standard',
      provider = 'pro',
      outputFormat = 'portrait',
      customApiKey = '',
      garmentText = '',
      preservePerson = false,
      preservePrint = true,
      preserveShirtDesign = true,
    } = body;

    const userPrompt = String(customInstruction || rawPrompt || '').trim();
    const hasReferenceImage = Boolean(typeof imageUrl === 'string' && imageUrl.trim());

    if (!hasReferenceImage && !userPrompt) {
      return NextResponse.json(
        { error: 'Describe the fashion image you want to create, or attach a garment photo.' },
        { status: 400 }
      );
    }

    // Optional DB product metadata enrichment
    let dbProduct: {
      id: string;
      name: string;
      description: string | null;
      material: string | null;
      colors: string[];
    } | null = null;

    if (productId || hasReferenceImage) {
      try {
        if (productId) {
          dbProduct = await prisma.product.findUnique({
            where: { id: productId },
            select: { id: true, name: true, description: true, material: true, colors: true },
          });
        } else if (hasReferenceImage && imageUrl.startsWith('http')) {
          dbProduct = await prisma.product.findFirst({
            where: { images: { has: imageUrl }, isDeleted: false },
            select: { id: true, name: true, description: true, material: true, colors: true },
          });
        }
      } catch (dbErr) {
        console.warn('[product-transform] DB lookup error:', dbErr);
      }
    }

    if (body.batch && !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
      const ownProduct = await prisma.product.findFirst({
        where: { id: productId, professionalId: user.id, isDeleted: false },
        select: { images: true },
      });
      if (!ownProduct?.images.includes(imageUrl)) {
        return NextResponse.json({ error: 'Choose a photo from your own catalog.' }, { status: 403 });
      }
    }

    if (!['pro', 'exclusive', 'dalle3'].includes(provider)) {
      return NextResponse.json({ error: 'Select a valid Studio generation tier.' }, { status: 400 });
    }

    const isExclusiveEngine = provider === 'exclusive';
    const creditsRequired = isExclusiveEngine ? 4 : 1;
    const size =
      outputFormat === 'portrait'
        ? '1024x1536'
        : outputFormat === 'landscape'
        ? '1536x1024'
        : '1024x1024';

    const openaiKey = customApiKey || process.env.OPENAI_API_KEY;
    if (!openaiKey) {
      return NextResponse.json({ error: 'OpenAI image engine is not configured.' }, { status: 503 });
    }

    return await withAllowance(
      'photos',
      async () => {
        const bgDirective = buildBackgroundDirective(targetBackground, hasReferenceImage);
        const subjectDirective = buildModelSubjectDirective(
          presentationMode,
          modelEthnicity,
          modelPose,
          modelBuild,
          rawModelDirective,
          preservePerson,
          hasReferenceImage
        );

        const isStyleChanged =
          stylePreset && !['none', 'no preset', ''].includes(stylePreset.toLowerCase());
        const styleDirective = isStyleChanged
          ? `AESTHETIC DIRECTION: ${stylePreset} high-fashion editorial styling.`
          : '';

        let result: { imageUrl: string; engineUsed: string; error?: string };

        if (studioMode === 'brand') {
          // === BRAND STUDIO MODE: LOGOS, FLYERS, POSTERS, LABELS & PACKAGING ===
          let effectiveBrandName = String(brandName || '').trim();
          let studioSpecialization = '';
          if (!effectiveBrandName) {
            try {
              const prof = await prisma.professionalProfile.findUnique({
                where: { userId: user.id },
                select: { businessName: true, specialization: { select: { name: true } } },
              });
              if (prof?.businessName) effectiveBrandName = prof.businessName;
              if (prof?.specialization?.name) studioSpecialization = prof.specialization.name;
            } catch {
              // ignore lookup failure
            }
          }

          const assetDirections: Record<string, string> = {
            logo: 'ASSET TYPE — FASHION BRAND LOGO: Create a centered, iconic, scalable fashion house logo mark and clean wordmark on a pure solid flat studio background (no cluttered desk or room mockup). Crisp vector-grade geometry, balanced kerning, generous surrounding margin, zero extra filler text.',
            flyer: 'ASSET TYPE — FASHION CAMPAIGN FLYER: Design a print-ready commercial fashion campaign flyer with strong editorial hierarchy, clean grid alignment, generous breathing room for crisp typography, and modern luxury retail art direction.',
            poster: 'ASSET TYPE — EDITORIAL COLLECTION POSTER: Design a high-fashion lookbook poster with striking visual composition, refined magazine-cover typography placed in clean negative space (never obscuring key garment details), and luxury print finish.',
            label: 'ASSET TYPE — WOVEN GARMENT LABEL & HANG TAG: Macro studio product photograph of a luxury woven satin neck label and heavyweight textured cotton cardstock hang tag stitched cleanly onto tailored fabric, featuring crisp woven/embossed brand lettering.',
            social: 'ASSET TYPE — SOCIAL CAMPAIGN BANNER: Sleek high-converting horizontal fashion brand banner with clean focal balance, bold contemporary typography, and spacious visual layout optimized for web & social headers.',
            packaging: 'ASSET TYPE — LUXURY BOUTIQUE PACKAGING: Studio product photograph of coordinated matte boutique shopping bag, ribboned rigid apparel gift box, and tissue paper on a seamless studio surface, cleanly debossed/printed with the brand mark.',
          };

          const styleDirections: Record<string, string> = {
            minimalist: 'AESTHETIC: Swiss minimalist luxury — restrained monochrome & warm ivory palette, precision spacing, timeless modern serif or geometric sans typography.',
            luxury_gold: 'AESTHETIC: Haute couture opulence — subtle brushed metallic gold foil detailing against deep obsidian black or warm ivory, refined high-contrast editorial serif lettering.',
            afro_modern: 'AESTHETIC: Contemporary African luxury fashion — refined modern geometric heritage accents, rich emerald/terracotta/gold touches, bold confident editorial typography.',
            streetwear: 'AESTHETIC: Contemporary streetwear drop — sharp high-contrast graphic attitude, structured bold grotesk typography, crisp urban editorial edge.',
            editorial: 'AESTHETIC: Classic Parisian fashion house — timeless Didone high-contrast serif typography, magazine-grade negative space, understated elegance.',
          };

          const brandLine = effectiveBrandName
            ? `EXACT BRAND NAME SPELLING: Render the brand name "${effectiveBrandName}" with 100% letter-for-letter accuracy (zero typos, zero duplicated or garbled letters)${
                studioSpecialization ? ` for a ${studioSpecialization} fashion brand` : ''
              }.`
            : 'Keep any typography clean, minimal, and 100% accurately spelled.';
          const assetLine = assetDirections[String(brandAssetType).toLowerCase()] || assetDirections.logo;
          const aestheticLine = styleDirections[String(brandStyle).toLowerCase()] || styleDirections.minimalist;

          if (hasReferenceImage) {
            const vision = await analyzeGarmentForEdit(imageUrl, openaiKey);
            const brandEditPrompt = [
              `Luxury fashion brand campaign & graphic design featuring the exact garment/mark from the reference image.`,
              `REFERENCE GARMENT LOCK (99% FIDELITY): Preserve the exact ${vision.garmentType} (${vision.silhouette}; colors: ${vision.colorPalette}; texture: ${vision.fabricTexture}) identically as the visual centerpiece — do NOT recut, recolor, or alter it.`,
              vision.exactText ? `Preserve existing garment lettering "${vision.exactText}" accurately.` : '',
              vision.graphicDetails ? `Preserve existing garment prints/embroidery (${vision.graphicDetails}) sharply.` : '',
              assetLine,
              aestheticLine,
              brandLine,
              userPrompt ? `CREATIVE BRIEF: ${userPrompt}.` : '',
              `QUALITY MANDATE: Razor-sharp typography with zero misspelled or distorted characters, clean visual hierarchy, typography placed cleanly in negative space, zero watermarks, agency-grade commercial polish.`,
            ]
              .filter(Boolean)
              .join('\n');

            result = await runOpenAIImageEdit(
              imageUrl,
              brandEditPrompt,
              isExclusiveEngine ? 'exclusive' : 'pro',
              size,
              openaiKey,
              user.id
            );
          } else {
            const brandGenPrompt = [
              `Agency-grade luxury fashion brand identity & graphic design.`,
              assetLine,
              aestheticLine,
              brandLine,
              userPrompt ? `CREATIVE BRIEF: ${userPrompt}.` : '',
              `QUALITY MANDATE: Crisp vector-sharp edges, 100% accurately spelled and legible typography, balanced luxury layout, zero random gibberish text, zero watermarks.`,
            ]
              .filter(Boolean)
              .join('\n');

            result = await runOpenAITextGeneration(
              brandGenPrompt,
              isExclusiveEngine ? 'exclusive' : 'pro',
              size,
              openaiKey,
              user.id
            );
          }
        } else if (hasReferenceImage) {
          // === MODE A: 99% FIDELITY GARMENT-LOCKED EDIT ===
          const vision = await analyzeGarmentForEdit(imageUrl, openaiKey);

          const isColorChanged =
            targetColor &&
            !['no color change', 'none', 'keep original', ''].includes(targetColor.toLowerCase());

          const prodLabel = dbProduct?.name
            ? `"${dbProduct.name}" (${vision.garmentType})`
            : vision.garmentType;
          const prodMat = dbProduct?.material
            ? `${dbProduct.material} — ${vision.fabricTexture}`
            : vision.fabricTexture;

          const garmentLockParts = [
            `GARMENT IDENTITY LOCK (99% EXACT FIDELITY): The featured item is ${prodLabel}.`,
            preserveShirtDesign && !isStyleChanged
              ? `Keep the EXACT silhouette, cut, neckline, straps/sleeves, hemline length, pleats, seams, hardware, and construction from the reference image: ${vision.silhouette}. Do NOT redesign, recut, shorten, lengthen, or invent new structural details.`
              : '',
            `FABRIC & TEXTURE: Reproduce the exact material finish (${prodMat}) with authentic drape and micro-weave detail.`,
            isColorChanged
              ? `COLOR EDIT: Recolor ONLY the base fabric to ${targetColor} while preserving every print, trim, and embroidery detail in its original color.`
              : `EXACT COLOR LOCK: Maintain the exact authentic garment colors (${vision.colorPalette}${
                  dbProduct?.colors?.length ? `; catalog shades: ${dbProduct.colors.join(', ')}` : ''
                }) with zero unwanted hue shift or tinting.`,
            preservePrint && (garmentText?.trim() || vision.exactText)
              ? `EXACT TYPOGRAPHY: Preserve the exact lettering "${
                  garmentText?.trim() || vision.exactText
                }" with 100% accurate spelling, font weight, color, and placement.`
              : '',
            preservePrint && vision.graphicDetails
              ? `EXACT PRINTS & PATTERNS: Preserve every pattern, print, motif, logo, and embroidery (${vision.graphicDetails}) identically in scale, position, and sharpness.`
              : '',
          ].filter(Boolean);

          const editPrompt = [
            `Luxury commercial fashion editorial photograph using the exact garment from the reference image.`,
            ...garmentLockParts,
            subjectDirective,
            bgDirective,
            styleDirective,
            userPrompt ? `USER CREATIVE DIRECTION: ${userPrompt}.` : '',
            `PHOTOGRAPHY QUALITY: Shot on medium-format digital camera, 85mm f/2.0 lens, razor-sharp focus on fabric weave and garment details, authentic studio/natural lighting, realistic skin pores and hair, zero AI plastic sheen, zero artifacts, magazine-ready commercial photography.`,
          ]
            .filter(Boolean)
            .join('\n');

          result = await runOpenAIImageEdit(
            imageUrl,
            editPrompt,
            isExclusiveEngine ? 'exclusive' : 'pro',
            size,
            openaiKey,
            user.id
          );
        } else {
          // === MODE B: FREE-FORM GEMINI/GPT-STYLE FASHION GENERATION ===
          const genPrompt = [
            `Ultra-realistic luxury fashion photography.`,
            `CREATIVE BRIEF: ${userPrompt}.`,
            presentationMode && presentationMode !== 'auto' ? subjectDirective : '',
            targetBackground && targetBackground !== 'none' && targetBackground !== 'original'
              ? bgDirective
              : '',
            styleDirective,
            `PHOTOGRAPHY QUALITY: Editorial lookbook photography shot on 85mm f/2.0 prime lens, tactile realistic fabric weave, natural skin texture, accurate human anatomy and hands, dramatic yet authentic commercial lighting, crisp detail, zero watermarks, zero distorted text.`,
          ]
            .filter(Boolean)
            .join('\n');

          result = await runOpenAITextGeneration(
            genPrompt,
            isExclusiveEngine ? 'exclusive' : 'pro',
            size,
            openaiKey,
            user.id
          );
        }

        if (!result.imageUrl) {
          return NextResponse.json(
            { error: result.error || 'Could not generate this image. No credits were deducted.' },
            { status: 502 }
          );
        }

        return NextResponse.json({
          success: true,
          mode: hasReferenceImage ? 'edit' : 'generate',
          transformedImageUrl: result.imageUrl,
          originalImageUrl: hasReferenceImage ? imageUrl : null,
          targetColor,
          stylePreset,
          targetBackground,
          customInstruction: userPrompt,
          remainingCredits: ['ADMIN', 'SUPER_ADMIN'].includes(user.role)
            ? undefined
            : (await sellerUsage(user.id)).aiCreditsBalance,
          isFreeEngine: false,
          providerUsed: result.engineUsed,
        });
      },
      creditsRequired,
      body.batch ? 'Ultra' : undefined
    );
  } catch (error: unknown) {
    console.error('[AI Product Transform Error]', error);
    const errObj = error as { message?: string };
    return NextResponse.json(
      { error: errObj?.message || 'Failed to generate fashion image' },
      { status: 500 }
    );
  }
}
