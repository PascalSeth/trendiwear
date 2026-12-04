'use client';
import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Search, X, ArrowUpRight, ArrowRight, MapPin, Star, Heart, BadgeCheck, SlidersHorizontal, Shuffle, Pause, Play } from 'lucide-react';
import styles from './Discover.module.css';
interface Professional {
  id: string;
  businessName: string;
  businessImage?: string | null;
  coverImage?: string | null;
  experience: number;
  bio?: string | null;
  location?: string | null;
  rating?: number | null;
  totalReviews?: number | null;
  completedOrders?: number;
  slug?: string | null;
  isVerified?: boolean;
  galleryImages?: string[];
  portfolioCollections?: {
    id: string;
    name: string;
    coverImage?: string | null;
    images: string[];
  }[];
  user: {
    firstName: string;
    lastName: string;
    profileImage?: string | null;
    email: string;
    professionalServices?: { price: number }[];
    _count?: {
      products: number;
      professionalServices: number;
    };
  };
  specialization?: {
    name: string;
  } | null;
}

interface DiscoverClientProps {
  initialProfessionals: Professional[];
}


const nameOf = (p: Professional) => p.businessName?.trim() || [p.user.firstName,p.user.lastName].filter(Boolean).join(' ') || 'Independent studio';
const hrefOf = (p: Professional) => '/tz/' + encodeURIComponent(p.slug || p.id);
const specialtyOf = (p: Professional) => p.specialization?.name?.trim() || 'Independent creative';
const imagesOf = (p: Professional) => [...new Set([p.coverImage,...(p.portfolioCollections?.flatMap(c => [c.coverImage,...c.images]) || []),...(p.galleryImages || []),p.businessImage,p.user.profileImage].filter((v): v is string => !!v?.trim()))];
function StudioImage({ src, alt, priority = false }: { src?: string; alt: string; priority?: boolean }) {
  const [failed,setFailed] = useState(false);
  useEffect(() => setFailed(false),[src]);
  return src && !failed ? <Image src={src} alt={alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw" className={styles.image} priority={priority} onError={() => setFailed(true)}/> : <div className={styles.monogram}><span>{alt.charAt(0)}</span><small>A style of their own.</small></div>;
}
export default function DiscoverClient({ initialProfessionals }: DiscoverClientProps) {
 const [query,setQuery]=useState(''); const [specialty,setSpecialty]=useState(''); const [location,setLocation]=useState(''); const [sort,setSort]=useState('recommended'); const [verified,setVerified]=useState(false); const [savedOnly,setSavedOnly]=useState(false); const [saved,setSaved]=useState<string[]>([]); const [ready,setReady]=useState(false); const [limit,setLimit]=useState(12);
 useEffect(() => { try { const value=JSON.parse(localStorage.getItem('trendizip-studio-shortlist') || '[]'); if(Array.isArray(value))setSaved(value.filter((v): v is string => typeof v === 'string')); } catch {} setReady(true); },[]);
 useEffect(() => { if(ready)try { localStorage.setItem('trendizip-studio-shortlist',JSON.stringify(saved)); }catch{} },[saved,ready]);
 useEffect(() => setLimit(12),[query,specialty,location,sort,verified,savedOnly]);
 const specialties=useMemo(() => [...new Set(initialProfessionals.map(specialtyOf))].sort(),[initialProfessionals]);
 const locations=useMemo(() => [...new Set(initialProfessionals.map(p => p.location?.trim()).filter((v): v is string => !!v))].sort(),[initialProfessionals]);
 const results=useMemo(() => { const terms=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean); const items=initialProfessionals.filter(p => {
 const text=[nameOf(p),specialtyOf(p),p.location,p.bio].join(' ').toLocaleLowerCase();
 return terms.every(term => text.includes(term)) && (!specialty || specialtyOf(p)===specialty) && (!location || p.location?.trim()===location) && (!verified || p.isVerified) && (!savedOnly || saved.includes(p.id));
 }); if(sort==='rating')items.sort((a,b)=>Number(!!b.totalReviews)-Number(!!a.totalReviews)||(b.rating || 0)-(a.rating || 0)||(b.totalReviews || 0)-(a.totalReviews || 0)); if(sort==='experience')items.sort((a,b)=>(b.experience || 0)-(a.experience || 0)); if(sort==='az')items.sort((a,b)=>nameOf(a).localeCompare(nameOf(b))); return items; },[initialProfessionals,query,specialty,location,sort,verified,savedOnly,saved]);
 const [spotlightOrder,setSpotlightOrder]=useState<Professional[]>([]);
 const [spotlightIndex,setSpotlightIndex]=useState(0);
 const [paused,setPaused]=useState(false);
 const [heroEngaged,setHeroEngaged]=useState(false);
 useEffect(()=>{ const shuffled=[...initialProfessionals]; for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];} setSpotlightOrder(shuffled);setSpotlightIndex(0); },[initialProfessionals]);
 useEffect(()=>{ const preference=window.matchMedia('(prefers-reduced-motion: reduce)'); if(paused||heroEngaged||spotlightOrder.length<2||preference.matches)return; const timer=window.setInterval(()=>{if(!document.hidden)setSpotlightIndex(i=>(i+1)%spotlightOrder.length);},7000);return()=>window.clearInterval(timer); },[paused,heroEngaged,spotlightOrder]);
 const spotlight=spotlightOrder[spotlightIndex] || initialProfessionals[0];
 const reset=()=>{setQuery('');setSpecialty('');setLocation('');setVerified(false);setSavedOnly(false);setSort('recommended');};
 const toggleSave=(id:string)=>setSaved(values=>values.includes(id)?values.filter(v=>v!==id):[...values,id]);
 const filtered=!!(query||specialty||location||verified||savedOnly);
 return <main className={styles.page}>
 <section className={styles.hero} aria-labelledby="discover-title">
 <div className={styles.intro}><span className={styles.eyebrow}>INDEPENDENT MINDS. DISTINCTIVE STYLE.</span><h1 id="discover-title">Meet your next<br/><em>favorite maker.</em></h1><p>Find the people behind the pieces. Explore their work, discover your style, and create something that feels like you.</p><a className={styles.explore} href="#discover-studios">Find your creative <ArrowRight size={17}/></a><div className={styles.heroNote}><span>{initialProfessionals.length} creatives to discover</span><i/>A world of personal style</div></div>
 {spotlight && <div className={styles.spotlightWrap} onMouseEnter={()=>setHeroEngaged(true)} onMouseLeave={()=>setHeroEngaged(false)} onFocusCapture={()=>setHeroEngaged(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setHeroEngaged(false);}}><Link href={hrefOf(spotlight)} className={styles.spotlight} aria-label={'Explore '+nameOf(spotlight)}><div className={styles.spotlightMain}><StudioImage src={imagesOf(spotlight)[0]} alt={nameOf(spotlight)} priority/></div>{imagesOf(spotlight)[1] && <div className={styles.spotlightInset}><StudioImage src={imagesOf(spotlight)[1]} alt={nameOf(spotlight)+' selected work'}/></div>}<span className={styles.spotlightTag}>THE STUDIO SPOTLIGHT</span><div className={styles.spotlightCaption}><div><small>{specialtyOf(spotlight)}</small><strong>{nameOf(spotlight)}</strong></div><span><ArrowUpRight size={23}/></span></div></Link>{spotlightOrder.length>1&&<div className={styles.spotlightControls}><span>A different creative. A new perspective.</span><button type="button" onClick={()=>setPaused(!paused)} aria-label={paused?"Resume spotlight rotation":"Pause spotlight rotation"}>{paused?<Play size={13}/>:<Pause size={13}/>}</button><button type="button" onClick={()=>setSpotlightIndex(i=>(i+1)%spotlightOrder.length)} aria-label="Show another creative"><Shuffle size={14}/></button></div>}</div>}
 </section>
 <section id="discover-studios" className={styles.directory} aria-labelledby="studios-title">
 <div className={styles.directoryHeading}><div><span className={styles.eyebrow}>YOUR NEXT COLLABORATION STARTS HERE</span><h2 id="studios-title">Good style has a story.</h2></div><button type="button" className={styles.shortlist} aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)}><Heart size={16} fill={savedOnly?'currentColor':'none'}/>Your shortlist <span>{saved.length}</span></button></div>
 <div className={styles.searchRow}><label className={styles.search}><Search size={19}/><span className="sr-only">Search creatives</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="A designer, a place, a style…"/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={16}/></button>}</label><label className={styles.location}><MapPin size={17}/><span className="sr-only">Location</span><select value={location} onChange={e=>setLocation(e.target.value)}><option value="">Everywhere</option>{locations.map(value=><option key={value} value={value}>{value}</option>)}</select></label></div>
 <div className={styles.specialties} aria-label="Creative specialties"><button type="button" aria-pressed={!specialty} onClick={()=>setSpecialty('')}>All creatives</button>{specialties.map(value=><button type="button" key={value} aria-pressed={specialty===value} onClick={()=>setSpecialty(specialty===value?'':value)}>{value}</button>)}</div>
 <div className={styles.resultBar}><p role="status">{results.length} {results.length===1?'creative':'creatives'}{specialty?' · '+specialty:''}</p><div><label className={styles.verified}><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>Verified only</label><label className={styles.sort}><SlidersHorizontal size={14}/><span className="sr-only">Sort creatives</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="recommended">Discover</option><option value="rating">Best reviewed</option><option value="experience">Most experienced</option><option value="az">Name A–Z</option></select></label>{filtered&&<button className={styles.clear} onClick={reset} type="button">Reset <X size={12}/></button>}</div></div>
 {savedOnly&&<p className={styles.savedNote}>Your shortlist is saved in this browser, on this device.</p>}
 <div className={styles.studioList}>{results.slice(0,limit).map((p,index)=>{const images=imagesOf(p);return <article className={styles.studioRow} key={p.id}>
 <Link className={styles.rowPortrait} href={hrefOf(p)} aria-label={'Explore '+nameOf(p)}><StudioImage src={images[0]} alt={nameOf(p)} priority={index<4}/></Link>
 <div className={styles.rowDetails}><span className={styles.rowSpecialty}>{specialtyOf(p)}</span><div className={styles.rowName}><h3><Link href={hrefOf(p)}>{nameOf(p)}</Link></h3>{p.isVerified&&<BadgeCheck size={15} aria-label="Verified creative"/>}</div><div className={styles.rowMeta}>{p.location&&<span><MapPin size={11}/>{p.location}</span>}{!!p.totalReviews&&!!p.rating&&<span><Star size={11} fill="currentColor"/>{p.rating.toFixed(1)} <small>({p.totalReviews})</small></span>}</div>{p.bio&&<p className={styles.rowBio}>{p.bio}</p>}<Link className={styles.rowVisit} href={hrefOf(p)}>Explore studio <ArrowUpRight size={13}/></Link></div>
 <div className={styles.rowExtras}><button type="button" className={styles.rowSave} disabled={!ready} aria-pressed={saved.includes(p.id)} aria-label={(saved.includes(p.id)?'Remove ':'Save ')+nameOf(p)+(saved.includes(p.id)?' from':' to')+' shortlist'} onClick={()=>toggleSave(p.id)}><Heart size={16} fill={saved.includes(p.id)?'currentColor':'none'}/></button>{images.length>1&&<Link href={hrefOf(p)} className={styles.rowPreview} aria-label={'View '+nameOf(p)+' portfolio'}><StudioImage src={images[1]} alt={nameOf(p)+' selected work'}/></Link>}</div>
 </article>;})}</div>
 {!results.length&&<div className={styles.empty}><Search size={30}/><h3>{savedOnly?'Your next favorite is waiting.':'Let’s try a different direction.'}</h3><p>{savedOnly?'Save studios with the heart button, or adjust your filters to see your shortlist.':'Try a different name, location, or specialty.'}</p><button type="button" onClick={reset}>Explore all creatives <ArrowRight size={16}/></button></div>}
 {results.length>limit&&<div className={styles.more}><p>Showing {Math.min(limit,results.length)} of {results.length} creatives</p><button type="button" onClick={()=>setLimit(n=>n+12)}>Meet more makers <ArrowRight size={16}/></button></div>}
 </section><div className={styles.closing}><span>Different visions. Endless possibilities.</span><Link href="/shopping">Explore the pieces <ArrowUpRight size={16}/></Link></div>
 </main>;
}
