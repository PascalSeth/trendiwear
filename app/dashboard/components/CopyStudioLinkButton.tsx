'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

export function CopyStudioLinkButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://trendizip.com';
    const url = `${origin}/tz/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Studio link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy link');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy /tz/${slug} link`}
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-slate-200 bg-slate-50/90 hover:bg-[#EFF6FF] hover:border-[#2563EB]/35 text-[11px] font-medium text-slate-600 hover:text-[#2563EB] transition-colors cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-600" />
          <span className="text-emerald-700 font-semibold">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span className="font-mono truncate max-w-[130px]">/tz/{slug}</span>
        </>
      )}
    </button>
  );
}
