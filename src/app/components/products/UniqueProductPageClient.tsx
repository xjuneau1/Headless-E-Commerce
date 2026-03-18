"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Image from "next/image";
import { useProductPurchase } from "@/app/lib/useProductPurchase";
import { useCartContext } from "@/app/lib/cartProvider";
import stripHtml from "@/app/lib/utils/stripHtml";
import Link from "next/link";

type Product = {
  entityId: number;
  name: string;
  description?: string | null;
  defaultImage?: { url?: string | null; altText?: string | null } | null;
  images?: {
    edges?: {
      node?: {
        url?: string | null;
        altText?: string | null;
        isDefault?: boolean | null;
      } | null;
    }[];
  } | null;
  prices?: {
    price?: { value?: number | null; currencyCode?: string | null } | null;
    salePrice?: { value?: number | null; currencyCode?: string | null } | null;
  } | null;
  path?: string;
  options?: any;
  variants?: any;
};

type Img = { url: string; alt?: string };

function getImageUrls(p: Product): Img[] {
  const edges = p.images?.edges ?? [];
  const urls = edges
    .map((e) => {
      const n = e?.node;
      const url = n?.url ?? null;
      if (!url) return null;
      return { url, alt: n?.altText ?? undefined };
    })
    .filter(Boolean) as Img[];

  if (urls.length === 0 && p.defaultImage?.url) {
    return [{ url: p.defaultImage.url, alt: p.defaultImage.altText ?? undefined }];
  }

  // Ensure default image is included even if edges exist but don't include it
  if (p.defaultImage?.url && !urls.some((x) => x.url === p.defaultImage!.url)) {
    return [{ url: p.defaultImage.url, alt: p.defaultImage.altText ?? undefined }, ...urls];
  }

  return urls;
}

