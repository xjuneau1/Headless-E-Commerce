"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import toProductUrl from "@/app/lib/utils/toProductUrl";

function withProductIdQuery(url: string, productId: number): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}id=${encodeURIComponent(String(productId))}`;
}

function formatPrice(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getProductStartingPriceText(product: StorefrontProduct): string {
  const sale = product.prices?.salePrice?.value;
  const base = product.prices?.price?.value;
  const defaultValue = sale ?? base ?? null;
  if (typeof defaultValue === "number") {
    return `Starting at ${formatPrice(defaultValue)}`;
  }

  const variants = ((product as any)?.variants?.edges ?? [])
    .map((e: any) => e?.node)
    .filter(Boolean);
  const fallbackValue = variants
    .map((variant: any) => {
      const variantSale = variant?.prices?.salePrice?.value;
      const variantBase = variant?.prices?.price?.value;
      const value = variantSale ?? variantBase ?? null;
      return typeof value === "number" ? value : null;
    })
    .find((v: number | null): v is number => v != null);

  if (fallbackValue != null) {
    return `Starting at ${formatPrice(fallbackValue)}`;
  }

  return "Starting at Price unavailable";
}

const COPIES = 3;

export default function Featured({
  featured,
}: {
  featured: StorefrontProduct[];
}) {
  const count = featured?.length ?? 0;
  const [activeIdx, setActiveIdx] = useState(0);
  const [highlightStep, setHighlightStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  // rawIndexRef tracks the actual scroll position across the tripled list
  const rawIndexRef = useRef(count);
  const GAP = 20;

  // Triple items so we can scroll infinitely in both directions
  const loopItems = useMemo(
    () => Array.from({ length: COPIES }, () => featured).flat(),
    [featured]
  );

  const getItemWidth = useCallback((): number => {
    const first = containerRef.current?.children[0] as HTMLElement | undefined;
    return first ? first.offsetWidth + GAP : 320;
  }, []);

  const navigateTo = useCallback((rawTarget: number, opts?: { resetHighlight?: boolean }) => {
    const container = containerRef.current;
    if (!container || count === 0) return;

    rawIndexRef.current = rawTarget;
    const display = ((rawTarget % count) + count) % count;
    setActiveIdx(display);
    if (opts?.resetHighlight ?? true) setHighlightStep(0);

    const itemWidth = getItemWidth();
    container.scrollTo({ left: rawTarget * itemWidth, behavior: "smooth" });

    // After the scroll animation, silently snap back to the middle copy
    // so we always have room to scroll in both directions.
    const normalized = display + count;
    if (normalized !== rawTarget) {
      const snap = rawTarget;
      setTimeout(() => {
        if (rawIndexRef.current !== snap || !containerRef.current) return;
        containerRef.current.scrollLeft = normalized * itemWidth;
        rawIndexRef.current = normalized;
      }, 420);
    }
  }, [count, getItemWidth]);

  // Scroll to the start of the middle copy on mount (after first paint)
  useEffect(() => {
    if (count === 0) return;
    const raf = requestAnimationFrame(() => {
      if (!containerRef.current) return;
      rawIndexRef.current = count;
      containerRef.current.scrollLeft = count * getItemWidth();
    });
    return () => cancelAnimationFrame(raf);
  // run once on mount only
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-cycle highlights one-by-one, then advances carousel after every 4th highlight.
  useEffect(() => {
    const updateScreenSize = () => {
      setViewportWidth(window.innerWidth);
    };

    updateScreenSize();
    window.addEventListener("resize", updateScreenSize);

    return () => {
      window.removeEventListener("resize", updateScreenSize);
    };
  }, []);

  // Auto-cycle highlights one-by-one; batch size is responsive by viewport width.
  useEffect(() => {
    if (isPaused || count <= 1) return;
    const id = window.setInterval(() => {
      setHighlightStep((prev) => {
        const highlightBatchSize =
          viewportWidth < 768 ? 2 : viewportWidth <= 1200 ? 3 : 4;
        const maxStep = Math.min(highlightBatchSize - 1, count - 1);
        if (prev < maxStep) {
          const nextStep = prev + 1;
          setActiveIdx((rawIndexRef.current + nextStep) % count);
          return nextStep;
        }

        navigateTo(rawIndexRef.current + 1, { resetHighlight: false });
        return 0;
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, [isPaused, count, viewportWidth, navigateTo]);

  if (!featured || featured.length === 0) return null;

  return (
    <>
      <div
        className="w-full py-6"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          ref={containerRef}
          className="flex gap-5 overflow-x-scroll px-6 pt-3 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {loopItems.map((product, idx) => (
            <FeaturedCard
              key={`${product.entityId}-${idx}`}
              product={product}
              isActive={count > 0 && idx % count === activeIdx}
            />
          ))}
        </div>

        {count > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo(rawIndexRef.current - 1, { resetHighlight: true })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#1E3A5F]/20 bg-white text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:bg-[#F4F8FC] hover:shadow-md"
              aria-label="Previous product"
            >
              <FaChevronLeft className="text-xs" />
            </button>

            <div className="flex items-center gap-2">
              {featured.map((_, idx) => (
                <button
                  key={`dot-${idx}`}
                  type="button"
                  onClick={() => navigateTo(idx + count, { resetHighlight: true })}
                  className={`h-2 rounded-full transition-all hover:cursor-pointer ${
                    idx === activeIdx
                      ? "w-6 bg-[#1E3A5F]"
                      : "w-2 bg-[#1E3A5F]/25 hover:bg-[#1E3A5F]/45"
                  }`}
                  aria-label={`Go to product ${idx + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigateTo(rawIndexRef.current + 1, { resetHighlight: true })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#1E3A5F]/20 bg-white text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:bg-[#F4F8FC] hover:shadow-md"
              aria-label="Next product"
            >
              <FaChevronRight className="text-xs" />
            </button>
          </div>
        )}
      </div>
      <div id="products" className="mt-4">{" "}</div>
    </>
  );
}

