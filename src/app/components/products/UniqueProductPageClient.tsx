"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useProductPurchase } from "@/app/lib/useProductPurchase";
import stripHtml from "@/app/lib/utils/stripHtml";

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

export default function UniqueProductPageClient({ product }: { product: Product }) {
  const purchase = useProductPurchase({
    productId: product.entityId,
    productDetail: product,
  });

  const description = stripHtml(product.description);

 const images = useMemo(() => getImageUrls(product), [product]);

const fallbackAlt = product.defaultImage?.altText ?? product.name;

  const priceVal = product.prices?.salePrice?.value ?? product.prices?.price?.value ?? null;

  const currency =
    product.prices?.salePrice?.currencyCode ?? product.prices?.price?.currencyCode ?? "USD";

  const displayPrice = useMemo(() => {
    if (priceVal == null) return null;
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(priceVal);
  }, [priceVal, currency]);

  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    purchase.setSelectedOptions({});
    purchase.setQuantity(1);
    setShowSuccess(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.entityId]);

  const handleQty = (next: number) => purchase.setQuantity(Math.max(1, next));

  const handleAdd = async () => {
    await purchase.addToCart();
    setShowSuccess(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ✅ wider, centered layout without a visible outer container */}
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-8 py-10">
        {/* header (no boxed background) */}
        <div className="pb-6">
          <h1 className="text-3xl md:text-4xl font-bold leading-tight tracking-tight">
            {product.name}
          </h1>
        </div>

        {/* body (no outer border/card) */}
        <div className="pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start lg:items-center">
            {/* LEFT */}
            <GalleryPanelFlat
              images={images}
              productName={product.name}
              fallbackAlt={fallbackAlt}
            />

            {/* RIGHT */}
            <div className="flex flex-col gap-5">
              {/* price + qty (remove shadow) */}
              <div className="rounded-2xl border border-black/10 bg-white p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm uppercase tracking-widest text-gray-500">Price</div>
                    <div className="text-2xl font-bold mt-1">{displayPrice ?? "Price unavailable"}</div>
                  </div>

                  <div className="flex flex-col items-end">
                    <span className="text-sm uppercase tracking-widest text-gray-500">Quantity</span>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        className="w-10 h-10 rounded-xl border border-black/10 bg-white transition hover:bg-gray-50"
                        onClick={() => handleQty(purchase.quantity - 1)}
                        type="button"
                      >
                        −
                      </button>
                      <div className="w-12 h-10 rounded-xl border border-black/10 bg-gray-50 flex items-center justify-center font-semibold">
                        {purchase.quantity}
                      </div>
                      <button
                        className="w-10 h-10 rounded-xl border border-black/10 bg-white transition hover:bg-gray-50"
                        onClick={() => handleQty(purchase.quantity + 1)}
                        type="button"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* CTA (remove shadows) */}
              <div className="rounded-2xl border border-black/10 bg-white p-5">
                <button
                  disabled={!purchase.canAddToCart}
                  onClick={handleAdd}
                  className={`
                    w-full px-4 py-3 rounded-xl font-semibold transition hover:cursor-pointer
                    ${
                      purchase.canAddToCart
                        ? "bg-black text-white hover:opacity-90"
                        : "bg-gray-300 text-gray-700 cursor-not-allowed"
                    }
                  `}
                  type="button"
                >
                  {purchase.hasOptions && !purchase.canAddToCart ? "Select Options" : "Add to Cart"}
                </button>

                <p className="text-xs text-gray-500 mt-3">Taxes & shipping calculated at checkout.</p>
              </div>

              {/* description (no border/shadow) */}
              <div className="rounded-2xl bg-white p-5 border border-black/10">
                <h3 className="text-sm uppercase tracking-widest text-gray-500">Description</h3>

                {product.description ? (
                  <div className="text-gray-700 leading-relaxed mt-3 prose prose-sm max-w-none">
                    {description}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm mt-3">Description unavailable.</p>
                )}
              </div>

              {/* options (remove shadow) */}
              {purchase.hasOptions && (
                <div className="rounded-2xl border border-black/10 bg-white p-5">
                  <h3 className="text-sm uppercase tracking-widest text-gray-500">Options</h3>

                  <div className="mt-4 grid grid-cols-1 gap-4">
                    {purchase.optionGroups.map((group: any) => (
                      <div key={group.optionId}>
                        <label className="block mb-2 font-semibold">
                          {group.name}
                          {group.isRequired ? <span className="text-red-500"> *</span> : null}
                        </label>

                        <select
                          className="w-full rounded-xl border border-black/10 bg-white px-3 py-3 focus:outline-none focus:ring-2 focus:ring-black/10"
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
                            purchase.handleSelectChange(group.optionId, Number(raw));
                          }}
                        >
                          <option value="">Select {group.name}</option>
                          {group.values.map((v: any) => (
                            <option key={v.valueId} value={v.valueId}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 text-sm text-gray-500">
                    {purchase.buildVariantLabel() || "No options selected."}
                  </div>
                </div>
              )}

              
            </div>
          </div>

          {showSuccess && <SuccessModal onClose={() => setShowSuccess(false)} />}
        </div>
      </div>
    </div>
  );
}

/** ✅ Modal rendered in a Portal so it always overlays correctly */
function SuccessModal({ onClose }: { onClose: () => void }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      {/* ✅ flatter success modal */}
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/10">
          <div className="text-sm font-semibold text-gray-900">Added to cart</div>

          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-900 text-2xl leading-none hover:cursor-pointer"
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        <div className="p-6 text-center">
          <h2 className="text-2xl md:text-3xl font-bold">Added to cart</h2>
          <p className="text-gray-600 mt-2">Your item was added successfully.</p>

          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/cart"
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-black text-white transition hover:opacity-90"
            >
              Go to Cart
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-black/10 bg-white transition hover:bg-gray-50 hover:cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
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

  useEffect(() => setIdx(0), [productName]);

  const current = images[idx] ?? null;

  const next = () => total > 1 && setIdx((i) => (i + 1) % total);
  const prev = () => total > 1 && setIdx((i) => (i - 1 + total) % total);

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Main image */}
      <div className="relative w-full rounded-2xl bg-gray-50 overflow-hidden
                aspect-[4/3] lg:aspect-square
                max-h-[420px] lg:max-h-[520px]">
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
              className="mx-1 p-2 rounded-xl bg-white/80 hover:bg-white transition hover:cursor-pointer"
              type="button"
              title="Previous image"
            >
              <span className="text-lg">‹</span>
            </button>

            <span className="text-xs text-gray-500 w-[64px] text-center">
              {idx + 1}/{total}
            </span>

            <button
              onClick={next}
              className="mx-1 p-2 rounded-xl bg-white/80 hover:bg-white transition hover:cursor-pointer"
              type="button"
              title="Next image"
            >
              <span className="text-lg">›</span>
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
                  className={`shrink-0 rounded-lg transition hover:cursor-pointer ${
                    i === idx
                      ? "ring-2 ring-black/30"
                      : "ring-1 ring-black/10 hover:ring-black/20"
                  } bg-white`}
                  title={`Image ${i + 1}`}
                >
                  <div className="relative w-[44px] h-[44px] rounded-lg overflow-hidden bg-gray-50">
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