export default function UniqueProductPageClient({ product, relatedProducts }: { product: Product, relatedProducts: Product[] }) {
  const purchase = useProductPurchase({
    productId: product.entityId,
    productDetail: product,
  });

  const description = stripHtml(product.description);

  const images = useMemo(() => getImageUrls(product), [product]);

  const fallbackAlt = product.defaultImage?.altText ?? product.name;

  const selectedVariantPrice = useMemo(() => {
    const variantPrices = purchase.selectedVariantData?.prices;
    const value = variantPrices?.salePrice?.value ?? variantPrices?.price?.value ?? null;
    const currencyCode =
      variantPrices?.salePrice?.currencyCode ??
      variantPrices?.price?.currencyCode ??
      null;

    if (value == null) return null;
    return { value, currencyCode };
  }, [purchase.selectedVariantData]);

  const priceVal =
    selectedVariantPrice?.value ??
    product.prices?.salePrice?.value ??
    product.prices?.price?.value ??
    null;

  const currency =
    selectedVariantPrice?.currencyCode ??
    product.prices?.salePrice?.currencyCode ??
    product.prices?.price?.currencyCode ??
    "USD";

  const displayPrice = useMemo(() => {
    if (priceVal == null) return null;
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(priceVal);
  }, [priceVal, currency]);

  useEffect(() => {
    purchase.setSelectedOptions({});
    purchase.setSelectedVariantId(null);
    purchase.setQuantity(1);
    // scroll to the top of the page when we land on a new product
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.entityId]);

  const handleQty = (next: number) => purchase.setQuantity(Math.max(1, next));

  const [adding, setAdding] = useState(false);
  const { fetchCart, setDropdownOpen } = useCartContext();

  const handleAdd = async () => {
    if (adding) return;

    try {
      setAdding(true);
      await purchase.addToCart();
      fetchCart();
      setDropdownOpen(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("ADD TO CART ERROR:", message, err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2]">
      {/* ✅ wider, centered layout without a visible outer container */}
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-8 py-10">
        {/* header (no boxed background) */}
        <div className="pb-6">
          <h1 className="text-3xl md:text-4xl font-bold leading-tight tracking-tight text-gray-900">
            {product.name}
          </h1>
          <div className="mt-4 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />
        </div>

        {/* body (no outer border/card) */}
        <div className="pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start lg:items-center">
            {/* LEFT */}
            <GalleryPanelFlat
              images={images.slice(2, 10)}
              productName={product.name}
              fallbackAlt={fallbackAlt}
            />

            {/* RIGHT */}
            <div className="flex flex-col gap-5">
              {/* price + qty (remove shadow) */}
              <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm uppercase tracking-widest text-gray-500">Price</div>
                    <div className="mt-1 text-2xl font-bold text-gray-900">{displayPrice ?? "Price unavailable"}</div>
                  </div>

                  <div className="flex flex-col items-end">
                    <span className="text-sm uppercase tracking-widest text-gray-500">Quantity</span>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        className="h-10 w-10 rounded-xl border border-[#1E3A5F]/20 bg-white text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer disabled:cursor-not-allowed"
                        onClick={() => handleQty(purchase.quantity - 1)}
                        type="button"
                      >
                        −
                      </button>
                      <div className="flex h-10 w-12 items-center justify-center rounded-xl border border-[#1E3A5F]/15 bg-white font-semibold text-gray-900">
                        {purchase.quantity}
                      </div>
                      <button
                        className="h-10 w-10 rounded-xl border border-[#1E3A5F]/20 bg-white text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer disabled:cursor-not-allowed"
                        onClick={() => handleQty(purchase.quantity + 1)}
                        type="button"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              {/* variant/options (remove shadow) */}
              {(purchase.hasVariantSelection || purchase.hasOptionSelection) && (
                <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                  <h3 className="text-sm uppercase tracking-widest text-gray-500">
                    {purchase.hasVariantSelection ? "Configure" : "Options"}
                  </h3>

                  <div className="mt-4 grid grid-cols-1 gap-4">
                    {(purchase.hasVariantSelection
                      ? purchase.variantOptionGroups
                      : purchase.optionGroups
                    ).map((group: any) => {
                      const available = purchase.hasVariantSelection
                        ? purchase.getAvailableValuesForOption(group.optionId)
                        : null;

                      const displayName = group.name.toLowerCase() === "configuration" ? "Type" : group.name;
                      return (
                        <div key={group.optionId}>
                          <label className="block mb-2 font-semibold">
                            {displayName}
                            {group.isRequired ? <span className="text-red-500"> *</span> : null}
                          </label>

                          <select
                            className="w-full rounded-xl border border-[#1E3A5F]/15 bg-white px-3 py-3 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 hover:cursor-pointer"
                            value={purchase.selectedOptions[group.optionId] ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === "") {
                                purchase.setSelectedOptions((prev: any) => {
                                  const copy = { ...prev };
                                  delete copy[group.optionId];
                                  return copy;
                                });
                                return;
                              }
                              const newValueId = Number(raw);
                              purchase.setSelectedOptions((prev: any) => {
                                const updated = { ...prev, [group.optionId]: newValueId };
                                if (purchase.hasVariantSelection) {
                                  for (const otherGroup of purchase.variantOptionGroups) {
                                    if (otherGroup.optionId === group.optionId) continue;
                                    const currentVal = updated[otherGroup.optionId];
                                    if (currentVal == null) continue;
                                    const still = purchase.getAvailableValuesForOption(
                                      otherGroup.optionId,
                                      updated
                                    );
                                    if (!still.has(currentVal)) {
                                      delete updated[otherGroup.optionId];
                                    }
                                  }
                                }
                                return updated;
                              });
                            }}
                          >
                            <option value="">Select {displayName}</option>
                            {group.values.map((v: any) => {
                              const unavailable = available != null && !available.has(v.valueId);
                              return (
                                <option
                                  key={v.valueId}
                                  value={v.valueId}
                                  disabled={unavailable}
                                >
                                  {v.label}{unavailable ? " (unavailable)" : ""}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 text-sm text-gray-600">
                    {purchase.buildVariantLabel() ||
                      (purchase.hasVariantSelection
                        ? "Select all options to configure."
                        : "No options selected.")}
                  </div>
                </div>
              )}

              {/* CTA (remove shadows) */}
              <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                <button
                  disabled={!purchase.canAddToCart || adding}
                  onClick={handleAdd}
                  className={`
                    w-full px-4 py-3 rounded-xl font-semibold transition hover:cursor-pointer
                    ${purchase.canAddToCart && !adding
                                      ? "border border-[#1E3A5F] bg-[#1E3A5F] text-white hover:bg-[#162E4B]"
                                      : "bg-gray-300 text-gray-700 cursor-not-allowed"
                                    }
                  `}
                  type="button"
                >
                  {adding
                    ? "Adding…"
                    : (purchase.hasVariantSelection || purchase.hasOptionSelection) && !purchase.canAddToCart
                      ? "Select Options"
                      : "Add to Cart"}
                </button>

                <p className="text-xs text-gray-500 mt-3">Taxes & shipping calculated at checkout.</p>
              </div>

              {/* description (no border/shadow) */}
              <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                <h3 className="text-sm uppercase tracking-widest text-gray-500">Description</h3>

                {product.description ? (
                  <div className="text-gray-700 leading-relaxed mt-3 prose prose-sm max-w-none">
                    {description}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm mt-3">Description unavailable.</p>
                )}
              </div>




            </div>
          </div>

        </div>
        <div>
        {/* related products */}
        {relatedProducts.length > 0 && (
          <div className="my-16 md:mt-32">
            <h2 className="mb-4 text-xl font-bold text-gray-900">Related Products</h2>
            <div className="flex flex-row flex-wrap items-center justify-center gap-6">
              {relatedProducts.map((rp) => {
                const rpImages = getImageUrls(rp);
                const rpFallbackAlt = rp.defaultImage?.altText ?? rp.name;
                return (
                  <Link href={`/products${rp.path}?id=${rp.entityId}`} key={rp.entityId} className="block">
                    <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-4 transition hover:border-[#1E3A5F]/30">
                      <div className="relative w-full h-40 rounded-2xl overflow-hidden">
                        {rpImages[0]?.url ? (
                          <Image
                            src={rpImages[0].url}
                            alt={rpImages[0].alt ?? rpFallbackAlt}
                            fill
                            className="object-contain p-4"
                            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                            No image
                          </div>
                        )}
                      </div>
                      <div className="mt-2 text-sm font-semibold text-gray-900">{rp.name}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        
      </div>
      </div>
    </div>
  );
}

function VariantDropdown({
  options,
  selectedId,
  placeholder,
  isOpen,
  setIsOpen,
  onSelect,
}: {
  options: { variantId: number; label: string }[];
  selectedId: number | null;
  placeholder: string;
  isOpen: boolean;
  setIsOpen: (next: boolean) => void;
  onSelect: (id: number | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isOpen, setIsOpen]);

  const selected = options.find((option) => option.variantId === selectedId) ?? null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        className="w-full min-h-[52px] rounded-xl border border-[#1E3A5F]/15 bg-white px-3 py-3 text-left focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 hover:cursor-pointer"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex items-start justify-between gap-3">
          <span className={`text-sm leading-5 whitespace-normal break-words ${selected ? "text-black" : "text-gray-500"}`}>
            {selected?.label ?? placeholder}
          </span>
          <span className="text-gray-500 pt-0.5">▾</span>
        </div>
      </button>

      {isOpen && (
        <div
          className="absolute z-30 mt-2 max-h-[50vh] w-full overflow-y-auto overscroll-contain rounded-xl border border-[#1E3A5F]/15 bg-white shadow-lg"
          role="listbox"
        >
          <button
            type="button"
            className="w-full px-3 py-2.5 text-left text-sm text-gray-500 hover:bg-gray-50"
            onClick={() => {
              onSelect(null);
              setIsOpen(false);
            }}
          >
            {placeholder}
          </button>

          {options.map((option) => {
            const active = option.variantId === selectedId;
            return (
              <button
                key={option.variantId}
                type="button"
                className={`w-full px-3 py-2.5 text-left text-sm leading-5 whitespace-normal break-words hover:bg-gray-50 hover:cursor-pointer ${active ? "bg-gray-100 font-semibold" : ""}`}
                onClick={() => {
                  onSelect(option.variantId);
                  setIsOpen(false);
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** ✅ Flat gallery (no stacked boxes/shadows) + arrows + thumbs */
function GalleryPanelFlat({
  images,
  productName,
  fallbackAlt,
}: {
  images: Img[];
  productName: string;
  fallbackAlt: string;
}) {
  const [idx, setIdx] = useState(0);
  const total = images.length;

  // swipe support
  const touchStartX = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const threshold = 40; // pixels
    if (deltaX > threshold) prev();
    else if (deltaX < -threshold) next();
  };

  useEffect(() => setIdx(0), [productName]);

  const current = images[idx] ?? null;

  const next = () => total > 1 && setIdx((i) => (i + 1) % total);
  const prev = () => total > 1 && setIdx((i) => (i - 1 + total) % total);

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Main image */}
      <div
        className="relative w-full rounded-2xl overflow-hidden
                aspect-[4/3] lg:aspect-square
                max-h-[420px] lg:max-h-[520px] border border-[#1E3A5F]/12 bg-white/80"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {current?.url ? (
          <Image
            src={current.url}
            alt={current.alt ?? fallbackAlt}
            fill
            className="object-contain p-6"
            sizes="(min-width: 1024px) 50vw, 100vw"
            priority
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
            No image
          </div>
        )}
      </div>

      {/* Arrows / counter */}
      <div className="h-[36px] flex items-center justify-center">
        {total > 1 ? (
          <div className="flex items-center">
            <button
              onClick={prev}
              className="mx-2 rounded-md border border-[#1E3A5F]/15 bg-white/90 p-2 text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
              type="button"
              title="Previous image"
            >
              <span className="text-lg mx-2">‹</span>
            </button>

            <span className="text-xs text-gray-500 w-[64px] text-center">
              {idx + 1}/{total}
            </span>

            <button
              onClick={next}
              className="mx-2 rounded-md border border-[#1E3A5F]/15 bg-white/90 p-2 text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
              type="button"
              title="Next image"
            >
              <span className="text-lg mx-2">›</span>
            </button>
          </div>
        ) : (
          <div className="opacity-0 select-none">x</div>
        )}
      </div>

      {/* Thumbnails */}
      <div className="h-[52px] flex items-center justify-center">
        {total > 1 ? (
          <div className="w-full overflow-x-auto">
            <div className="flex gap-2 justify-center px-1 pb-1">
              {images.map((img, i) => (
                <button
                  key={`${img.url}-${i}`}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={`shrink-0 rounded-md border transition hover:cursor-pointer ${i === idx ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/8" : "border-[#1E3A5F]/15 bg-white"}`}
                  title={`Image ${i + 1}`}
                >
                  <div className="relative h-[44px] w-[44px] overflow-hidden rounded-md">
                    <Image
                      src={img.url}
                      alt={img.alt ?? fallbackAlt}
                      fill
                      className="object-contain p-1"
                      sizes="52px"
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="opacity-0 select-none">thumbs</div>
        )}
      </div>

      
    </div>
  );
}

