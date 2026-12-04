"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, ArrowUpRight } from "lucide-react";
import styles from "./Scrapbook.module.css";
import FitCheckModal, { type FitCheckOutfit } from "./components/FitCheckModal";

interface TrendEvent {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  seasonality: string[];
  dressCodes: string[];
  searchKeywords: string[];
  outfitInspirations?: Array<{
    id: string;
    title: string;
    outfitImageUrl: string;
  }>;
  _count: {
    outfitInspirations: number;
  };
}

interface TrendsClientProps {
  initialEvents: TrendEvent[];
}

// Category mappings
const CATEGORIES = [
  { id: 'all', label: 'All occasions', matches: [] },
  { id: 'traditional', label: 'Ceremony & Traditional', matches: ['Traditional', 'Wedding', 'Funeral', 'Owambe', 'Church', 'Modest'] },
  { id: 'social', label: 'Social & Parties', matches: ['Social', 'Festival', 'Brunch', 'Nightlife', 'Creative', 'Owambe'] },
  { id: 'street', label: 'Streetwear', matches: ['Street', 'Y2K', 'Festival', 'Campus', 'Sports'] },
  { id: 'professional', label: 'Workwear', matches: ['Professional', 'Corporate', 'Academic'] },
  { id: 'lifestyle', label: 'Resort & Vacation', matches: ['Casual', 'Active', 'Wellness', 'Resort', 'Beach', 'Travel', 'Lounge'] },
];


function matches(event: TrendEvent, terms: string[]) {
  const labels = [event.name, ...event.dressCodes, ...event.searchKeywords].join(" ").toLowerCase();
  return terms.some(term => labels.includes(term.toLowerCase()));
}

export default function TrendsClient({ initialEvents }: TrendsClientProps) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [reference, setReference] = useState<FitCheckOutfit | null>(null);
  const groups = CATEGORIES.filter(group => group.id === "all" || initialEvents.some(event => matches(event, group.matches)));
  const selected = groups.find(group => group.id === category);
  const words = query.trim().toLowerCase().split(/\s+/);
  const results = initialEvents.filter(event => {
    const text = [event.name, event.description, ...event.dressCodes, ...event.searchKeywords, ...event.seasonality].join(" ").toLowerCase();
    return words.every(word => text.includes(word)) && (!selected?.matches.length || matches(event, selected.matches));
  });

  const [featureIndex, setFeatureIndex] = useState(0);
  const editions = initialEvents.flatMap(event => {
    const looks = event.outfitInspirations?.filter(item => item.outfitImageUrl) || [];
    return looks.length ? [{ event, looks }] : [];
  });
  const feature = editions[featureIndex % (editions.length || 1)];
  const cover = feature?.looks[0];
  const detail = feature?.looks.find(look => look.outfitImageUrl !== cover?.outfitImageUrl);

  return <main className={styles.page}>
    <div className="mx-auto max-w-6xl">
      <header className={styles.notebook}>
        <div className={styles.notes}>
          <h1 className={styles.masthead}>Fashion trends</h1>
          <h2 className={styles.featureName}>{feature?.event.name || "The lookbooks"}</h2>
          {cover && <p className={styles.caption}>{cover.title}</p>}
          <div className={styles.actions}>
            {cover && <button onClick={() => setReference({ id: cover.id, title: cover.title, imageUrl: cover.outfitImageUrl })}>Try this look on <ArrowUpRight size={16}/></button>}
            <a href="#lookbooks">Browse collections ↓</a>
          </div>
          {editions.length > 1 && <div className={styles.pager}><button aria-label="Previous featured collection" onClick={() => setFeatureIndex(i => (i - 1 + editions.length) % editions.length)}>←</button><span aria-live="polite">{featureIndex + 1} / {editions.length}</span><button aria-label="Next featured collection" onClick={() => setFeatureIndex(i => (i + 1) % editions.length)}>→</button></div>}
        </div>
        {feature && cover && <div className={styles.contactSheet}>
          <Link href={"/fashion-trends/" + feature.event.id} className={styles.mainPrint} aria-label={"Browse " + feature.event.name}>
            <Image src={cover.outfitImageUrl} alt={cover.title} fill priority sizes="(max-width:640px) 85vw, 42vw" className="object-cover"/>
          </Link>
          {detail && <button className={styles.detailPrint} onClick={() => setReference({ id: detail.id, title: detail.title, imageUrl: detail.outfitImageUrl })} aria-label={"Try on " + detail.title}><span><Image src={detail.outfitImageUrl} alt="" fill sizes="130px" className="object-cover"/></span><em>Try this look ↗</em></button>}
        </div>}
      </header>
      <div id="lookbooks" className={styles.tools}><h2>Occasion lookbooks</h2>
        <label className="flex items-center gap-3 rounded-lg border border-stone-300 bg-white px-3"><Search size={16}/><input type="search" aria-label="Search outfit ideas" placeholder="Search looks or dress codes" value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 bg-transparent py-3 text-sm"/></label>
      </div>
      <div className={styles.swatches}>{groups.map(group => <button key={group.id} aria-pressed={category === group.id} onClick={() => setCategory(group.id)} className="shrink-0 rounded-full border border-stone-300 px-4 py-2 text-xs aria-pressed:border-stone-800 aria-pressed:bg-stone-800 aria-pressed:text-white">{group.label}</button>)}</div>
      <p role="status" className="mb-4 text-xs text-stone-500">{results.length} {results.length === 1 ? "collection" : "collections"}</p>
      <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{results.map(event => {
        const look = event.outfitInspirations?.find(item => item.outfitImageUrl);
        const photo = look?.outfitImageUrl || event.imageUrl;
        const href = "/fashion-trends/" + event.id;
        const count = event._count.outfitInspirations;
        const caption = event.dressCodes.filter(Boolean).slice(0, 2).join(" · ") || event.description;
        return (
          <article className={styles.mount} key={event.id}>
            <Link href={href} className={styles.albumLink}>
              <div className={styles.albumMat}>
                <div className={styles.albumPhoto}>
                  {photo ? <Image src={photo} alt="" fill sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 30vw" className={styles.uncropped}/> :
                    <span className={styles.initial}>{event.name[0]}</span>}
                </div>
              </div>
              <div className={styles.albumCaption}>
                <div><h3>{event.name}</h3>{caption && <p>{caption}</p>}</div>
                <span className={styles.openAlbum}><ArrowUpRight size={19}/></span>
              </div>
            </Link>
            {count > 0 && <div className={styles.albumFoot}>
              <span>{count} {count === 1 ? "look" : "looks"}</span>
              {look && <button className={styles.tryOn} onClick={() => setReference({ id: look.id, title: look.title, imageUrl: look.outfitImageUrl })}>Try this outfit on <ArrowUpRight size={13}/></button>}
            </div>}
          </article>
        );
      })}</div>
      {!results.length && <div className="py-14 text-center"><p>{initialEvents.length ? "No collections match your search." : "No collections are available yet."}</p>{initialEvents.length > 0 && <button className="mt-4 underline" onClick={() => {setCategory("all");setQuery("");}}>Clear filters</button>}</div>}
      <Link href="/discover" className="mt-10 inline-flex items-center gap-2 text-sm underline">Discover designers <ArrowUpRight size={15}/></Link>
    </div>
    <FitCheckModal outfit={reference} isOpen={!!reference} onClose={() => setReference(null)}/>
  </main>;
}