function FeaturedCard({
  product,
  isActive,
}: {
  product: StorefrontProduct;
  isActive: boolean;
}) {
  const images = (product.images?.edges ?? [])
    .map((e) => e?.node)
    .filter((n): n is { url: string; altText?: string; isDefault?: boolean } => !!n?.url);

  const normalizedImages =
    images.length > 0
      ? images
      : product.defaultImage?.url
        ? [{ url: product.defaultImage.url, altText: product.defaultImage.altText, isDefault: true }]
        : [];

  const currentImg = normalizedImages[0] ?? null;
  const brandName = String((product as any)?.brand?.name ?? "").trim();
  const startingPriceText = getProductStartingPriceText(product);
  const isStartingAt = startingPriceText.startsWith("Starting at ");
  const priceDisplay = isStartingAt ? startingPriceText.replace("Starting at ", "") : startingPriceText;

  const href = withProductIdQuery(toProductUrl(product.path), product.entityId);

  return (
    <Link
      href={href}
      style={{ scrollSnapAlign: "start" }}
      className={`
        group flex-shrink-0
        w-52 sm:w-60 md:w-72 lg:w-80 xl:w-96
        flex flex-col bg-white px-4 py-5 md:px-5
        border transition-all duration-500 ease-out hover:-translate-y-1
        ${isActive
          ? "-translate-y-2 border-[#1E3A5F]/30 shadow-[0_16px_34px_rgba(30,58,95,0.14)]"
          : "border-black/10 hover:border-[#1E3A5F]/20 hover:shadow-[0_16px_34px_rgba(30,58,95,0.09)]"}
      `}
    >
      {brandName ? (
        <span className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#35597E]">
          {brandName}
        </span>
      ) : null}

      <div className="flex items-center justify-center">
        {currentImg?.url ? (
          <Image
            src={currentImg.url}
            width={240}
            height={240}
            alt={currentImg.altText ?? product.defaultImage?.altText ?? product.name}
            className="h-36 w-36 sm:h-44 sm:w-44 md:h-52 md:w-52 lg:h-56 lg:w-56 object-contain p-2"
            sizes="(min-width: 1280px) 240px, (min-width: 1024px) 200px, (min-width: 768px) 180px, 144px"
          />
        ) : (
          <div className="flex h-36 w-36 sm:h-44 sm:w-44 md:h-52 md:w-52 items-center justify-center bg-gray-50 text-xs text-gray-400">
            No image
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        <h2 className="line-clamp-2 min-h-[2.75rem] text-sm font-semibold leading-snug text-[#1E3A5F] sm:text-base">
          {product.name}
        </h2>

        <div className="mt-3">
          {isStartingAt ? (
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E]">
              Starting at
            </p>
          ) : null}
          <span className="text-xl font-bold tracking-tight text-[#0E2A47]">
            {priceDisplay}
          </span>
        </div>
      </div>
    </Link>
  );
}

