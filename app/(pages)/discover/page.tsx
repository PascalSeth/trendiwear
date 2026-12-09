import { prisma } from '@/lib/prisma';
import DiscoverClient from './DiscoverClient';
import { Metadata } from 'next';
import { JsonLd } from '@/components/seo';

export const metadata: Metadata = {
  title: "Discover Fashion Designers, Tailors & Studios in Ghana | TrendiZip",
  description: "Discover expert fashion designers, bespoke tailors, and creative studios across Accra, Kumasi & Ghana. Explore lookbooks, custom Ankara & Kente styling, and book directly online.",
  keywords: [
    "discover fashion designers Ghana", "tailors in Accra", "fashion designers Ghana",
    "fashion designers Accra", "bespoke tailoring Ghana", "bespoke tailoring Accra",
    "custom dresses Ghana", "seamstress Ghana", "African fashion designers Ghana",
    "Kente styling Ghana", "Ankara sewing Ghana", "made in Ghana fashion",
    "book tailor online Ghana", "TrendiZip discover"
  ],
  alternates: {
    canonical: 'https://trendizip.com/discover',
  },
  openGraph: {
    title: "Discover Fashion Designers & Studios in Ghana | TrendiZip",
    description: "Discover top fashion designers, bespoke tailors, and creative studios in Accra, Kumasi & across Ghana.",
    url: 'https://trendizip.com/discover',
    siteName: 'TrendiZip',
    locale: 'en_GH',
    type: 'website',
  },
};

export default async function DiscoverPage() {
  const professionals = await prisma.professionalProfile.findMany({
    where: {
      user: {
        isActive: true,
      },
    },
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          image: true,
          email: true,
          professionalServices: {
            select: {
              price: true,
            },
            take: 10,
          },
          _count: {
            select: {
              products: true,
              professionalServices: true,
            },
          },
        },
      },
      specialization: {
        select: {
          name: true,
        },
      },
      portfolioCollections: {
        select: {
          id: true,
          name: true,
          coverImage: true,
          images: true,
        },
        take: 3,
      },
    },
    orderBy: {
      completedOrders: 'desc',
    },
  });

  const initialData = JSON.parse(JSON.stringify(professionals));

  const discoverSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Discover Fashion Designers & Tailors in Ghana",
    "description": "Curated directory of fashion designers, bespoke tailors, and creative studios across Ghana.",
    "url": "https://trendizip.com/discover",
    "numberOfItems": professionals.length,
    "itemListElement": professionals.slice(0, 20).map((prof, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "LocalBusiness",
        "@id": `https://trendizip.com/tz/${prof.slug}`,
        "name": prof.businessName || `${prof.user.firstName} ${prof.user.lastName}`,
        "url": `https://trendizip.com/tz/${prof.slug}`,
        "image": prof.user.image || prof.coverImage || undefined,
        "description": `${prof.specialization?.name || 'Fashion'} specialist available for bespoke tailoring in Ghana.`,
        "address": {
          "@type": "PostalAddress",
          "addressCountry": "GH"
        },
        "areaServed": { "@type": "Country", "name": "Ghana" },
        ...(prof.rating && prof.totalReviews ? {
          "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": prof.rating.toFixed(1),
            "reviewCount": prof.totalReviews,
            "bestRating": "5",
            "worstRating": "1"
          }
        } : {}),
      }
    }))
  };

  return (
    <>
      <JsonLd schema={discoverSchema} />
      <DiscoverClient initialProfessionals={initialData} />
    </>
  );
}
