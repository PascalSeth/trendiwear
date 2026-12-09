import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { mapErrorToResponse } from "@/lib/api-utils";
import sharp from "sharp";

interface VisionAnatomyInfo {
  userIdentity: {
    skinTone: string;
    facialFeatures: string;
    hair: string;
    genderPresentation: string;
  };
  referenceScene: {
    background: string;
    lighting: string;
    pose: string;
    garment: string;
  };
  stylistVerdict: {
    fitScore: number;
    skinToneSynergy: string;
    silhouetteDrape: string;
    stylistAdvice: string;
  };
}

/**
 * Normalizes any image (base64 data URL or external URL) into a sharp,
 * optimized PNG buffer strictly constrained to optimal dimensions.
 * Corrects EXIF orientation so mobile portraits are never upside-down or sideways.
 */
async function prepareImageBuffer(imageUrl: string): Promise<{ buffer: Buffer; mimeType: string }> {
  let rawBuf: Buffer;
  let rawMime = "image/png";

  if (imageUrl.startsWith("data:")) {
    const matches = imageUrl.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    if (matches) {
      rawMime = matches[1] || "image/png";
      rawBuf = Buffer.from(matches[2], "base64");
    } else {
      rawBuf = Buffer.from(imageUrl.replace(/^data:[^;]+;base64,/, ""), "base64");
    }
  } else {
    const res = await fetch(imageUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      },
    });
    if (!res.ok) throw new Error(`Could not download image (HTTP ${res.status})`);
    const arrayBuffer = await res.arrayBuffer();
    rawBuf = Buffer.from(arrayBuffer);
    const ct = res.headers.get("content-type");
    if (ct) rawMime = ct.split(";")[0].trim();
  }

  try {
    // .rotate() normalizes EXIF orientation automatically (prevents disoriented/sideways faces)
    let pipeline = sharp(rawBuf).rotate();
    const meta = await pipeline.metadata();

    // Scale down if larger than 1280px to optimize OpenAI upload latency and stay well within memory limits
    if (meta.width && meta.height && (meta.width > 1280 || meta.height > 1280)) {
      pipeline = pipeline.resize({
        width: 1280,
        height: 1280,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    const pngBuf = await pipeline
      .png({ compressionLevel: 6, adaptiveFiltering: true })
      .toBuffer();
    return { buffer: pngBuf, mimeType: "image/png" };
  } catch (sharpErr) {
    console.warn("[Fit Check] sharp normalization fallback:", sharpErr);
    return { buffer: rawBuf, mimeType: rawMime };
  }
}

/**
 * Deep computer vision biometric & haute couture forensic analysis with GPT-4o-mini:
 * Inspects both the user's authentic photograph (Image 1) and the reference lookbook photoshoot (Image 2)
 * using direct base64 buffers to forensically extract:
 * 1. Exact background setting, architecture, floor, walls, scenery, depth of field
 * 2. Exact dress environment, lighting angle, mood, shadows, color temperature
 * 3. Exact garment breakdown, fabrics, cuts, colors, footwear, accessories
 * 4. User biometrics: skin tone, facial features, hair structure
 */
async function analyzePersonAndGarment(
  humanBuffer: Buffer,
  outfitBuffer: Buffer | null,
  outfitTitle: string,
  outfitDescription: string,
  outfitTags: string[],
  apiKey: string
): Promise<VisionAnatomyInfo> {
  try {
    type VisionContentPart =
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string; detail?: string } };
    type VisionMessage =
      | { role: "system"; content: string }
      | { role: "user"; content: VisionContentPart[] };

    const visionMessages: VisionMessage[] = [
      {
        role: "system",
        content: `You are an elite haute-couture fashion director and forensic visual analyst.
You are comparing Image 1 (USER'S REAL PHOTO) and Image 2 (REFERENCE LOOKBOOK PHOTOSHOOT: "${outfitTitle}").
You MUST forensically dissect Image 2 with extreme precision so that the generated fit check photograph perfectly replicates Image 2's exact background and dress environment:

1. Exact Background & Scene Setting (CRITICAL):
Forensically describe every single visual element of Image 2's background in full photographic detail:
- Location type, architecture, building materials, walls, windows, doors, indoor vs outdoor
- Floor / ground surface (e.g. polished marble, wooden floorboards, outdoor basketball court with painted lines, concrete sidewalk, asphalt street, lawn, stone patio)
- Background scenery, horizon, greenery, sky, streets, skyline, vehicles, furniture, or props
- Spatial perspective, depth of field, blur/sharpness of background

2. Exact Dress Environment & Atmosphere (CRITICAL):
Forensically describe the lighting and environmental atmosphere of Image 2:
- Scene ambiance and time of day (e.g. golden hour sunbeams, direct noon daylight, high-key studio flash, moody neon-lit street, soft overcast daylight)
- Key light direction (left, right, top, front, backlight), fill light, and rim highlights
- Quality of shadows (hard-edged direct shadows vs soft ambient shadows)
- Color temperature (warm amber/golden, cool cinematic blue, crisp neutral daylight)
- Specular highlights and reflections on skin and fabric

3. Exact Garment & Styling Details:
Describe every clothing item, fabric, and accessory worn in Image 2:
- Garment pieces (e.g. cropped hoodie, track jacket, blazer, oversized coat, tee, cargo trousers, pleated skirt, evening gown)
- Precise colors, color blocks, patterns, prints, graphics, embroidery
- Fabric materials, weaves, and textures (e.g. heavyweight cotton fleece, raw denim, satin silk, shearling, ribbed knit, leather)
- Tailoring details: collar/neckline, lapels, sleeves, cuffs, pockets, zippers, buttons, seams, hems
- Footwear (boots, sneakers, loafers, heels) and accessories (jewelry, belts, bags, eyewear, hats)

4. Exact Body Pose & Camera Framing:
Describe the subject's exact pose and camera angle in Image 2:
- Head tilt, gaze direction, torso rotation, arm and hand placement, leg stance
- Camera shot framing: full-body, three-quarters, knee-up, eye-level, low-angle

5. User Biometric Identity (from Image 1):
- Exact skin complexion, melanin depth, and undertone (warm golden, deep bronze, olive, fair porcelain, etc.)
- Exact eye shape, iris color, nose bridge/contour, lip shape, cheekbones, jawline
- Exact hairstyle, hair texture, length, hairline, and color

Return strictly JSON matching this structure:
{
  "exactBackground": "Photographic breakdown of Image 2 background...",
  "exactDressEnvironment": "Photographic breakdown of Image 2 lighting, atmosphere, and dress environment...",
  "exactGarment": "Haute couture breakdown of Image 2 clothing, fabrics, footwear, accessories...",
  "exactPose": "Exact stance, body orientation, and camera framing...",
  "userIdentity": {
    "skinTone": "Detailed skin tone and undertone",
    "facialFeatures": "Detailed facial features",
    "hair": "Detailed hair style",
    "genderPresentation": "male, female, or neutral"
  },
  "stylistVerdict": {
    "fitScore": 98,
    "skinToneSynergy": "Why this garment's palette flatters their specific skin tone and complexion",
    "silhouetteDrape": "How the tailoring cut and drape conforms to their posture and physique",
    "stylistAdvice": "Pro tips for accessorizing, footwear, or occasions"
  }
}`
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Image 1 is the UPLOADED USER's photo. Image 2 is the REFERENCE LOOKBOOK PHOTOSHOOT ("${outfitTitle}": ${outfitDescription || outfitTags.join(", ")}). Dissect the background, dress environment, and garment of Image 2 with forensic fidelity.`
          },
          {
            type: "image_url",
            image_url: { url: `data:image/png;base64,${humanBuffer.toString("base64")}`, detail: "high" }
          }
        ]
      }
    ];

    if (outfitBuffer) {
      const userContent = visionMessages[1].content as VisionContentPart[];
      userContent.push({
        type: "image_url",
        image_url: { url: `data:image/png;base64,${outfitBuffer.toString("base64")}`, detail: "high" }
      });
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: visionMessages,
        response_format: { type: "json_object" },
        max_tokens: 1400,
        temperature: 0.1,
      }),
      signal: AbortSignal.timeout(35000),
    });

    if (res.ok) {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        return {
          userIdentity: {
            skinTone: parsed.userIdentity?.skinTone || parsed.userBiometrics?.skinTone || "the natural complexion in the first image",
            facialFeatures: parsed.userIdentity?.facialFeatures || parsed.userBiometrics?.facialFeatures || "Distinct facial structure and natural features",
            hair: parsed.userIdentity?.hair || parsed.userBiometrics?.hair || "Natural authentic hairstyle and texture",
            genderPresentation: parsed.userIdentity?.genderPresentation || "natural",
          },
          referenceScene: {
            background: parsed.exactBackground || parsed.referenceScene?.background || `Setting from ${outfitTitle}`,
            lighting: parsed.exactDressEnvironment || parsed.referenceScene?.lighting || "Natural ambient lighting matching the photoshoot",
            pose: parsed.exactPose || parsed.referenceScene?.pose || "Confident fashion posture matching the reference look",
            garment: parsed.exactGarment || parsed.referenceScene?.garment || `${outfitTitle}: ${outfitDescription || outfitTags.join(", ")}`,
          },
          stylistVerdict: {
            fitScore: Number(parsed.stylistVerdict?.fitScore) || 98,
            skinToneSynergy: parsed.stylistVerdict?.skinToneSynergy || "The palette creates a harmonious, luminous balance against your skin tone.",
            silhouetteDrape: parsed.stylistVerdict?.silhouetteDrape || "The tailored silhouette conforms effortlessly to your posture.",
            stylistAdvice: parsed.stylistAdvice || parsed.stylistVerdict?.stylistAdvice || "Pair with minimalist accessories and clean footwear for a confident finish.",
          },
        };
      }
    }
  } catch (err) {
    console.warn("[Fit Check Vision Warning]", err);
  }

  // Graceful deterministic fallback
  return {
    userIdentity: {
      skinTone: "the natural complexion in the first image",
      facialFeatures: "Exact facial contours, eyes, nose, lips and hairstyle",
      hair: "Natural authentic hairstyle",
      genderPresentation: "natural",
    },
    referenceScene: {
      background: outfitDescription
        ? `Photoshoot setting of ${outfitTitle}: ${outfitDescription}`
        : `Authentic photoshoot environment corresponding to ${outfitTitle}`,
      lighting: "Authentic ambient photoshoot lighting with realistic shadow interplay",
      pose: "Confident standing fashion stance matching the lookbook",
      garment: `${outfitTitle} with rich textures, authentic tailoring, and precise color palette: ${outfitTags.join(", ")}`,
    },
    stylistVerdict: {
      fitScore: 97,
      skinToneSynergy: `The color harmony of ${outfitTitle} naturally amplifies your skin's warmth and luminosity.`,
      silhouetteDrape: "The structured lines and fluid fabric drape adapt smoothly to your stance.",
      stylistAdvice: "Keep accessories understated to let the statement tailoring remain the hero of your fit check.",
    },
  };
}

