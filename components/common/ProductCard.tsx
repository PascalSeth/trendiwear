'use client';

import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { BadgeCheck, ChevronLeft, ChevronRight, Shirt, Star } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { WishlistButton } from '@/components/ui/wishlist-button';
import { AddToCartButton } from '@/components/ui/add-to-cart-button';
import { QuickAddModal } from '@/components/common/QuickAddModal';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  item: {
    id: string;
    slug?: string;
    name: string;
    images: string[];
    price: number;
    currency: string;
    categories?: { name: string; slug: string }[];
    category?: string | { name: string; slug: string };
    isNew?: boolean;
    isPreorder?: boolean;
    estimatedDelivery?: number;
    stockQuantity: number;
    professional: {
      firstName: string;
      lastName: string;
      professionalProfile?: {
        businessName?: string;
        businessImage?: string;
        rating?: number;
        isVerified?: boolean;
      };
    };
    effectivePrice?: number;
    isDiscountActive?: boolean;
    discountAmount?: number;
    discountPercentage?: number | null;
    discountEndDate?: string | null;
    sizes?: string[];
    colors?: string[];
    createdAt?: string | Date;
  };
  index: number;
  hrefOverride?: string;
}

export const ProductCard = ({ item, index, hrefOverride }: ProductCardProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  const images = item.images.filter(Boolean);
  const imageCount = images.length;

  useEffect(() => {
    if (!isHovered || isFocused || isQuickAddOpen || reduceMotion || imageCount < 2) return;

    const interval = window.setInterval(() => {
      setSelectedImage((current) => (current + 1) % imageCount);
    }, 1800);

    return () => window.clearInterval(interval);
  }, [isHovered, isFocused, isQuickAddOpen, reduceMotion, imageCount]);
  const activeIndex = selectedImage < images.length ? selectedImage : 0;
  const activeImage = images[activeIndex];
  const imageUnavailable = !activeImage || failedImages.includes(activeImage);
  const profile = item.professional.professionalProfile;
  const sellerName = profile?.businessName || `${item.professional.firstName} ${item.professional.lastName}`.trim();
  const categoryName = item.categories?.[0]?.name || (typeof item.category === 'string' ? item.category : item.category?.name) || 'Fashion';
  const sizes = Array.from(new Set(item.sizes?.filter(Boolean) || []));
  const colors = Array.from(new Set(item.colors?.filter(Boolean) || []));
  const hasVariations = sizes.length > 0 || colors.length > 0;
  const isOutOfStock = item.stockQuantity <= 0 && !item.isPreorder;
  const age = item.createdAt ? Date.now() - new Date(item.createdAt).getTime() : null;
  const isNew = age !== null ? age >= 0 && age < 7 * 24 * 60 * 60 * 1000 : item.isNew;
  const price = item.isDiscountActive ? (item.effectivePrice ?? item.price) : item.price;
  const isOnSale = Boolean(item.isDiscountActive && price < item.price);
  const saving = isOnSale ? Math.round(((item.price - price) / item.price) * 100) : 0;
  const rating = Number(profile?.rating);
  const hasRating = Number.isFinite(rating) && rating > 0 && rating <= 5;
  const productHref = hrefOverride || `/shopping/products/${item.slug || item.id}`;
  const currency = ['GHS', 'GH₵', '₵'].includes(item.currency.trim()) ? 'GH₵' : item.currency.trim();
  const formatPrice = (value: number) => `${currency}${/^[A-Z]{3}$/.test(currency) ? ' ' : ''}${value.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const changeImage = (direction: number) => {
    setSelectedImage((activeIndex + direction + images.length) % images.length);
  };

  return (
    <>
      <article
        className={styles.card}
        aria-label={item.name}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        onFocusCapture={() => setIsFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocused(false);
        }}
      >
        <div className={styles.media}>
          <Link href={productHref} className={styles.imageLink} aria-label={`View ${item.name}`}>
            {imageUnavailable ? (
              <div className={styles.placeholder}>
                <Shirt size={36} strokeWidth={1} aria-hidden="true" />
                <span>Discover this piece</span>
              </div>
            ) : (
              <Image
                src={activeImage}
                alt={`${item.name}${activeIndex > 0 ? ` — view ${activeIndex + 1}` : ''}`}
                fill
                sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, (max-width: 1279px) 25vw, 300px"
                loading={index < 4 ? 'eager' : 'lazy'}
                className={styles.image}
                onError={() => setFailedImages((previous) => [...previous, activeImage])}
              />
            )}
            <span className={styles.imageShade} aria-hidden="true" />
          </Link>

          <div className={styles.badges}>
            {isOutOfStock ? (
              <span className={`${styles.badge} ${styles.soldOut}`}>Sold out</span>
            ) : (
              <>
                {isOnSale && <span className={`${styles.badge} ${styles.sale}`}>{saving > 0 ? `−${saving}%` : 'Sale'}</span>}
                {item.isPreorder ? (
                  <span className={`${styles.badge} ${styles.preorder}`}>Pre-order</span>
                ) : isNew ? (
                  <span className={`${styles.badge} ${styles.newArrival}`}>New in</span>
                ) : !isOnSale ? <span className={`${styles.badge} ${styles.category}`}>{categoryName}</span> : null}
              </>
            )}
          </div>

          <WishlistButton productId={item.id} variant="inline" size="sm" className={styles.wishlist} />

          {images.length > 1 && (
            <div className={styles.gallery} role="group" aria-label={`Photos of ${item.name}`}>
              <button type="button" onClick={() => changeImage(-1)} aria-label={`Previous photo of ${item.name}`}><ChevronLeft size={14} aria-hidden="true" /></button>
              <span className="sr-only" aria-live={isHovered && !isFocused ? 'off' : 'polite'} aria-atomic="true">Photo {activeIndex + 1} of {images.length}</span>
              <button type="button" onClick={() => changeImage(1)} aria-label={`Next photo of ${item.name}`}><ChevronRight size={14} aria-hidden="true" /></button>
            </div>
          )}
        <div className={styles.details}>
          <div className={styles.sellerRow}>
            <p className={styles.seller}>
              <span>by {sellerName}</span>
              {profile?.isVerified && <BadgeCheck size={12} className={styles.verified} aria-label="Verified seller" />}
            </p>
            {hasRating && (
              <span className={styles.rating} title={`Seller rating: ${rating.toFixed(1)} out of 5`} aria-label={`Seller rated ${rating.toFixed(1)} out of 5`}>
                <Star size={12} aria-hidden="true" />{rating.toFixed(1)}
              </span>
            )}
          </div>

          <Link href={productHref} className={styles.titleLink}><h3 className={styles.title}>{item.name}</h3></Link>

          <div className={styles.bottomRow}>
            <div className={styles.priceRow}>
              <span className={styles.price}>{formatPrice(price)}</span>
              {isOnSale && <del className={styles.originalPrice}>{formatPrice(item.price)}</del>}
            </div>
            <AddToCartButton
              productId={item.id}
              variant="card"
              size="sm"
              showText={false}
              addLabel={item.isPreorder ? 'Pre-order' : hasVariations ? 'Choose options' : 'Add to bag'}
              isOutOfStock={isOutOfStock}
              hasVariations={hasVariations}
              onShowSelection={() => setIsQuickAddOpen(true)}
            />
          </div>
        </div>
        </div>
      </article>
      <QuickAddModal isOpen={isQuickAddOpen} onClose={() => setIsQuickAddOpen(false)} product={item} />
    </>
  );
};
