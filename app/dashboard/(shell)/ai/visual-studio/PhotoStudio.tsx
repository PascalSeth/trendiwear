'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, RotateCw, Upload } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useLoadingOverlay } from '@/app/components/LoadingOverlay'
import styles from './PhotoStudio.module.css'

type Product = { id: string; name: string; images: string[] }
type Source = { url: string; name: string; productId?: string }
type Props = { initial?: Source; onApply?: (file: File) => void; close?: () => void }
const jobs = ['Polish photo', 'Show on a model', 'Create a campaign'] as const

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('This photo could not be opened. Try uploading the original.'))
    image.src = url
  })
}

export default function PhotoStudio({ initial, onApply, close }: Props) {
  const [source, setSource] = useState<Source | undefined>(initial)
  const [products, setProducts] = useState<Product[]>([])
  const [job, setJob] = useState<number>(0)
  const [studio, setStudio] = useState(false)
  const [tone, setTone] = useState('Warm ivory')
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [light, setLight] = useState(100)
  const [result, setResult] = useState('')
  const [original, setOriginal] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [ready, setReady] = useState(false)
  const [headline, setHeadline] = useState('')
  const [credits, setCredits] = useState<number>()
  const [legacy, setLegacy] = useState(false)
  const [qualityHint, setQualityHint] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const urls = useRef<string[]>([])
  useLoadingOverlay(busy)
  useEffect(() => () => { urls.current.forEach(url => URL.revokeObjectURL(url)) }, [])
  useEffect(() => {
    fetch('/api/subscriptions/trial').then(r => r.json()).then(({data}) => {setCredits(data?.aiCreditsBalance);setLegacy(Boolean(data?.legacy))}).catch(() => {})
    if (!initial) fetch('/api/products?dashboard=true&limit=100').then(r => r.json()).then(data => setProducts((data.products || []).filter((p: Product) => p.images?.length))).catch(() => {})
  }, [initial?.url])
  type Look = { job: number; studio: boolean; tone: string; zoom: number; light: number }
  const [savedLook, setSavedLook] = useState<Look | null>(null)
  useEffect(() => {
    try {
      const look=JSON.parse(localStorage.getItem('trendizip-studio-look') || 'null')
      if(look && [0,1,2].includes(look.job) && typeof look.tone==='string' && look.zoom>=1 && look.zoom<=2 && look.light>=70 && look.light<=140) setSavedLook(look)
    } catch {}
  }, [])
  function saveLook() {
    const look={job,studio,tone,zoom,light}
    setSavedLook(look)
    try { localStorage.setItem('trendizip-studio-look',JSON.stringify(look)); toast.success('Look saved on this device.') }
    catch { toast.info('Look saved for this session.') }
  }
  function choose(next: Source) {
    setSource(next); setResult(''); setOriginal(false); setRotation(0); setLight(100); setZoom(1); setHeadline('')
  }
  function upload(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { toast.error('Choose an image file.'); return }
    const url = URL.createObjectURL(file); urls.current.push(url); choose({url, name:file.name})
  }
  useEffect(() => {
    let current = true
    setReady(false)
    if (!source) return
    loadImage(result || source.url).then(img => {
      if (!current || !canvas.current) return
      const el = canvas.current, ctx = el.getContext('2d')
      if (!ctx) return
      const rotated = rotation % 180 !== 0
      const width = rotated ? img.height : img.width, height = rotated ? img.width : img.height
      const scale = Math.min(1,1600 / Math.max(width,height))
      el.width = Math.max(1,Math.round(width*scale)); el.height = Math.max(1,Math.round(height*scale))
      ctx.fillStyle='#fff';ctx.fillRect(0,0,el.width,el.height)
      ctx.save(); ctx.translate(el.width/2,el.height/2);ctx.rotate(rotation*Math.PI/180);ctx.scale(scale*zoom,scale*zoom)
      ctx.drawImage(img,-img.width/2,-img.height/2);ctx.restore()
      if(light!==100){
        const pixels=ctx.getImageData(0,0,el.width,el.height)
        for(let i=0;i<pixels.data.length;i+=4) for(let channel=0;channel<3;channel++) pixels.data[i+channel]*=light/100
        ctx.putImageData(pixels,0,0)
      }
      if(job===2 && headline.trim()){
        ctx.font='bold '+Math.max(14,Math.round(el.width*.065))+'px Georgia';ctx.fillStyle='white';ctx.shadowColor='#382d28';ctx.shadowBlur=6
        ctx.fillText(headline.trim(),el.width*.045,el.height*.92,el.width*.91)
      }
      setQualityHint(!result && Math.min(img.width,img.height)<500);setReady(true)
    }).catch(() => { if(current) toast.error('Unable to edit this photo. Try uploading the original.') })
    return () => { current=false }
  }, [source,result,rotation,zoom,light,headline,job])
  async function exportFile(){
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.current?.toBlob(b=>b?resolve(b):reject(new Error('Unable to save photo.')),'image/jpeg',.94))
    return new File([blob],'studio-photo.jpg',{type:'image/jpeg'})
  }
  async function uploadFile(file:File){
    const form=new FormData();form.append('file',file)
    const res=await fetch('/api/upload',{method:'POST',body:form});const data=await res.json()
    if(!res.ok || !data.url) throw new Error(data.error || 'Photo upload failed.')
    return data.url as string
  }
  const cost=job===2?(legacy?2:4):1
  async function act(action:'generate'|'save'|'download'){
    if(lock.current || !source || !ready)return
    lock.current=true;setBusy(true)
    try {
      if(action==='generate'){
        const imageUrl=source.url.startsWith('blob:') ? await uploadFile(new File([await (await fetch(source.url)).blob()],source.name)) : source.url
        const res=await fetch('/api/ai/product-transform',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({imageUrl,productId:source.productId,provider:job===2?'exclusive':'pro',targetBackground:tone+' photographic studio',presentationMode:job===1?'imagined':'from_photo',customInstruction:'Preserve the exact item, colour, print, logos and all visible wear or defects. '+(job===2?'Create an editorial composition with space below for a headline.':'Use natural product lighting.')})})
        const data=await res.json();if(!res.ok || !data.transformedImageUrl)throw new Error(data.error || 'Generation failed.')
        setResult(data.transformedImageUrl);setOriginal(false);setCredits(data.remainingCredits)
      } else {
        const file=await exportFile()
        if(action==='download'){const url=URL.createObjectURL(file);urls.current.push(url);const a=document.createElement('a');a.href=url;a.download=file.name;a.click()}
        else if(onApply)onApply(file)
        else if(source.productId){
          const url=await uploadFile(file);const res=await fetch('/api/ai/attach-to-product',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({imageUrl:url,productId:source.productId})})
          if(!res.ok)throw new Error('Could not add this photo to your gallery.')
          toast.success('Photo added to your product gallery.')
        }
      }
    }catch(e){toast.error(e instanceof Error?e.message:'Please try again.')}finally{lock.current=false;setBusy(false)}
  }
  const fileControl=(camera:boolean)=><label className={styles.pick}>{camera?<Camera size={17}/>:<Upload size={17}/>} {camera?'Take a photo':'Upload photo'}<input type="file" accept="image/*" capture={camera?'environment':undefined} onChange={e=>{upload(e.target.files?.[0]);e.target.value=''}}/></label>
  return <section className={styles.studio}>
    <header><div><h1>Photo studio</h1><p>Prepare your product photos for the shop.</p></div>{close?<button onClick={close} type="button">Close</button>:<Link href="/dashboard/ai/visual-studio/advanced">Advanced studio ↗</Link>}</header>
    <div className={styles.layout}>
      <div><div className={styles.stage}>
        {source?<><canvas ref={canvas} style={{display:original?'none':undefined}}/>{original&&<img src={source.url} alt="Original product"/>}</>:<div className={styles.empty}><Camera size={32}/><h2>Start with your photo</h2><p>Choose a catalog item or photograph your product.</p></div>}
      </div><div className={styles.bar}>{source&&<><button type="button" aria-pressed={original} onClick={()=>setOriginal(true)}>Original</button><button type="button" aria-pressed={!original} onClick={()=>setOriginal(false)}>Edited</button></>}{!initial&&<>{fileControl(false)}{fileControl(true)}</>}</div>
      {!initial&&products.length>0&&<><h3>Your catalog</h3><div className={styles.rail}>{products.map(p=><button key={p.id} type="button" aria-pressed={source?.productId===p.id} onClick={()=>choose({url:p.images[0],name:p.name,productId:p.id})}><img src={p.images[0]} alt=""/>{p.name}</button>)}</div></>}
      </div>
      <aside><h2>{source?.name || 'Photo settings'}</h2>
        {savedLook&&<button type="button" onClick={()=>{setJob(savedLook.job);setStudio(savedLook.studio);setTone(savedLook.tone);setZoom(savedLook.zoom);setLight(savedLook.light);setResult('');setOriginal(false)}}>Apply saved look</button>}
        <div className={styles.jobs}>{jobs.map((label,i)=><button key={label} type="button" aria-pressed={job===i} onClick={()=>{setJob(i);setOriginal(false);setResult('')}}>{label}</button>)}</div>
        {job===0&&<label>Background<select value={studio?'studio':'original'} onChange={e=>{setStudio(e.target.value==='studio');setResult('')}}><option value="original">Keep my background</option><option value="studio">Use a studio background</option></select></label>}
        {(job!==0||studio)&&<><label>Studio backdrop<select value={tone} onChange={e=>setTone(e.target.value)}>{['Warm ivory','Soft grey','Pale rose','Deep olive'].map(t=><option key={t}>{t}</option>)}</select></label><button className={styles.primary} disabled={!ready||busy} type="button" onClick={()=>act('generate')}>Generate photo · {cost} {cost===1?'credit':'credits'}</button>{credits!==undefined&&<small>{credits} credits available</small>}</>}
        <fieldset disabled={!source}><legend>Free adjustments</legend><label>Brightness <output>{light}%</output><input type="range" min="70" max="140" value={light} onChange={e=>{setLight(+e.target.value);setOriginal(false)}}/></label>
        <label>Crop <output>{zoom.toFixed(1)}×</output><input type="range" min="1" max="2" step=".05" value={zoom} onChange={e=>{setZoom(+e.target.value);setOriginal(false)}}/></label>
        <button type="button" onClick={()=>{setRotation((rotation+90)%360);setOriginal(false)}}><RotateCw size={15}/> Rotate</button>
        {job===2&&<label>Campaign headline<input maxLength={70} value={headline} onChange={e=>{setHeadline(e.target.value);setOriginal(false)}} placeholder="Optional headline"/></label>}</fieldset>
        {qualityHint&&<small>This photo is small. A closer, sharper original will show more detail.</small>}
        <div className={styles.bar}>{(onApply||source?.productId)&&<button className={styles.primary} disabled={!ready||busy} type="button" onClick={()=>act('save')}>{onApply?'Use in listing':'Add to gallery'}</button>}<button disabled={!ready||busy} type="button" onClick={()=>act('download')}>Download photo</button>{source&&<button type="button" onClick={saveLook}>Save this look</button>}</div>
      </aside>
    </div>
  </section>
}
