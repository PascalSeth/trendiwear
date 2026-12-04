'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useReducedMotion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Expand,  MapPin, MessageSquare, Minus, Package, Pause, Play, Plus, Ruler, Share2, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { WishlistButton } from '@/components/ui/wishlist-button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useCartStore } from '@/lib/stores'
import { useFashionTelemetry } from '@/hooks/useFashionTelemetry'
import { formatProductPrice, getProductColorName } from '@/lib/product-presentation'
import type { Product, ProductClientProps } from './product-types'
import styles from './ProductPage.module.css'

interface Props {
  product: Product
  reviewSummary: NonNullable<ProductClientProps['reviewSummary']>
  onReviews: () => void
  onContact: () => void
  isOwner: boolean
}

export default function ProductExperience({ product, reviewSummary, onReviews, onContact, isOwner }: Props) {
  const router = useRouter()
  const { status } = useSession()
  const addToCart = useCartStore(state => state.addToCart)
  const reduceMotion = useReducedMotion()
  const { trackImpression, trackGallerySwiped, trackSizeGuideOpened, trackAddToCart } = useFashionTelemetry(product.id)
  const [activeImage, setActiveImage] = useState(0)
  const [failedImages, setFailedImages] = useState<string[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLightboxOpen, setIsLightboxOpen] = useState(false)
  const [isSizeHelpOpen, setIsSizeHelpOpen] = useState(false)
  const [selectedSize, setSelectedSize] = useState('')
  const [selectedColor, setSelectedColor] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [showValidation, setShowValidation] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [isAdded, setIsAdded] = useState(false)
  const [purchaseVisible, setPurchaseVisible] = useState(true)
  const purchaseRef = useRef<HTMLDivElement>(null)
  const sizeRef = useRef<HTMLButtonElement>(null)
  const colorRef = useRef<HTMLButtonElement>(null)
  const pendingRef = useRef(false)
  const touchRef = useRef<{ x: number; y: number } | null>(null)
  const didSwipe = useRef(false)
  const thumbnailsRef = useRef<HTMLDivElement>(null)

  const images = product.images.filter(Boolean)
  const sizes = Array.from(new Set(product.sizes.filter(Boolean)))
  const colors = Array.from(new Set(product.colors.filter(Boolean)))
  const profile = product.professional.professionalProfile
  const sellerName = profile?.businessName || `${product.professional.firstName} ${product.professional.lastName}`.trim()
  const sellerHref = profile?.slug ? `/tz/${profile.slug}` : null
  const price = product.isDiscountActive ? (product.effectivePrice ?? product.price) : product.price
  const onSale = price < product.price
  const money = (amount: number) => formatProductPrice(amount, product.currency)
  const isOutOfStock = !product.isPreorder && (product.stockQuantity <= 0 || !product.isInStock)
  const missingSize = sizes.length > 0 && !selectedSize
  const missingColor = colors.length > 0 && !selectedColor
  const needsOptions = missingSize || missingColor
  const missingLabel = [missingSize && 'a size', missingColor && 'a color'].filter(Boolean).join(' and ')
  const selectedColorName = selectedColor ? getProductColorName(selectedColor, colors.indexOf(selectedColor)) : ''
  const selectionLabel = [selectedSize, selectedColorName].filter(Boolean).join(' / ')
  const maxQuantity = product.isPreorder ? Infinity : product.stockQuantity
  const unavailableImage = !images[activeImage] || failedImages.includes(images[activeImage])
  const signInHref = () => `/auth/signin?callbackUrl=${encodeURIComponent(window.location.pathname)}`

  useEffect(() => {
    trackImpression(product.id, { name: product.name, price })
  }, [product.id, product.name, price, trackImpression])

  useEffect(() => {
    if (!isPlaying || isLightboxOpen || reduceMotion || images.length < 2) return
    const timer = window.setInterval(() => setActiveImage(current => (current + 1) % images.length), 4000)
    return () => window.clearInterval(timer)
  }, [isPlaying, isLightboxOpen, reduceMotion, images.length])

  useEffect(() => {
    const element = purchaseRef.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setPurchaseVisible(entry.isIntersecting), { threshold: 0.15 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const thumbnail = thumbnailsRef.current?.children[activeImage] as HTMLElement | undefined
    if (thumbnail && thumbnailsRef.current) {
      thumbnailsRef.current.scrollTo({ left: thumbnail.offsetLeft - thumbnailsRef.current.offsetLeft - 8, behavior: reduceMotion ? 'auto' : 'smooth' })
    }
  }, [activeImage, reduceMotion])

  const selectImage = (index: number) => {
    if (!images.length) return
    const next = (index + images.length) % images.length
    setActiveImage(next)
    setIsPlaying(false)
    trackGallerySwiped(next, product.id)
  }

  const shareProduct = async () => {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url: window.location.href })
      else {
        await navigator.clipboard.writeText(window.location.href)
        toast.success('Product link copied')
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) toast.error('Could not share this link. Please copy it from your address bar.')
    }
  }

  const handleAdd = async () => {
    if (pendingRef.current || isOutOfStock) return
    if (needsOptions) {
      setShowValidation(true)
      const target = missingSize ? sizeRef.current : colorRef.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
      return
    }
    if (status !== 'authenticated') {
      toast.info(status === 'loading' ? 'Checking your sign-in…' : 'Sign in to add this piece to your bag', {
        action: status === 'unauthenticated' ? { label: 'Sign in', onClick: () => router.push(signInHref()) } : undefined,
      })
      return
    }
    pendingRef.current = true
    setIsAdding(true)
    try {
      if (await addToCart(product.id, quantity, selectedSize || undefined, selectedColor || undefined)) {
        setIsAdded(true)
        trackAddToCart(price, product.isCustomizable, product.id)
        toast.success('Added to your bag', { description: selectionLabel || product.name })
      }
    } finally {
      pendingRef.current = false
      setIsAdding(false)
    }
  }

  const actionText = isOutOfStock ? 'Sold out' : isAdding ? 'Adding to bag…' : product.isPreorder ? 'Pre-order this piece' : 'Add to bag'

  return (
    <>
      <div className={styles.productGrid}>
        <section className={styles.visualColumn} aria-label="Product photos and details">
          <div className={styles.gallery} onKeyDown={event => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault()
              selectImage(activeImage + (event.key === 'ArrowRight' ? 1 : -1))
            }
          }}>
            <div className={styles.mainImage}>
              <button type="button" className={styles.imageOpen} disabled={unavailableImage} aria-label={`View full-size photo ${activeImage + 1} of ${product.name}`}
                onClick={() => { if (didSwipe.current) { didSwipe.current = false; return }; setIsLightboxOpen(true); setIsPlaying(false) }}
                onTouchStart={event => { touchRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; didSwipe.current = false }}
                onTouchEnd={event => {
                  if (!touchRef.current) return
                  const x = event.changedTouches[0].clientX - touchRef.current.x
                  const y = event.changedTouches[0].clientY - touchRef.current.y
                  if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y)) { didSwipe.current = true; selectImage(activeImage + (x < 0 ? 1 : -1)) }
                  touchRef.current = null
                }}>
                {unavailableImage ? <span className={styles.imageFallback}><ShoppingBag size={40} strokeWidth={1} />Photo unavailable</span> : <Image src={images[activeImage]} alt={`${product.name} — photo ${activeImage + 1}`} fill priority sizes="(max-width: 767px) 100vw, 55vw" className={styles.productImage} onError={() => setFailedImages(previous => [...previous, images[activeImage]])} />}
              </button>
              <div className={styles.galleryTop}>
                <span className={styles.photoCount} aria-live={isPlaying ? 'off' : 'polite'}>{images.length ? `${String(activeImage + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}` : 'No photos'}</span>
                <div className={styles.galleryActions}>
                  <button type="button" className={styles.iconButton} onClick={shareProduct} aria-label="Share this product"><Share2 size={16} /></button>
                  <WishlistButton productId={product.id} variant="inline" size="sm" className={styles.iconButton} />
                </div>
              </div>
              {images.length > 1 && <>
                <button type="button" className={`${styles.photoArrow} ${styles.previous}`} onClick={() => selectImage(activeImage - 1)} aria-label="Previous product photo"><ChevronLeft size={20} /></button>
                <button type="button" className={`${styles.photoArrow} ${styles.next}`} onClick={() => selectImage(activeImage + 1)} aria-label="Next product photo"><ChevronRight size={20} /></button>
              </>}
              <div className={styles.galleryBottom}>
                {!unavailableImage && <button type="button" className={styles.photoControl} onClick={() => { setIsLightboxOpen(true); setIsPlaying(false) }}><Expand size={14} />View full size</button>}
                {images.length > 1 && !reduceMotion && <button type="button" className={styles.photoControl} onClick={() => setIsPlaying(current => !current)} aria-pressed={isPlaying}>{isPlaying ? <Pause size={14} /> : <Play size={14} />}{isPlaying ? 'Pause' : 'Slideshow'}</button>}
              </div>
            </div>
            {images.length > 1 && <div ref={thumbnailsRef} className={styles.thumbnails} aria-label="Choose a product photo">
              {images.map((image, index) => <button type="button" key={`${image}-${index}`} className={`${styles.thumbnail} ${activeImage === index ? styles.activeThumbnail : ''}`} onClick={() => selectImage(index)} aria-label={`Show photo ${index + 1} of ${images.length}`} aria-pressed={activeImage === index}>
                <Image src={image} alt="" fill sizes="72px" className={styles.thumbnailImage} />
              </button>)}
            </div>}
          </div>

          <div className={styles.productDetails}>
            <div className={styles.sectionEyebrow}>A closer look</div>
            <details open className={styles.accordion}>
              <summary>About this piece<ChevronDown size={17} /></summary>
              <div className={styles.accordionBody}>{product.description || 'Have a question about this piece? Ask the seller for more details.'}</div>
            </details>
            {(product.material || product.careInstructions) && <details className={styles.accordion}>
              <summary>Fabric & care<ChevronDown size={17} /></summary>
              <div className={styles.accordionBody}>{product.material && <p><strong>Material</strong>{product.material}</p>}{product.careInstructions && <p><strong>Care instructions</strong>{product.careInstructions}</p>}</div>
            </details>}
            <details className={styles.accordion}>
              <summary>Delivery, pickup & returns<ChevronDown size={17} /></summary>
              <div className={styles.accordionBody}>
                <p>{product.allowDelivery && product.allowPickup ? 'Delivery and pickup are available. Choose your preferred option at checkout.' : product.allowDelivery ? 'This item is available for delivery.' : product.allowPickup ? 'This item is available for pickup.' : 'Contact the seller to arrange collection or delivery.'}</p>
                {!!product.estimatedDelivery && <p>Estimated delivery: {product.estimatedDelivery} days.</p>}
                <p>For questions about fit, delivery charges, or returns, contact the seller before ordering. <Link href="/terms-conditions">Read our terms</Link>.</p>
              </div>
            </details>
            {product.videoUrl && <details className={styles.accordion}><summary>See it in motion<Play size={16} /></summary><video src={product.videoUrl} controls playsInline preload="none" className={styles.productVideo} /></details>}
          </div>
        </section>

        <div className={styles.purchaseColumn}>
          <header className={styles.productHeader}>
            <div className={styles.productEyebrow}>{product.categories[0]?.name || 'The TrendiZip edit'}{product.isCustomizable && <span>Customizable</span>}</div>
            <h1>{product.name}</h1>
            <div className={styles.byline}>{sellerHref ? <Link href={sellerHref}>By {sellerName}{profile?.isVerified && <BadgeCheck size={14} />}</Link> : <span>By {sellerName}</span>}<span className={styles.bylineDot}>·</span><button type="button" onClick={onReviews}>{reviewSummary.average != null && <><Star size={13} className={styles.goldStar} />{reviewSummary.average.toFixed(1)}</>}{reviewSummary.total ? `${reviewSummary.total} ${reviewSummary.total === 1 ? 'review' : 'reviews'}` : 'No reviews yet'}</button></div>
            <div className={styles.priceLine}><span className={styles.mainPrice}>{money(price)}</span>{onSale && <><del>{money(product.price)}</del><span className={styles.savings}>Save {money(product.price - price)}</span></>}</div>
            <p className={styles.priceNote}>{product.isPreorder ? 'Available to pre-order' : 'Price per item'}{product.estimatedDelivery ? ` · Estimated delivery in ${product.estimatedDelivery} days` : ''}</p>
          </header>

          <div ref={purchaseRef} className={styles.purchasePanel}>
            <div className={styles.panelHeading}><h2>Make it yours</h2><span className={`${styles.stockLabel} ${isOutOfStock ? styles.soldOut : ''}`}><span />{product.isPreorder ? 'Pre-order' : isOutOfStock ? 'Sold out' : product.stockQuantity <= 5 ? `Only ${product.stockQuantity} left` : 'In stock'}</span></div>
            {sizes.length > 0 && <fieldset className={styles.optionGroup}>
              <legend>Size <span>{selectedSize || 'Choose your fit'}</span></legend>
              <button type="button" className={styles.sizeHelp} onClick={() => { setIsSizeHelpOpen(true); trackSizeGuideOpened(product.id) }}><Ruler size={13} />Fit help</button>
              <div className={styles.sizeOptions}>{sizes.map((size, index) => <button type="button" key={size} ref={index === 0 ? sizeRef : undefined} className={`${styles.sizeOption} ${selectedSize === size ? styles.optionSelected : ''}`} aria-pressed={selectedSize === size} aria-invalid={showValidation && missingSize} onClick={() => { setSelectedSize(size); setIsAdded(false) }}>{size}</button>)}</div>
            </fieldset>}
            {colors.length > 0 && <fieldset className={styles.optionGroup}>
              <legend>Color <span>{selectedColorName || 'Choose your favorite'}</span></legend>
              <div className={styles.colorOptions}>{colors.map((color, index) => <button type="button" key={color} ref={index === 0 ? colorRef : undefined} className={`${styles.colorOption} ${selectedColor === color ? styles.optionSelected : ''}`} aria-pressed={selectedColor === color} aria-invalid={showValidation && missingColor} onClick={() => { setSelectedColor(color); setIsAdded(false) }}>
                <span className={styles.colorDot} style={{ backgroundColor: color }} />{getProductColorName(color, index)}{selectedColor === color && <Check size={13} />}
              </button>)}</div>
            </fieldset>}
            <div className={styles.quantityRow}><label htmlFor="product-quantity">Quantity</label><div className={styles.quantityControl}>
              <button type="button" onClick={() => { setQuantity(current => current - 1); setIsAdded(false) }} disabled={quantity <= 1 || isOutOfStock || isAdding} aria-label="Decrease quantity"><Minus size={15} /></button>
              <output id="product-quantity" aria-live="polite">{quantity}</output>
              <button type="button" onClick={() => { setQuantity(current => Math.min(current + 1, maxQuantity)); setIsAdded(false) }} disabled={quantity >= maxQuantity || isOutOfStock || isAdding} aria-label="Increase quantity"><Plus size={15} /></button>
            </div></div>
            <div className={styles.selectionSummary}><span>{selectionLabel || (needsOptions ? 'Choose your options above' : 'Your next favorite piece')}</span><strong>{money(price * quantity)}</strong></div>
            {showValidation && needsOptions && <p className={styles.validation} role="alert">Choose {missingLabel} to continue.</p>}
            <button type="button" className={styles.addButton} onClick={handleAdd} disabled={isAdding || isOutOfStock} aria-busy={isAdding}>{isAdding ? <LoadingMarker /> : <ShoppingBag size={18} />}{actionText}<ArrowRight size={17} /></button>
            {isAdded && <div className={styles.addedNotice} role="status"><span><Check size={14} />Added to your bag</span><Link href="/cart">View bag<ArrowUpRight size={13} /></Link></div>}
            <div className={styles.checkoutNote}><ShieldCheck size={14} />Secure checkout with Mobile Money or card</div>
          </div>

          <div className={styles.fulfillment}>
            {product.allowDelivery && <div><Truck size={18} /><span><strong>Delivery available</strong>Choose your address at checkout</span></div>}
            {product.allowPickup && <div><Package size={18} /><span><strong>Pick it up</strong>Collect directly from the seller</span></div>}
            {!product.allowDelivery && !product.allowPickup && <div><MessageSquare size={18} /><span><strong>Arrange with the seller</strong>Ask about getting your order</span></div>}
          </div>

          <section className={styles.sellerCard} aria-label="About the seller">
            <div className={styles.sellerIdentity}>
              <div className={styles.sellerAvatar}>{profile?.businessImage ? <Image src={profile.businessImage} alt="" fill sizes="44px" className={styles.avatarImage} /> : sellerName.charAt(0)}</div>
              <div><span className={styles.sectionEyebrow}>Meet your seller</span><h2>{sellerName}{profile?.isVerified && <BadgeCheck size={15} aria-label="Verified seller" />}</h2></div>
              {sellerHref && <Link href={sellerHref} className={styles.storeLink} aria-label={`Visit ${sellerName}'s store`}><ArrowUpRight size={19} /></Link>}
            </div>
            {profile?.location && <p className={styles.sellerLocation}><MapPin size={13} /><span>{profile.location}</span></p>}
            {isOwner ? <p className={styles.ownerNote}>This is your product listing.</p> : <button type="button" className={styles.contactButton} onClick={onContact}><MessageSquare size={15} />Ask the seller a question<ArrowRight size={14} /></button>}
          </section>
        </div>
      </div>

      {!purchaseVisible && !isLightboxOpen && !isSizeHelpOpen && <div className={styles.mobileBar}>
        <div><span>{selectionLabel || product.name}</span><strong>{money(price * quantity)}</strong></div>
        <button type="button" onClick={handleAdd} disabled={isAdding || isOutOfStock}>{isAdding ? <LoadingMarker /> : <ShoppingBag size={16} />}{isOutOfStock ? 'Sold out' : needsOptions ? 'Choose options' : isAdding ? 'Adding…' : product.isPreorder ? 'Pre-order' : 'Add to bag'}</button>
      </div>}

      <Dialog open={isLightboxOpen} onOpenChange={setIsLightboxOpen}>
        <DialogContent className={styles.lightbox} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); selectImage(activeImage + (event.key === 'ArrowRight' ? 1 : -1)) } }}>
          <DialogTitle>{product.name}</DialogTitle><DialogDescription>Photo {activeImage + 1} of {images.length}. Use the arrows to explore every angle.</DialogDescription>
          <div className={styles.lightboxImage}>{!unavailableImage ? <Image src={images[activeImage]} alt={`${product.name} — full-size photo ${activeImage + 1}`} fill sizes="95vw" className={styles.productImage} /> : <div className={styles.imageFallback}>Photo unavailable</div>}</div>
          {images.length > 1 && <div className={styles.lightboxControls}><button type="button" onClick={() => selectImage(activeImage - 1)} aria-label="Previous full-size photo"><ChevronLeft size={20} /></button><span>{activeImage + 1} / {images.length}</span><button type="button" onClick={() => selectImage(activeImage + 1)} aria-label="Next full-size photo"><ChevronRight size={20} /></button></div>}
        </DialogContent>
      </Dialog>

      <Dialog open={isSizeHelpOpen} onOpenChange={setIsSizeHelpOpen}>
        <DialogContent className={styles.fitDialog}>
          <div className={styles.fitIcon}><Ruler size={24} /></div><DialogTitle>Find your best fit</DialogTitle><DialogDescription>A little measuring makes all the difference.</DialogDescription>
          <ol className={styles.fitSteps}><li><span>01</span><div><strong>Start with a piece you love</strong><p>Use a similar garment that fits you comfortably.</p></div></li><li><span>02</span><div><strong>Compare the measurements</strong><p>Lay it flat and measure its width and length. For fitted styles, check bust or chest, waist, and hips too.</p></div></li><li><span>03</span><div><strong>Confirm with the seller</strong><p>Sizes can vary by designer. Ask {sellerName} for the measurements of your preferred size.</p></div></li></ol>
          <p className={styles.fitNote}><Clock size={15} />This seller has not supplied a measurement chart for this listing.</p>
          {!isOwner && <button type="button" className={styles.addButton} onClick={() => { setIsSizeHelpOpen(false); onContact() }}><MessageSquare size={16} />Ask about sizing<ArrowRight size={16} /></button>}
        </DialogContent>
      </Dialog>
    </>
  )
}
