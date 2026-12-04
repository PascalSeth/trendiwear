interface ProductPricing {
  price: number;
  isOnSale?: boolean;
  discountPrice?: number | null;
  discountPercentage?: number | null;
  discountStartDate?: string | Date | null;
  discountEndDate?: string | Date | null;
}

export function getProductPricing(product: ProductPricing, now = Date.now()) {
  const withinDates = (!product.discountStartDate || new Date(product.discountStartDate).getTime() <= now)
    && (!product.discountEndDate || new Date(product.discountEndDate).getTime() >= now);
  let effectivePrice = product.price;

  if (product.isOnSale && withinDates) {
    if (product.discountPrice != null && product.discountPrice > 0 && product.discountPrice < product.price) {
      effectivePrice = product.discountPrice;
    } else if (product.discountPercentage != null && product.discountPercentage > 0 && product.discountPercentage <= 100) {
      effectivePrice = product.price * (1 - product.discountPercentage / 100);
    }
  }

  effectivePrice = Math.round(effectivePrice * 100) / 100;
  return {
    effectivePrice,
    isDiscountActive: effectivePrice < product.price,
    discountAmount: Math.round((product.price - effectivePrice) * 100) / 100,
  };
}

export function formatProductPrice(value: number, currency: string) {
  const symbol = ['GHS', 'GH₵', '₵'].includes(currency.trim()) ? 'GH₵' : currency.trim();
  return `${symbol}${/^[A-Z]{3}$/.test(symbol) ? ' ' : ''}${value.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const colorNames: Record<string, string> = {
  '#000000': 'Black', '#000': 'Black', '#ffffff': 'White', '#fff': 'White',
  '#f5f5dc': 'Beige', '#78350f': 'Brown', '#6b7280': 'Grey', '#1e3a8a': 'Navy',
  '#2563eb': 'Royal blue', '#38bdf8': 'Sky blue', '#065f46': 'Emerald',
  '#16a34a': 'Green', '#65a30d': 'Olive', '#eab308': 'Gold', '#f97316': 'Orange',
  '#dc2626': 'Red', '#800020': 'Burgundy', '#491818': 'Oxblood',
  '#ec4899': 'Pink', '#9333ea': 'Purple',
};

export function getProductColorName(color: string, index: number) {
  const normalized = color.trim().toLowerCase();
  return colorNames[normalized] || (/^[a-z]+$/i.test(normalized)
    ? normalized.charAt(0).toUpperCase() + normalized.slice(1)
    : `Color ${index + 1}`);
}
