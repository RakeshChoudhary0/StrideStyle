import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { SiInstagram } from "@icons-pack/react-simple-icons";

interface InstaPost {
  id: number;
  imgUrl: string;
  postUrl: string;
  productName: string;
  productSlug: string;
}

const INSTA_FEED: InstaPost[] = [
  {
    id: 1,
    imgUrl:
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&auto=format&fit=crop&q=80",
    postUrl: "https://instagram.com",
    productName: "Heavyweight Boxy Tee — Off-White",
    productSlug: "/products/heavyweight-boxy-tee",
  },
  {
    id: 2,
    imgUrl:
      "https://images.unsplash.com/photo-1509281373149-e957c6296406?w=600&auto=format&fit=crop&q=80",
    postUrl: "https://instagram.com",
    productName: "Relaxed French Terry Trackpants",
    productSlug: "/products/relaxed-french-terry-trackpants",
  },
  {
    id: 3,
    imgUrl:
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=600&auto=format&fit=crop&q=80",
    postUrl: "https://instagram.com",
    productName: "Drop-Shoulder Essential Tee",
    productSlug: "/products/drop-shoulder-essential-tee",
  },
  {
    id: 4,
    imgUrl:
      "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=600&auto=format&fit=crop&q=80",
    postUrl: "https://instagram.com",
    productName: "Straight-Leg Nylon Trackpants",
    productSlug: "/products/straight-leg-nylon-trackpants",
  },
  {
    id: 5,
    imgUrl:
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&auto=format&fit=crop&q=80",
    postUrl: "https://instagram.com",
    productName: "Oversized Washed Charcoal Tee",
    productSlug: "/products/oversized-washed-charcoal-tee",
  },
  {
    id: 6,
    imgUrl:
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&auto=format&fit=crop&q=80",
    postUrl: "https://instagram.com",
    productName: "Tapered Fleece Trackpants — Black",
    productSlug: "/products/tapered-fleece-trackpants",
  },
];

