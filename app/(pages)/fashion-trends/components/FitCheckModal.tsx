"use client";
import { useLoadingOverlay } from '@/app/components/LoadingOverlay';
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export interface FitCheckOutfit {
  id: string;
  title: string;
  imageUrl: string;
  description?: string | null;
  tags?: string[];
  eventName?: string;
  price?: number | null;
  currency?: string;
}

interface FitCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  outfit: FitCheckOutfit | null;
}


async function compressImageInBrowser(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (event) => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        const maxDim = 1280;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.92);
        resolve(compressedDataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}


function FittingRoom({ outfit }: { outfit: FitCheckOutfit }) {
  const [photo, setPhoto] = useState("");
  const [detail, setDetail] = useState("standard");
  const [scene, setScene] = useState("original");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [preparing, setPreparing] = useState(false);
  useLoadingOverlay(preparing)
  const [generating, setGenerating] = useState(false);
  useLoadingOverlay(generating)
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function choosePhoto(file?: File) {
    if (!file) return;
    setError("");
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP smaller than 15 MB.");
      return;
    }
    setPreparing(true);
    try {
      setPhoto(await compressImageInBrowser(file));
      setResult("");
    } catch {
      setError("This photo could not be opened. Try another image.");
    } finally {
      setPreparing(false);
    }
  }

  async function generate() {
    if (!photo || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setGenerating(true);
    setError("");
    try {
      const response = await fetch("/api/ai/fit-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ humanImageUrl: photo, outfitId: outfit.id, detail, scene }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || !data.fitCheckImageUrl) throw new Error(data.error || "Please try again.");
      setResult(data.fitCheckImageUrl);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Try-on failed. Try again.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setGenerating(false);
    }
  }

  return <>
    <div className="grid grid-cols-2 gap-3">
      {[[result ? "Original photo" : outfit.title, result ? photo : outfit.imageUrl],
        [result ? "Your try-on" : "Your full-body photo", result || photo]].map(([label, image], index) =>
        <figure key={index} className="min-w-0 bg-white p-2 shadow-sm">
          <div className="relative h-[clamp(128px,32dvh,280px)] overflow-hidden rounded-sm bg-[#f4f0ea]">
            {image ? <Image src={image} alt={label} fill unoptimized sizes="50vw" className="object-contain"/> :
              <button type="button" disabled={preparing} onClick={() => fileInput.current?.click()}
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-[#b499a5] p-2 text-center text-sm font-medium text-[#663e52] focus-visible:ring-2 focus-visible:ring-inset">
                <span aria-hidden="true" className="text-2xl font-light">+</span>
                {preparing ? "Preparing photo…" : "Add full-body photo"}
              </button>}
          </div><figcaption className="break-words pt-2 text-xs leading-snug text-stone-700">{index === 0 && !result ? "Selected outfit" : label}</figcaption>
        </figure>
      )}
    </div>
    {result ? <div className="flex flex-wrap items-center justify-between gap-2">
      <button className="underline" onClick={() => setResult("")}>Back to outfit</button>
      <a href={result} download="my-try-on.png" className="rounded-full bg-stone-900 px-5 py-3 text-sm text-white">Save preview</a>
    </div> : <>
      <input ref={fileInput} hidden type="file" accept="image/jpeg,image/png,image/webp" disabled={preparing || generating}
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; void choosePhoto(file); }}/>
      {photo && <button type="button" className="justify-self-end text-xs underline" disabled={preparing || generating}
        onClick={() => fileInput.current?.click()}>Change photo</button>}
      <fieldset disabled={generating} className="grid grid-cols-2 gap-3 text-xs">
        <legend className="sr-only">Try-on options</legend>
        <label>Image detail
          <select className="mt-1 block w-full rounded border bg-white p-2" value={detail} onChange={e => setDetail(e.target.value)}>
            <option value="standard">Everyday preview</option><option value="detailed">Detailed fabric study</option>
          </select>
        </label>
        <label>Setting
          <select className="mt-1 block w-full rounded border bg-white p-2" value={scene} onChange={e => setScene(e.target.value)}>
            <option value="original">My photo’s setting</option><option value="studio">Studio light</option><option value="daylight">Outdoor daylight</option>
          </select>
        </label>
      </fieldset>
      <p className="text-xs text-stone-600">Generating sends your photo and the selected outfit for image processing. The preview shows styling; use the seller’s measurements to choose a size.</p>
      <button onClick={generate} disabled={!photo || preparing || generating} className="rounded-full bg-[#562e40] px-5 py-3 text-sm text-white disabled:opacity-50">
        {preparing ? "Preparing photo…" : generating ? "Creating your try-on…" : "Generate my try-on"}
      </button>
    </>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </>;
}

export default function FitCheckModal({ isOpen, onClose, outfit }: FitCheckModalProps) {
  return <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[calc(100dvh-24px)] w-[calc(100%_-_24px)] gap-3 overflow-y-auto overscroll-contain p-4 sm:p-5 bg-[#fcf9f3] sm:max-w-xl">
      <DialogTitle className="pr-6 font-serif text-3xl">Try On Studio</DialogTitle>
      <DialogDescription>Choose a well-lit photo facing the camera with your head and shoes in frame.</DialogDescription>
      {isOpen && outfit && <FittingRoom key={outfit.id} outfit={outfit}/>}
    </DialogContent>
  </Dialog>;
}
