"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import { useProductPurchase } from "@/app/lib/useProductPurchase";
import stripHtml from "@/app/lib/utils/stripHtml";
import toProductUrl from "@/app/lib/utils/toProductUrl";
import { useCartContext } from "@/app/lib/cartProvider";
type ProductModalProps = {
  products: StorefrontProduct[];
  currentProduct: StorefrontProduct;
  handleCloseModal: () => void;
};

type Img = { url: string; alt?: string };

function getStartingAtPriceText(product: StorefrontProduct): string {
  const sale = product.prices?.salePrice?.value;
  const base = product.prices?.price?.value;
  const value = sale ?? base ?? null;
  return typeof value === "number"
    ? `Starting at $${value.toFixed(2)}`
    : "Starting at Price unavailable";
}

function getImageUrlsFromDetailOrProduct(
  productDetail: any | null,
  currentProduct: StorefrontProduct
): Img[] {
  // Prefer hydrated detail images (these are usually richer / full gallery)
  const detailEdges = productDetail?.images?.edges ?? [];
  const detailUrls: Img[] = detailEdges
    .map((e: any) => {
      const n = e?.node;
      const url = n?.url ?? null;
      if (!url) return null;
      return { url, alt: n?.altText ?? undefined };
    })
    .filter(Boolean) as Img[];

  if (detailUrls.length > 0) return detailUrls;

  // Fallback to product list images if present
  const listEdges = currentProduct?.images?.edges ?? [];
  const listUrls: Img[] = listEdges
    .map((e: any) => {
      const n = e?.node;
      const url = n?.url ?? null;
      if (!url) return null;
      return { url, alt: n?.altText ?? undefined };
    })
    .filter(Boolean) as Img[];

  if (listUrls.length > 0) return listUrls;

  // Final fallback: defaultImage
  if (currentProduct?.defaultImage?.url) {
    return [
      {
        url: currentProduct.defaultImage.url,
        alt: currentProduct.defaultImage.altText ?? undefined,
      },
    ];
  }

  return [];
}
export default function ProductModal({
  products,
  currentProduct,
  handleCloseModal,
}: ProductModalProps) {
  const { fetchCart, setDropdownOpen } = useCartContext();

  const [adding, setAdding] = useState(false);
  const [addedFlash, setAddedFlash] = useState(false);

  // Hydrated detail payload from /api/products/[id]
  const [productDetail, setProductDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const purchase = useProductPurchase({
    productId: currentProduct.entityId,
    productDetail,
  });

  function lockScroll() {
    const scrollY = window.scrollY;
    document.body.dataset.scrollY = String(scrollY);
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }

  function unlockScroll() {
    const scrollY = Number(document.body.dataset.scrollY || "0");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    delete document.body.dataset.scrollY;
    window.scrollTo(0, scrollY);
  }

  useEffect(() => {
    lockScroll();
    return () => unlockScroll();
  }, []);

  useEffect(() => {
    purchase.setSelectedOptions({});
    purchase.setSelectedVariantId(null);
    purchase.setQuantity(1);
    setAddedFlash(false);
    setAdding(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProduct.entityId]);

  const handleQuantityChange = (value: number) => {
    purchase.setQuantity(Math.max(1, value));
  };

  const variantPriceRange = useMemo(() => {
    const sourceVariants = Array.isArray(productDetail?.variants)
      ? productDetail.variants
      : (currentProduct as any)?.variants?.edges?.map((e: any) => e?.node).filter(Boolean) ?? [];

    const values = sourceVariants
      .map((variant: any) => {
        const sale = variant?.prices?.salePrice?.value;
        const base = variant?.prices?.price?.value;
        const v = sale ?? base ?? null;
        return typeof v === "number" ? v : null;
      })
      .filter((v: number | null): v is number => v != null);

    if (!values.length) return null;
    return {
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }, [currentProduct, productDetail]);

  const displayPriceText = useMemo(() => {
    const variantSale = purchase.selectedVariantData?.prices?.salePrice?.value;
    const variantBase = purchase.selectedVariantData?.prices?.price?.value;
    if (variantSale != null) return `$${Number(variantSale).toFixed(2)}`;
    if (variantBase != null) return `$${Number(variantBase).toFixed(2)}`;

    if (variantPriceRange) {
      if (Math.abs(variantPriceRange.max - variantPriceRange.min) < 0.005) {
        return `$${variantPriceRange.min.toFixed(2)}`;
      }
      return `$${variantPriceRange.min.toFixed(2)} - $${variantPriceRange.max.toFixed(2)}`;
    }

    const p: any = productDetail ?? currentProduct;
    const sale = p?.prices?.salePrice?.value;
    const base = p?.prices?.price?.value;
    const v = sale ?? base ?? null;
    return v != null ? `$${Number(v).toFixed(2)}` : "Price unavailable";
  }, [currentProduct, productDetail, purchase.selectedVariantData, variantPriceRange]);

  // ✅ Full image list (viewer-like) based on detail first
  const images = useMemo(
    () => getImageUrlsFromDetailOrProduct(productDetail, currentProduct),
    [productDetail, currentProduct]
  );

  // ✅ Related products (unchanged)
  const primaryCategoryId = useMemo(() => {
    const edges = (productDetail?.categories?.edges ??
      currentProduct?.categories?.edges ??
      []) as any[];
    return edges?.[0]?.node?.entityId ?? null;
  }, [currentProduct, productDetail]);

  const [relatedProducts, setRelatedProducts] = useState<StorefrontProduct[]>([]);

  useEffect(() => {
    if (!primaryCategoryId) {
      setRelatedProducts([]);
      return;
    }
    const filtered = products.filter((p) => {
      const edges = p.categories?.edges ?? [];
      return edges.some((e) => e?.node?.entityId === primaryCategoryId);
    });


    setRelatedProducts(filtered.filter((p) => p.entityId !== currentProduct.entityId));
  }, [primaryCategoryId, products, currentProduct.entityId]);

  useEffect(() => {
    let cancelled = false;

    async function loadDetail() {
      try {
        setDetailLoading(true);
        const res = await fetch(`/api/products/${currentProduct.entityId}`, {
          method: "GET",
          cache: "no-store",
        });
        const json = await res.json();

        if (!res.ok) {
          console.error("PRODUCT DETAIL FETCH ERROR:", json);
          if (!cancelled) setProductDetail(null);
          return;
        }

        if (!cancelled) setProductDetail(json?.product ?? null);
      } catch (err) {
        console.error("PRODUCT DETAIL FETCH ERROR:", err);
        if (!cancelled) setProductDetail(null);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [currentProduct.entityId]);

  const handleAddToCart = async () => {
    if (!purchase.canAddToCart || adding) return;

    try {
      setAdding(true);
      await purchase.addToCart();
      fetchCart(); // sync with server
      // ✅ quick UI feedback (no separate success screen)
      setAddedFlash(true);

      // ✅ close the product modal, then open navbar cart dropdown
      window.setTimeout(() => {
        handleCloseModal();

        // wait a tick so navbar/cart listener is definitely active after modal unmount
        window.setTimeout(() => {
          setDropdownOpen(true);
        }, 50);
      }, 450);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("ADD TO CART ERROR:", message, err);
    } finally {
      setAdding(false);
    }
  };


  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleCloseModal();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleCloseModal]);

  const descriptionText = useMemo(() => {
    const desc = productDetail?.description ?? (currentProduct as any)?.description ?? null;
    return desc ? stripHtml(String(desc)) : "";
  }, [productDetail, currentProduct]);

  const isAddToCartState =
    purchase.canAddToCart && !adding && !addedFlash;
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overscroll-contain bg-black/70 backdrop-blur-sm sm:items-center sm:justify-center sm:p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* shell */}
      <div
        ref={modalRef}
        className="
        relative z-10 w-full h-full
        sm:w-full sm:max-w-[92vw] sm:h-[92vh]
        rounded-none sm:rounded-2xl border-0 sm:border border-[#1E3A5F]/15
        bg-[#EEF2F6]
        overflow-hidden
        flex flex-col
        min-h-0
      "
      >
        {/* keep the product transition only */}
        <motion.div
          key={currentProduct.entityId}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="flex-1 flex flex-col min-h-0 bg-[#EEF2F6]"
        >
          {/* header */}
          <div className="flex items-center justify-between rounded-none sm:rounded-t-2xl border-b border-black/10 bg-white px-6 py-6 sm:py-4">
            <div className="min-w-0 pr-4 py-4">
              <h2 className="text-2xl md:text-3xl font-bold leading-tight tracking-tight line-clamp-2 text-gray-900">
                {currentProduct.name}
              </h2>
            </div>

            <button
              className="text-gray-600 text-2xl md:text-3xl hover:text-gray-900 transition hover:cursor-pointer"
              onClick={handleCloseModal}
              type="button"
              aria-label="Close"
            >
              &times;
            </button>
          </div>

          {/* scroll area */}
          <div className="flex-1 min-h-0 overflow-auto bg-[#EEF2F6] p-6 space-y-6">
            {/* TOP: product details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* LEFT: gallery */}
              <GalleryPanelFlat
                images={images.slice(1, 10)} // limit to 10 images for sanity
                productName={currentProduct.name}
                fallbackAlt={currentProduct.defaultImage?.altText ?? currentProduct.name}
              />

              {/* RIGHT: product info */}
              <div className="flex flex-col justify-center gap-5">
                {/* description */}
                <div className="relative rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-8 pb-16">
                  <h3 className="text-md uppercase tracking-widest text-gray-500">
                    Description
                  </h3>

                  {descriptionText ? (
                    <p className="text-lg text-gray-700 leading-relaxed mt-3 pb-4 whitespace-pre-line">
                      {descriptionText}
                    </p>
                  ) : (
                    <p className="text-gray-500 text-sm mt-3">
                      {detailLoading ? "Loading description..." : "Description unavailable."}
                    </p>
                  )}

                  {/* View Product Page */}
                  <Link
                    href={`${toProductUrl(currentProduct.path)}?id=${currentProduct.entityId}`}
                    className="
                      absolute bottom-4 right-4
                      inline-flex items-center
                      text-sm font-semibold text-[#1E3A5F]
                      hover:text-[#162E4B] transition
                    "
                  >
                    View Product Page →
                  </Link>
                </div>

                {/* price + qty */}
                <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm uppercase tracking-widest text-gray-500">Price</div>
                      <div className="mt-1 text-2xl font-bold text-gray-900">
                        {displayPriceText}
                      </div>
                    </div>

                    <div className="flex flex-col items-end">
                      <span className="text-sm uppercase tracking-widest text-gray-500">Quantity</span>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          className="h-10 w-10 rounded-xl border border-[#1E3A5F]/20 bg-white text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
                          onClick={() => handleQuantityChange(purchase.quantity - 1)}
                          type="button"
                        >
                          −
                        </button>
                        <div className="flex h-10 w-12 items-center justify-center rounded-xl border border-[#1E3A5F]/15 bg-white font-semibold text-gray-900">
                          {purchase.quantity}
                        </div>
                        <button
                          className="h-10 w-10 rounded-xl border border-[#1E3A5F]/20 bg-white text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
                          onClick={() => handleQuantityChange(purchase.quantity + 1)}
                          type="button"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* variant/options */}
                {(purchase.hasVariantSelection || purchase.hasOptionSelection) && (
                  <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                    <h3 className="text-sm uppercase tracking-widest text-gray-500">
                      {purchase.hasVariantSelection ? "Configure" : "Options"}
                    </h3>

                    {/* Both variant-based and pure-option products now use per-axis dropdowns */}
                    <div className="mt-4 grid grid-cols-1 gap-4">
                      {(purchase.hasVariantSelection
                        ? purchase.variantOptionGroups
                        : purchase.optionGroups
                      ).map((group: any) => {
                        const available = purchase.hasVariantSelection
                          ? purchase.getAvailableValuesForOption(group.optionId)
                          : null; // pure-option products don't need availability gating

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
                                  // Cascade-clear other selections that are no longer valid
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
                                const unavailable =
                                  available != null && !available.has(v.valueId);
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

                {/* CTA */}
                <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                  <button
                    disabled={!purchase.canAddToCart || adding}
                    onClick={handleAddToCart}
                    type="button"
                    className={`
                      w-full px-4 py-3 rounded-xl font-semibold transition

                      ${!purchase.canAddToCart
                        ? "bg-gray-300 text-gray-700 cursor-not-allowed"
                        : addedFlash
                          ? "bg-emerald-600 text-white"
                          : "border border-[#1E3A5F] bg-[#1E3A5F] text-white hover:bg-[#162E4B]"
                      }

                      ${adding ? "opacity-90 cursor-wait" : ""}

                      ${isAddToCartState ? "hover:opacity-90 cursor-pointer" : ""}
                    `}
                  >
                    {!purchase.canAddToCart && (purchase.hasVariantSelection || purchase.hasOptionSelection)
                      ? "Select Options"
                      : adding
                        ? "Adding…"
                        : addedFlash
                          ? "Added ✓"
                          : "Add to Cart"}
                  </button>

                  <p className="text-xs text-gray-500 mt-3">
                    Taxes & shipping calculated at checkout.
                  </p>
                </div>


              </div>
            </div>

            {/* BOTTOM: related products */}
            {relatedProducts.length > 0 && (
              <div className="mt-10">
                <h3 className="text-xl font-semibold mb-4">Related Products</h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {relatedProducts.slice(0, 8).map((p) => {
                    const firstImage = p.images?.edges?.[0]?.node?.url ?? null;
                    const secondImage = p.images?.edges?.[1]?.node?.url ?? null;
                    const startingAtText = getStartingAtPriceText(p);
                    return (
                      <Link
                        key={p.entityId}
                        href={`${toProductUrl((p as any).path)}?id=${p.entityId}`}
                        className="
                        group relative w-full rounded-2xl p-5 text-left
                        border border-[#D9DEE4] bg-white
                        hover:shadow-md transition-transform duration-200 ease-out
                        hover:-translate-y-[-4px]
                        block
                      "
                      >
                        <div className="min-h-[56px] flex items-center justify-center">
                          <div className="text-center text-lg font-semibold leading-snug line-clamp-2">
                            {p.name}
                          </div>
                        </div>

                        <div className="mt-3 w-full flex justify-center">
                          <div className="relative h-[220px] w-[220px] overflow-hidden">
                            {p.defaultImage?.url ? (
                              <Image
                                src={secondImage || firstImage || p.defaultImage?.url}
                                alt={p.defaultImage.altText ?? p.name}
                                width={220}
                                height={220}
                                className="object-contain p-3"
                                sizes="220px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gray-100 text-sm text-gray-500">
                                No image
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 text-center text-base text-[#1E3A5F]">
                          {startingAtText}
                        </div>
                      </Link>
                    )
                  }
                  )
                  }
                </div>
              </div>
            )}
          </div>
        </motion.div>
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
                className={`w-full px-3 py-2.5 text-left text-sm leading-5 whitespace-normal break-words hover:bg-gray-50 ${active ? "bg-gray-100 font-semibold" : ""}`}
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

/**
 * ✅ Flat, viewer-like gallery: arrows + counter + thumbs
 * Uses `images` (detail first) so users can see all product images.
 */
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
    <div className="rounded-2xl bg-transparent">
      {/* main image */}
      <div className="flex justify-center">
        <div className="relative w-full max-w-[520px] aspect-square rounded-2xl border border-[#1E3A5F]/12 bg-white/80 overflow-hidden">
          {current?.url ? (
            <Image
              src={current.url}
              alt={current.alt ?? fallbackAlt}
              width={1200}
              height={1200}
              className="object-contain p-6"
              sizes="520px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
              No image
            </div>
          )}
        </div>
      </div>

      {/* arrows / counter */}
      <div className="mt-4 flex items-center justify-center">
        {total > 1 ? (
          <div className="flex items-center justify-center">
            <div
              onClick={prev}
              className="m-2 flex flex-col items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white/90 px-4 text-2xl text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
              title="Previous image"
            >
              <span className="pb-1">‹</span>
            </div>

            <span className="text-md text-gray-500 w-[64px] text-center">
              {idx + 1}/{total}
            </span>

            <div
              onClick={next}
              className="m-2 flex flex-col items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white/90 px-4 text-2xl text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
              title="Next image"
            >
              <span className="pb-1">›</span>
            </div>
          </div>
        ) : (
          <div className="opacity-0 select-none">x</div>
        )}
      </div>

      {/* thumbnails */}
      <div className="h-[60px] flex items-center justify-center">
        {total > 1 ? (
          <div className="w-full overflow-x-auto">
            <div className="flex gap-2 justify-center px-1 pb-1">
              {images.map((img, i) => (
                <button
                  key={`${img.url}-${i}`}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={`shrink-0 rounded-md border transition hover:cursor-pointer ${i === idx
                    ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/8"
                    : "border-[#1E3A5F]/15 bg-white"
                    }`}
                  title={`Image ${i + 1}`}
                >
                  <div className="relative h-[52px] w-[52px] overflow-hidden rounded-md bg-white">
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