export default function Footer() {
  return (
    <footer className="w-full bg-zinc-50 text-zinc-950 border-t border-zinc-200 antialiased">
      {/* PART 1: INSTAGRAM LOOKBOOK */}
      <section
        aria-labelledby="instagram-heading"
        className="w-full max-w-7xl mx-auto px-4 md:px-8 pt-16 md:pt-20 pb-14"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 md:mb-12">
          <div className="text-center md:text-left space-y-2">
            <span className="text-[11px] font-semibold tracking-[0.25em] text-zinc-500 uppercase block">
              Community &amp; Lookbook
            </span>
            <h2
              id="instagram-heading"
              className="text-3xl md:text-5xl font-black uppercase tracking-tight text-zinc-950 font-streethead"
            >
              Wear The Look
            </h2>
          </div>

          <div className="flex justify-center md:justify-end">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2.5 border border-zinc-950 bg-zinc-50 px-5 py-2.5 text-xs font-bold tracking-widest text-zinc-950 uppercase transition-colors duration-200 hover:bg-zinc-950 hover:text-white"
            >
              <SiInstagram size={14} />
              <span>@STRIDESTYLE</span>
              <ArrowUpRight
                size={14}
                className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          </div>
        </div>

        {/* Responsive Track: Horizontal Snap Carousel (Mobile) -> 6-Col Grid (Desktop) */}
        <div className="flex md:grid md:grid-cols-6 gap-3 md:gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {INSTA_FEED.map((post) => (
            <div
              key={post.id}
              className="group relative min-w-[70vw] sm:min-w-[44vw] md:min-w-0 aspect-[4/5] bg-zinc-100 border border-zinc-200 overflow-hidden snap-center"
            >
              <a
                href={post.postUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`View ${post.productName} on Instagram`}
                className="relative block w-full h-full"
              >
                <Image
                  src={post.imgUrl}
                  alt={post.productName}
                  fill
                  sizes="(max-width: 640px) 70vw, (max-width: 768px) 44vw, 17vw"
                  className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute top-3 right-3 bg-white/95 text-zinc-950 p-2 border border-zinc-200 transition-transform duration-200 group-hover:scale-105">
                  <SiInstagram size={13} />
                </div>
              </a>

              <Link
                href={post.productSlug}
                className="absolute inset-x-0 bottom-0 bg-white/95 border-t border-zinc-200 px-3 py-2.5 flex items-center justify-between gap-2 transition-transform duration-300 md:translate-y-full md:group-hover:translate-y-0 hover:bg-zinc-950 hover:text-white"
              >
                <span className="text-[11px] font-semibold tracking-tight truncate">
                  {post.productName}
                </span>
                <ArrowUpRight size={13} className="shrink-0" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* PART 2: SEO EDITORIAL STORY & FOOTER UTILITY */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-12 pb-14 border-t border-zinc-200 space-y-12">
        {/* SEO Brand & Fabric Architecture Block */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 pb-12 border-b border-zinc-200 text-xs md:text-[13px] text-zinc-600 leading-relaxed">
          <article className="space-y-3">
            <h3 className="text-xs font-bold tracking-[0.2em] text-zinc-950 uppercase font-streethead">
              Heavyweight Trackpants &amp; Everyday T-Shirts — Crafted for Daily
              Comfort
            </h3>
            <p>
              StrideStyle manufactures minimal, high-density cotton apparel
              engineered for all-day movement and structure. From relaxed-fit
              fleece and French terry trackpants to heavyweight round-neck
              t-shirts, structured polos, and modern chain-neck tees, every
              silhouette is built around breathable fabric weight, clean drape,
              and lasting color retention.
            </p>
            <p>
              Designed as versatile, gender-neutral wardrobe staples, our
              collections offer effortless fits across men&apos;s, women&apos;s,
              and kids&apos; daily essentials without unnecessary branding or
              stiff tailoring.
            </p>
          </article>

          <article className="space-y-3">
            <h3 className="text-xs font-bold tracking-[0.2em] text-zinc-950 uppercase font-streethead">
              Direct-From-Manufacturer Quality &amp; Fabric Standards
            </h3>
            <p>
              Every garment is produced in-house with pre-shrunk, combed cotton
              blends and reinforced stitching so your daily rotation holds its
              shape wash after wash—whether styled for travel, training, or
              laid-back streetwear.
            </p>
            <ul className="space-y-2 text-zinc-600 pt-1">
              <li className="flex items-start gap-2">
                <Check size={14} className="text-zinc-950 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-zinc-900">
                    Structured Trackpants:
                  </strong>{" "}
                  Relaxed and tapered silhouettes with soft-touch waistbands and
                  deep utility pockets.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={14} className="text-zinc-950 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-zinc-900">
                    Essential T-Shirt Cuts:
                  </strong>{" "}
                  Classic round necks, chain-neck finishes, and breathable
                  everyday polos in solid tones.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={14} className="text-zinc-950 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-zinc-900">
                    Inclusive Unisex Sizing:
                  </strong>{" "}
                  Consistent size grading tailored for men, women, and kids.
                </span>
              </li>
            </ul>
          </article>
        </div>

        {/* Lean Core Navigation */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-10 border-b border-zinc-200">
          <div className="space-y-1.5">
            <Link
              href="/"
              className="text-lg font-black uppercase tracking-wider text-zinc-950 font-streethead"
            >
              STRIDESTYLE
            </Link>
            <p className="text-xs text-zinc-500">
              Minimalist Trackpants &amp; T-Shirts. Engineered for Comfort.
            </p>
          </div>

          <nav
            aria-label="Footer Navigation"
            className="flex flex-wrap gap-x-8 gap-y-3 text-xs font-semibold uppercase tracking-wider text-zinc-600"
          >
            <Link
              href="/shop"
              className="hover:text-zinc-950 transition-colors"
            >
              Shop All
            </Link>
            <Link
              href="/shop?category=trackpants"
              className="hover:text-zinc-950 transition-colors"
            >
              Trackpants
            </Link>
            <Link
              href="/shop?category=tshirts"
              className="hover:text-zinc-950 transition-colors"
            >
              T-Shirts
            </Link>
            <Link
              href="/account"
              className="hover:text-zinc-950 transition-colors"
            >
              Track Order
            </Link>
            <Link
              href="/policies/size-guide"
              className="hover:text-zinc-950 transition-colors"
            >
              Size Guide
            </Link>
            <Link
              href="/policies/shipping"
              className="hover:text-zinc-950 transition-colors"
            >
              Shipping
            </Link>
            <Link
              href="/policies/returns"
              className="hover:text-zinc-950 transition-colors"
            >
              Returns
            </Link>
          </nav>
        </div>

        {/* Copyright & Legal Sub-Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-zinc-500 tracking-widest uppercase">
          <p className="text-zinc-600">
            © 2026 STRIDESTYLE. ALL RIGHTS RESERVED.
          </p>
          <div className="flex items-center gap-6">
            <Link
              href="/policies/privacy"
              className="hover:text-zinc-950 transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/policies/terms"
              className="hover:text-zinc-950 transition-colors"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
