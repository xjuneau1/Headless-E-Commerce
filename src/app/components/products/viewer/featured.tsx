"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
type ShowModalOpts = { startOnSuccess?: boolean; focusOptionsOnOpen?: boolean };

function getProductStartingPriceText(product: StorefrontProduct): string {
  const sale = product.prices?.salePrice?.value;
  const base = product.prices?.price?.value;
  const defaultValue = sale ?? base ?? null;
  if (typeof defaultValue === "number") {
    return `Starting at $${defaultValue.toFixed(2)}`;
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
    return `Starting at $${fallbackValue.toFixed(2)}`;
  }

  return "Starting at Price unavailable";
}

export default function Featured({
  featured,
  handleShowModal,
}: {
  featured: StorefrontProduct[];
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts, seedProduct?: StorefrontProduct) => void;
}) {
  if (!featured || featured.length === 0) return null;

  const desktopPageSize = 6;
  const shouldRotateDesktop = featured.length > desktopPageSize;
  const desktopPageCount = Math.ceil(featured.length / desktopPageSize);
  const [desktopPage, setDesktopPage] = useState(0);
  const [isDesktopHovered, setIsDesktopHovered] = useState(false);

  useEffect(() => {
    setDesktopPage(0);
  }, [featured.length]);

  useEffect(() => {
    if (!shouldRotateDesktop || isDesktopHovered) return;

    const interval = window.setInterval(() => {
      setDesktopPage((prev) => (prev + 1) % desktopPageCount);
    }, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [shouldRotateDesktop, desktopPageCount, isDesktopHovered]);

  const desktopVisibleFeatured = useMemo<(StorefrontProduct | null)[]>(() => {
    if (!shouldRotateDesktop) return featured;
    const start = desktopPage * desktopPageSize;
    const pageItems = featured.slice(start, start + desktopPageSize);
    if (pageItems.length >= desktopPageSize) return pageItems;

    return [
      ...pageItems,
      ...Array.from({ length: desktopPageSize - pageItems.length }, () => null),
    ];
  }, [shouldRotateDesktop, desktopPage, featured]);
  

  return (
    <>
      {featured.length === 1 && (
        <div className="mb-16 flex min-h-[66vh] flex-col items-center justify-center px-6 py-8 md:flex-row">

          {featured.map((product) => (
            <FeaturedCard
              
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="large"
            />
          ))}
        </div>
      )}

      {featured.length > 1 && featured.length < 3 && (
        <div className="mb-16 flex min-h-[66vh] w-full flex-col items-center justify-center gap-10 px-6 py-8 md:flex-row">
          {featured.map((product) => (
            <FeaturedCard
              
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="large"
            />
          ))}
        </div>
      )}

      {featured.length >= 3 && (
        <div className="mb-16 flex min-h-[66vh] w-full flex-col items-center justify-center px-6 py-8">
          <div className="mb-4 text-sm text-black/60 md:hidden">Swipe to view →</div>

          <div className="flex w-full flex-row items-center justify-start gap-6 overflow-x-auto pb-3 scroll-smooth md:hidden">
            {featured.map((product) => (
              <FeaturedCard
                key={product.entityId}
                product={product}
                handleShowModal={handleShowModal}
                size="small"
                cardClassName="min-w-[320px]"
              />
            ))}
          </div>

          <div
            className="hidden w-full max-w-[1320px] justify-items-center gap-8 md:grid md:grid-cols-2 md:gap-10 xl:grid-cols-3"
            onMouseEnter={() => setIsDesktopHovered(true)}
            onMouseLeave={() => setIsDesktopHovered(false)}
          >
            {desktopVisibleFeatured.map((product, idx) => (
              product ? (
                <FeaturedCard
                  key={product.entityId}
                  product={product}
                  handleShowModal={handleShowModal}
                  size="small"
                  cardClassName="w-full max-w-[380px]"
                />
              ) : (
                <div
                  key={`featured-placeholder-${desktopPage}-${idx}`}
                  className="w-full max-w-[380px] min-h-[460px] opacity-0 pointer-events-none"
                  aria-hidden="true"
                />
              )
            ))}
          </div>

          {shouldRotateDesktop && (
            <div className="mt-6 hidden items-center gap-2 md:flex">
              {Array.from({ length: desktopPageCount }).map((_, idx) => (
                <button
                  key={`featured-page-${idx}`}
                  type="button"
                  onClick={() => setDesktopPage(idx)}
                  className={`h-2.5 rounded-full transition hover:cursor-pointer ${
                    desktopPage === idx ? "w-7 bg-[#1E3A5F]" : "w-2.5 bg-[#1E3A5F]/25 hover:bg-[#1E3A5F]/40"
                  }`}
                  aria-label={`Show featured page ${idx + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      )}
      <div id={"products"} className="mt-4">{" "}</div>
    </>
  );
}

function FeaturedCard({
  product,
  size,
  handleShowModal,
  cardClassName,
  
}: {
  product: StorefrontProduct;
  size: "small" | "large";
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts, seedProduct?: StorefrontProduct) => void;
  cardClassName?: string;
  
}) {
  const frame = size === "small" ? 220 : 260; 
  const padding = size === "small" ? "p-5" : "p-6";
  const titleSize = size === "small" ? "text-lg" : "text-xl";
  const minH = size === "small" ? "min-h-[460px]" : "min-h-[520px]";

  const images = (product.images?.edges ?? [])
    .map((e) => e?.node)
    .filter((n): n is { url: string; altText?: string; isDefault?: boolean } => !!n?.url);

  
  const normalizedImages =
    images.length > 0
      ? images
      : product.defaultImage?.url
        ? [{ url: product.defaultImage.url, altText: product.defaultImage.altText, isDefault: true }]
        : [];

  const defaultIdx = Math.max(0, normalizedImages.findIndex((img) => img.isDefault));
  const [currentIndex, setCurrentIndex] = useState(defaultIdx);

  const total = normalizedImages.length;
  const currentImg = total ? normalizedImages[currentIndex] : null;
  const priceRangeText = getProductStartingPriceText(product);

  return (
    <div
      onClick={() => handleShowModal(true, product.entityId, { startOnSuccess: false })}
      className={`
        group relative w-full rounded-2xl ${padding} ${minH}
        border border-[#D9DEE4] bg-white
        hover:shadow-md transition-transform duration-200 ease-out
        flex flex-col
        hover:cursor-pointer hover:-translate-y-[-4px]
        ${cardClassName ?? ""}
      `}
    >
      <div className="min-h-[56px] flex items-center justify-center">
        <h2 className={`${titleSize} text-center font-semibold leading-snug max-h-[3rem] overflow-hidden`}>
          {product.name}
        </h2>
      </div>

      <div className="mt-3 w-full flex justify-center">
        <div
          className="relative overflow-hidden"
          
          
        >
          {currentImg?.url ? (
            <Image
              
              src={currentImg.url}
              width={220}
              height={220}
              alt={currentImg.altText ?? product.defaultImage?.altText ?? product.name}
              className="object-contain p-3"
              sizes={`${frame}px`}
            />
          ) : (
            <div className="w-full h-full bg-gray-200 flex items-center justify-center text-sm text-gray-500">
              No image
            </div>
          )}
        </div>
      </div>

      <div className="mt-2 text-center text-base font-semibold text-[#1E3A5F]">
        {priceRangeText}
      </div>
    </div>
  );
}