async function resolveOutfit(outfitId: string) {
  if (/^unsplash_[a-zA-Z0-9_-]+$/.test(outfitId)) {
    const key = process.env.UNSPLASH_ACCESS_KEY;
    if (!key) return null;
    const id = outfitId.slice("unsplash_".length);
    const response = await fetch("https://api.unsplash.com/photos/" + encodeURIComponent(id), {
      headers: { Authorization: "Client-ID " + key },
      next: { revalidate: 3600 },
    });
    if (!response.ok) return null;
    const photo = await response.json();
    const url = new URL(photo.urls.regular);
    if (url.protocol !== "https:" || url.hostname !== "images.unsplash.com") return null;
    return { title: photo.alt_description || "Editorial look", description: photo.description || "", tags: [], outfitImageUrl: url.href };
  }
    return prisma.outfitInspiration.findFirst({
      where: { id: outfitId, isActive: true, event: { isActive: true } },
      select: { title: true, description: true, tags: true, outfitImageUrl: true },
    });
}

export async function POST(request: NextRequest) {
  try {
    await requireAuth();
    const { outfitId, humanImageUrl, detail = "standard", scene = "original" } = await request.json();
    if (typeof outfitId !== "string" || typeof humanImageUrl !== "string" ||
        !/^data:image\/(jpeg|png|webp);base64,/.test(humanImageUrl) || humanImageUrl.length > 6_000_000) {
      return NextResponse.json({ error: "Choose an outfit and a valid full-body photo." }, { status: 400 });
    }

    if (!["standard", "detailed"].includes(detail) || !["original", "studio", "daylight"].includes(scene)) {
      return NextResponse.json({ error: "Choose an available try-on detail and scene." }, { status: 400 });
    }
    const outfit = await resolveOutfit(outfitId);
    if (!outfit?.outfitImageUrl) {
      return NextResponse.json({ error: "This outfit is no longer available. Choose another look." }, { status: 404 });
    }
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "Try On Studio is temporarily unavailable." }, { status: 503 });

    const source = new URL(outfit.outfitImageUrl, process.env.NEXTAUTH_URL || request.nextUrl.origin);
    const [person, garment] = await Promise.all([
      prepareImageBuffer(humanImageUrl),
      prepareImageBuffer(source.href),
    ]);
    const vision = detail === "detailed"
      ? await analyzePersonAndGarment(person.buffer, garment.buffer, outfit.title, outfit.description || "", outfit.tags, apiKey)
      : null;
    const sceneInstruction = scene === "studio" ? "Use a neutral studio backdrop with soft light."
      : scene === "daylight" ? "Use natural daylight with a simple outdoor background."
      : "Keep the setting and natural light of the person's original photo.";
    const form = new FormData();
    for (const [image, name] of [[person, "person"], [garment, "outfit"]] as const) {
      form.append("image[]", new Blob([new Uint8Array(image.buffer)], { type: image.mimeType }), name + ".png");
    }
    const model = process.env.FIT_CHECK_IMAGE_MODEL || "gpt-image-2";
    form.append("model", model);
    form.append("quality", detail === "detailed" ? "high" : "medium");
    form.append("size", "1024x1536");
    if (["gpt-image-1", "gpt-image-1.5"].includes(model)) form.append("input_fidelity", "high");
    form.append("prompt", [
      "Create a photorealistic full-length virtual try-on. Image 1 is the person. Dress that same person in the outfit in image 2.",
      "Preserve their face, hair, complexion, body proportions and stance. Frame their whole body from head to shoes.",
      "Match the clothing, print, fabric, cut, and accessories to image 2. Use both images as the source of truth.",
      sceneInstruction,
      vision?.referenceScene.garment || outfit.title,
    ].join(" "));
    const response = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST", headers: { Authorization: "Bearer " + apiKey }, body: form, signal: AbortSignal.timeout(150000),
    });
    if (response.ok) {
      const { data } = await response.json();
      const result = data?.[0];
      const url = result?.b64_json ? "data:image/png;base64," + result.b64_json : result?.url;
      if (url) return NextResponse.json({ fitCheckImageUrl: url }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "The preview could not be generated. Please try again." }, { status: 502 });
  } catch (error) {
    const { status, message } = mapErrorToResponse(error, { route: "ai.fit-check.POST" });
    if (status === 401 || status === 403) {
      return NextResponse.json({ error: message }, { status });
    }
    return NextResponse.json({ error: "We couldn’t prepare this try-on. Check your photo and try again." }, { status: 502 });
  }
}
