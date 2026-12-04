'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ArrowRight, BadgeCheck, Check, ChevronRight,  MessageSquare, Reply, Star } from 'lucide-react'
import { toast } from 'sonner'
import { ChatDrawer } from '@/app/components/chat/ChatDrawer'
import ProductReviewForm from '@/components/reviews/ProductReviewForm'
import { ProductCard } from '@/components/common/ProductCard'
import ProductExperience from './ProductExperience'
import type { ProductClientProps, Review } from './product-types'
import styles from './ProductPage.module.css'

export default function ProductClient({ initialProduct: product, initialReviews, isLoggedIn, hasPurchased, hasReviewed, relatedProducts = [], reviewSummary }: ProductClientProps) {
  const router = useRouter()
  const { data: session } = useSession()
  const [reviews, setReviews] = useState<Review[]>(initialReviews)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)
  const [reviewPage, setReviewPage] = useState(1)
  const [isLoadingReviews, setIsLoadingReviews] = useState(false)
  const reviewsRef = useRef<HTMLElement>(null)
  const replyPending = useRef(false)
  const sellerUserId = product.professional.userId || product.professional.id
  const profile = product.professional.professionalProfile
  const sellerName = profile?.businessName || `${product.professional.firstName} ${product.professional.lastName}`.trim()
  const isOwner = Boolean(session?.user?.id && session.user.id === sellerUserId)
  const summary = reviewSummary || { average: initialReviews.length ? initialReviews.reduce((sum, review) => sum + review.rating, 0) / initialReviews.length : null, total: initialReviews.length }

  useEffect(() => { setReviews(initialReviews); setReviewPage(1) }, [initialReviews])

  const signIn = () => router.push(`/auth/signin?callbackUrl=${encodeURIComponent(window.location.pathname)}`)
  const contactSeller = () => {
    if (!session?.user) {
      toast.info('Sign in to message the seller', { action: { label: 'Sign in', onClick: signIn } })
      return
    }
    if (!isOwner) setIsChatOpen(true)
  }

  const handleReplySubmit = async (reviewId: string) => {
    if (!replyContent.trim() || replyPending.current) return
    if (!isLoggedIn) { signIn(); return }
    replyPending.current = true
    setIsSubmittingReply(true)
    try {
      const response = await fetch('/api/reviews/replies', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewId, comment: replyContent }) })
      const reply = await response.json()
      if (!response.ok) throw new Error('Could not post your reply. Please try again.')
      setReviews(current => current.map(review => review.id === reviewId ? { ...review, replies: [...(review.replies || []), reply] } : review))
      setReplyContent('')
      setReplyingTo(null)
      toast.success('Reply posted')
    } catch {
      toast.error('Could not post your reply. Please try again.')
    } finally {
      replyPending.current = false
      setIsSubmittingReply(false)
    }
  }

  const loadMoreReviews = async () => {
    if (isLoadingReviews) return
    setIsLoadingReviews(true)
    try {
      const response = await fetch(`/api/reviews?targetId=${product.id}&targetType=PRODUCT&page=${reviewPage + 1}&limit=10`)
      if (!response.ok) throw new Error('Could not load reviews')
      const data = await response.json()
      setReviews(current => [...current, ...data.reviews.filter((review: Review) => !current.some(existing => existing.id === review.id))])
      setReviewPage(current => current + 1)
    } catch {
      toast.error('Could not load more reviews. Please try again.')
    } finally { setIsLoadingReviews(false) }
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/shopping">Shop</Link><ChevronRight size={12} />
          {product.categories[0]?.slug && <><Link href={`/shopping/categories/${product.categories[0].slug}`}>{product.categories[0].name}</Link><ChevronRight size={12} /></>}
          <span aria-current="page">{product.name}</span>
        </nav>

        <ProductExperience product={product} reviewSummary={summary} onReviews={() => reviewsRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })} onContact={contactSeller} isOwner={isOwner} />

        <section ref={reviewsRef} className={styles.reviewsSection} aria-labelledby="product-reviews-heading">
          <div className={styles.sectionHeader}><div><span className={styles.sectionEyebrow}>From the people who wear it</span><h2 id="product-reviews-heading">Real pieces. Real opinions.</h2></div><span className={styles.reviewCount}>{summary.total} {summary.total === 1 ? 'review' : 'reviews'}</span></div>
          <div className={styles.reviewsGrid}>
            <aside className={styles.reviewSummary}>
              {summary.average != null ? <><div className={styles.ratingNumber}>{summary.average.toFixed(1)}<span>/ 5</span></div><div className={styles.reviewStars} aria-label={`Rated ${summary.average.toFixed(1)} out of 5`}>{[1, 2, 3, 4, 5].map(star => <Star key={star} size={17} fill={star <= Math.round(summary.average || 0) ? 'currentColor' : 'none'} />)}</div><p>Based on {summary.total} product {summary.total === 1 ? 'review' : 'reviews'}.</p></> : <><MessageSquare size={27} strokeWidth={1.5} /><h3>Your experience matters</h3><p>Help the next shopper with an honest take on the fit, fabric, and feel.</p></>}
              <div className={styles.reviewEligibility}>
                {hasReviewed ? <p><Check size={16} />Thank you for sharing your review.</p> : isLoggedIn && hasPurchased ? <ProductReviewForm productId={product.id} isLoggedIn hasPurchased hasReviewed={false} onSuccess={() => router.refresh()} /> : <><BadgeCheck size={17} /><p>Reviews are open to customers who have received this item.</p>{!isLoggedIn && <button type="button" onClick={signIn}>Sign in to review<ArrowRight size={13} /></button>}</>}
              </div>
            </aside>

            <div className={styles.reviewList}>
              {reviews.length ? reviews.map(review => <article key={review.id} className={styles.reviewCard}>
                <div className={styles.reviewTop}><div className={styles.reviewer}><div className={styles.reviewerAvatar}>{review.user.profileImage ? <Image src={review.user.profileImage} alt="" width={36} height={36} /> : `${review.user.firstName?.[0] || ''}${review.user.lastName?.[0] || ''}`}</div><div><strong>{review.user.firstName} {review.user.lastName?.[0]}.</strong><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</time></div></div><div className={styles.reviewStars} aria-label={`${review.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map(star => <Star key={star} size={13} fill={star <= review.rating ? 'currentColor' : 'none'} />)}</div></div>
                {review.isVerified && <span className={styles.verifiedPurchase}><BadgeCheck size={12} />Verified purchase</span>}
                {review.title && <h3>{review.title}</h3>}
                {review.comment && <p className={styles.reviewText}>{review.comment}</p>}
                {!!review.images?.length && <div className={styles.reviewPhotos}>{review.images.map((image, index) => <a key={`${image}-${index}`} href={image} target="_blank" rel="noopener noreferrer" aria-label={`Open customer photo ${index + 1}`}><Image src={image} alt={`Customer photo ${index + 1}`} width={64} height={72} /></a>)}</div>}
                <button type="button" className={styles.replyToggle} onClick={() => { if (!isLoggedIn) { toast.info('Sign in to join the conversation', { action: { label: 'Sign in', onClick: signIn } }); return }; setReplyingTo(replyingTo === review.id ? null : review.id); setReplyContent('') }}><Reply size={13} />{replyingTo === review.id ? 'Cancel reply' : 'Reply'}</button>
                {replyingTo === review.id && <form className={styles.replyForm} onSubmit={event => { event.preventDefault(); handleReplySubmit(review.id) }}><label className="sr-only" htmlFor={`reply-${review.id}`}>Your reply</label><input id={`reply-${review.id}`} value={replyContent} onChange={event => setReplyContent(event.target.value)} placeholder="Write a reply…" disabled={isSubmittingReply} /><button type="submit" disabled={isSubmittingReply || !replyContent.trim()}>{isSubmittingReply ? <><LoadingMarker />Sending…</> : 'Send'}</button></form>}
                {review.replyText && <div className={styles.reviewReply}><strong>{review.replyUser?.firstName || sellerName}<span>Seller reply</span></strong><p>{review.replyText}</p></div>}
                {review.replies?.map(reply => <div key={reply.id} className={styles.reviewReply}><strong>{reply.user.firstName}{reply.user.id === sellerUserId && <span>Seller</span>}</strong><p>{reply.comment}</p></div>)}
              </article>) : <div className={styles.emptyReviews}><div className={styles.emptyReviewIcon}><Star size={28} strokeWidth={1.2} /></div><h3>A new favorite, waiting for its first review.</h3><p>Once you’ve received your piece, come back and tell us how it fits into your wardrobe.</p></div>}
              {reviews.length < summary.total && <button type="button" className={styles.moreReviews} onClick={loadMoreReviews} disabled={isLoadingReviews}>{isLoadingReviews ? <LoadingMarker /> : null}{isLoadingReviews ? <><LoadingMarker />Loading reviews…</> : 'Load more reviews'}</button>}
            </div>
          </div>
        </section>

        {relatedProducts.length > 0 && <section className={styles.relatedSection} aria-labelledby="related-products-heading"><div className={styles.sectionHeader}><div><span className={styles.sectionEyebrow}>Keep discovering</span><h2 id="related-products-heading">More to fall for</h2></div><Link href="/shopping">Explore the shop<ArrowRight size={15} /></Link></div><div className={styles.relatedGrid}>{relatedProducts.map((item, index) => <ProductCard key={item.id} item={item} index={index} />)}</div></section>}
      </div>
      <ChatDrawer isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} professionalId={sellerUserId} professionalName={sellerName} professionalImage={profile?.businessImage} currentUserId={session?.user?.id || ''} />
    </main>
  )
}
