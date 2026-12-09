'use client'
/* eslint-disable @next/next/no-img-element -- blob/data/hotlinked images of unknown size; next/image cannot optimize them */

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState } from 'react'

type Product = { id: string; name: string; images: string[] }
type Result = { product: Product; url?: string; error?: string; saved?: boolean }

export function BatchPhotos({ products, credits, refresh }: { products: Product[]; credits: number; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [results, setResults] = useState<Result[]>([])
  const [busy, setBusy] = useState(false)
  const choices = products.filter(p => p.images[0])
  async function generate() {
    if (busy || !selected.length || selected.length > credits) return
    setBusy(true)
    try {
      for (const product of choices.filter(p => selected.includes(p.id))) {
        try {
          const response = await fetch('/api/ai/product-transform', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
            productId: product.id, imageUrl: product.images[0], provider: 'pro', targetBackground: 'clean white studio', batch: true
          }) })
          const data = await response.json()
          if (!response.ok) throw new Error(data.error || 'Photo could not be prepared.')
          setResults(list => [...list, { product, url: data.transformedImageUrl }])
          setSelected(ids => ids.filter(id => id !== product.id))
        } catch (error) {
          setResults(list => [...list, { product, error: error instanceof Error ? error.message : 'Please try again.' }])
          break
        }
      }
    } finally { await refresh(); setBusy(false) }
  }
  async function publish(result: Result) {
    setBusy(true)
    try {
      const response = await fetch('/api/ai/attach-to-product', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: result.product.id, imageUrl: result.url }) })
      if (!response.ok) throw new Error('Could not publish. Try again.')
      setResults(list => list.map(item => item === result ? { ...item, saved: true, error: undefined } : item))
    } catch { setResults(list => list.map(item => item === result ? { ...item, error: 'Could not publish. Try again.' } : item)) }
    finally { setBusy(false) }
  }
  return <div>
    <button className="rounded-lg border bg-white px-3 py-1 text-xs font-semibold" onClick={() => setOpen(true)}>Batch photos</button>
    {open && <dialog open aria-label="Batch photos" className="absolute inset-0 z-50 m-auto max-h-[85%] w-[min(92%,38rem)] overflow-auto rounded-2xl border bg-white p-6 shadow-xl">
      <button disabled={busy} onClick={() => setOpen(false)} className="float-right">Close</button>
      <h2 className="text-xl font-semibold">Prepare collection photos</h2>
      <p className="my-3 text-sm">Select products for standard studio photos. Review each result before adding it to your shop.</p>
      {choices.length === 0 && <p>Add a product with a photo to start.</p>}
      <fieldset disabled={busy} className="max-h-52 overflow-y-auto">
        {choices.map(p => <label key={p.id} className="flex items-center gap-2 py-1"><input type="checkbox" checked={selected.includes(p.id)} onChange={e => setSelected(ids => e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id))}/>{p.name}</label>)}
      </fieldset>
      <button className="my-3 rounded-lg bg-black px-4 py-2 text-sm text-white disabled:opacity-50" disabled={busy || !selected.length || selected.length > credits} onClick={generate}>
        {busy ? <><LoadingMarker />Working…</> : 'Prepare photos · ' + selected.length + ' credits'}</button>
      <p className="text-xs">{credits} available</p>
      <ul aria-live="polite">{results.map((r,i) => <li key={i} className="mt-3 border-t pt-2"><strong>{r.product.name}</strong>
        {r.url && <><img className="my-2 max-h-48 object-contain" alt={r.product.name + ' studio preview'} src={r.url}/><button className="underline" disabled={busy || r.saved} onClick={() => publish(r)}>{r.saved ? 'Added to shop' : 'Add to product gallery'}</button></>}
        {r.error && <p role="alert">{r.error}</p>}
      </li>)}</ul>
    </dialog>}
  </div>
}
