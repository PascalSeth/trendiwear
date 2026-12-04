"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Bookmark, Share2 } from "lucide-react";
import FitCheckModal from "../components/FitCheckModal";
import styles from "./Lookbook.module.css";
interface TrendEvent {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  seasonality: string[];
  dressCodes: string[];
  searchKeywords?: string[];
  suggestedProducts?: Array<{
    id: string;
    slug: string;
    name: string;
    price: number;
    currency: string;
    images: string[];
    professional: {
      professionalProfile: {
        businessName: string | null;
      } | null;
    } | null;
  }>;
  _count: {
    outfitInspirations: number;
  };
}

interface OutfitInspiration {
  downloadLocation?: string;
  id: string;
  title: string;
  description: string | null;
  outfitImageUrl: string;
  totalPrice: number | null;
  tags: string[];
  likes: number;
  stylist: {
    firstName: string;
    lastName: string;
    professionalProfile?: {
      businessName: string | null;
    } | null;
  };
  products: Array<{
    product: {
      name: string;
      price: number;
      id: string;
      slug: string;
      currency: string;
    };
  }>;
}


export default function EventDetailPage() {
  const { eventId } = useParams<{eventId: string}>();
  return <Lookbook key={eventId} eventId={eventId}/>;
}

function Lookbook({eventId}: {eventId: string}) {
  const [event, setEvent] = useState<TrendEvent | null>(null);
  const [looks, setLooks] = useState<OutfitInspiration[]>([]);
  const [selectedId, select] = useState("");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [pinned, setPinned] = useState<string[]>([]);
  const [onlyPins, filterPins] = useState(false);
  const [studio, openStudio] = useState(false);
  const [message, announce] = useState("");
  const storageKey = "trendizip:lookbook:" + eventId;

  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(value)) setPinned(value.filter(id => typeof id === "string"));
    } catch {}
  }, [storageKey]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      try {
        const [collection, inspirations] = await Promise.all([
          fetch("/api/events/" + encodeURIComponent(eventId), {signal: controller.signal}),
          fetch("/api/outfit-inspirations?limit=50&eventId=" + encodeURIComponent(eventId), {signal: controller.signal}),
        ]);
        if (!collection.ok || !inspirations.ok) throw new Error("Couldn’t load this lookbook.");
        const info = await collection.json();
        const items: OutfitInspiration[] = (await inspirations.json()).outfits || [];
        if (controller.signal.aborted) return;
        setEvent(info); setLooks(items);
        const requested = new URLSearchParams(window.location.search).get("look");
        select(items.find(item => item.id === requested)?.id || items[0]?.id || "");
      } catch {
        if (!controller.signal.aborted) setError("Couldn’t load this lookbook.");
      }
    }
    void load();
    return () => controller.abort();
  }, [eventId, attempt]);

  const current = looks.find(item => item.id === selectedId);
  const visible = onlyPins ? looks.filter(item => pinned.includes(item.id)) : looks;
  function pin(id: string) {
    const next = pinned.includes(id) ? pinned.filter(value => value !== id) : [...pinned, id];
    setPinned(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { announce("Pin saved for this visit."); }
  }
  async function share() {
    const url = new URL(window.location.href);
    if (current) url.searchParams.set("look", current.id);
    try { await navigator.clipboard.writeText(url.href); announce("Link copied."); }
    catch { announce("Couldn’t copy the link."); }
  }
  function inspect(item: OutfitInspiration) {
    select(item.id); announce("");
    document.getElementById("featured-look")?.scrollIntoView({block:"start"});
  }
  const cover = current?.outfitImageUrl || event?.imageUrl;
  const linked = current?.products?.map(entry => entry.product).filter(Boolean) || [];
  return <main className={styles.page}><div className={styles.wrap}>
    <Link href="/fashion-trends" className={styles.back}><ArrowLeft size={15}/>All occasion lookbooks</Link>
    {!event ? <div role="status">{error || "Opening lookbook…"} {error && <button onClick={() => retry(i => i + 1)}>Try again</button>}</div> : <>
      <header className={styles.heading}><div><h1>{event.name}</h1>{event.description && <p>{event.description}</p>}</div>
      <button onClick={share}><Share2 size={15}/>Copy {current ? "look" : "collection"} link</button></header>
      <p role="status" className={styles.feedback}>{message}</p>
      <section id="featured-look" className={styles.spread} aria-label="Selected look">
        <div className={styles.mount}>{cover && <div className={styles.print}><Image src={cover} alt={current?.title || event.name} fill priority sizes="(max-width:700px) 94vw, 45vw" className="object-contain"/></div>}</div>
        <div className={styles.notes}>
          {current ? <><h2>{current.title}</h2>
          {current.stylist && <small>{current.stylist.professionalProfile?.businessName || [current.stylist.firstName,current.stylist.lastName].filter(Boolean).join(" ")}</small>}
          {current.description && current.description !== current.title && <p>{current.description}</p>}
          <div className={styles.tags}>{Array.from(new Set([...current.tags,...event.dressCodes])).slice(0,5).map(tag => <span key={tag}>{tag}</span>)}</div>
          <div className={styles.actions}><button className={styles.tryOn} disabled={!current.outfitImageUrl} onClick={() => {
            if (current.downloadLocation) void fetch("/api/unsplash/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({downloadLocation:current.downloadLocation})}).catch(()=>{});
            openStudio(true);
          }}>Try this on me <ArrowUpRight size={16}/></button>
          <button aria-pressed={pinned.includes(current.id)} onClick={() => pin(current.id)}><Bookmark size={15}/>{pinned.includes(current.id) ? "Pinned" : "Pin look"}</button></div>
          <p className={styles.hint}>Use a head-to-toe photo to preview this outfit on you.</p>
          {linked.length > 0 && <div className={styles.pieces}><h3>Pieces in this look</h3>{linked.map(product => <Link key={product.id} href={"/shopping/products/"+(product.slug || product.id)}>{product.name}<span>{product.currency} {product.price.toLocaleString()} ↗</span></Link>)}</div>}
          </> : <><h2>Looks coming soon</h2><Link href="/fashion-trends">Browse other collections ↗</Link></>}
        </div>
      </section>
      {looks.length > 0 && <section className={styles.board}><header><h2>The inspiration board</h2><button onClick={() => filterPins(!onlyPins)} aria-pressed={onlyPins}><Bookmark size={14}/>{onlyPins ? "Show all looks" : "My pins"} · {looks.filter(item => pinned.includes(item.id)).length}</button></header>
      {!visible.length && <p>Pin a look to keep it on this device.</p>}
      <div className={styles.grid}>{visible.map(item => <article key={item.id}>
        <button onClick={() => inspect(item)} aria-pressed={current?.id === item.id} className={styles.clipping}><span>{item.outfitImageUrl && <Image src={item.outfitImageUrl} alt="" fill sizes="(max-width:700px) 42vw, 22vw" className="object-contain"/>}</span><strong>{item.title}</strong></button>
        <button className={styles.pin} aria-label={"Pin "+item.title} aria-pressed={pinned.includes(item.id)} onClick={() => pin(item.id)}><Bookmark size={15}/></button>
      </article>)}</div></section>}
      {!!event.suggestedProducts?.length && <section className={styles.board}><header><h2>Shop similar pieces</h2></header><div className={styles.grid}>{event.suggestedProducts.map(product =>
        <Link className={styles.clipping} key={product.id} href={"/shopping/products/"+(product.slug || product.id)}><span>{product.images[0] && <Image src={product.images[0]} alt="" fill sizes="25vw" className="object-contain"/>}</span><strong>{product.name}</strong><small>{product.currency} {product.price.toLocaleString()}</small></Link>
      )}</div></section>}
      <FitCheckModal outfit={current ? {id:current.id,title:current.title,imageUrl:current.outfitImageUrl} : null} isOpen={studio} onClose={() => openStudio(false)}/>
    </>}
  </div></main>;
}
