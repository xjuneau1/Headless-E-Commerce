"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import { useProductPurchase } from "@/app/lib/useProductPurchase";
import stripHtml from "@/app/lib/utils/stripHtml";
import toProductUrl from "@/app/lib/utils/toProductUrl";

type ProductModalProps = {
  products: StorefrontProduct[];
  currentProduct: StorefrontProduct;
  setCurrentProduct: (p: StorefrontProduct | null) => void;
  handleCloseModal: () => void;
  startOnSuccess?: boolean;
};

type Img = { url: string; alt?: string };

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
  startOnSuccess,
  setCurrentProduct,
  handleCloseModal,
}: ProductModalProps) {
  const [step, setStep] = useState<"product" | "success">("product");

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
    purchase.setQuantity(1);
    setStep(startOnSuccess ? "success" : "product");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProduct.entityId, startOnSuccess]);

  const handleQuantityChange = (value: number) => {
    purchase.setQuantity(Math.max(1, value));
  };

  const currentLink = useMemo(() => {
    const p: any = productDetail ?? currentProduct;
    const path = p?.path ?? currentProduct?.path ?? null;
    return {
      href: `${toProductUrl(path)}?id=${currentProduct.entityId}`,
      path,
      entityId: currentProduct.entityId,
    };
  }, [productDetail, currentProduct]);

  const displayPrice = useMemo(() => {
    const p: any = productDetail ?? currentProduct;
    const sale = p?.prices?.salePrice?.value;
    const base = p?.prices?.price?.value;
    return sale ?? base ?? null;
  }, [currentProduct, productDetail]);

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
    if (!purchase.canAddToCart) return;
    await purchase.addToCart();
    setStep("success");
  };

  const handleGoBack = () => setStep("product");

  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleCloseModal();
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [handleCloseModal]);

  const descriptionText = useMemo(() => {
    const desc = productDetail?.description ?? (currentProduct as any)?.description ?? null;
    return desc ? stripHtml(String(desc)) : "";
  }, [productDetail, currentProduct]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overscroll-contain">
      {/* overlay */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* ✅ flat shell */}
      <div
        ref={modalRef}
        className="
          relative w-full max-w-[92vw] h-[92vh]
          rounded-2xl overflow-hidden
          border border-black/10
          bg-white
          flex flex-col
          min-h-0
        "
      >
        <AnimatePresence mode="wait">
          {step === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col min-h-0"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-black/10">
                <button
                  onClick={handleGoBack}
                  type="button"
                  className="px-3 py-2 rounded-xl border border-black/10 bg-white hover:bg-gray-50 transition hover:cursor-pointer"
                >
                  ← Back to product
                </button>

                <button
                  className="text-gray-600 text-2xl hover:text-gray-900 transition"
                  onClick={handleCloseModal}
                  type="button"
                  aria-label="Close"
                >
                  &times;
                </button>
              </div>

              <div className="flex-1 overflow-auto p-6">
                <div className="max-w-2xl mx-auto text-center">
                  <h2 className="text-3xl font-bold">Added to cart</h2>
                  <p className="text-gray-600 mt-2">Your item was added successfully.</p>

                  <Link
                    href="/cart"
                    className="inline-flex items-center justify-center mt-6 px-6 py-3 rounded-xl bg-black text-white transition hover:opacity-90"
                  >
                    Go to Cart
                  </Link>
                </div>

                {relatedProducts.length > 0 && (
                  <div className="mt-10">
                    <h3 className="text-xl font-semibold mb-4">You might also like</h3>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {relatedProducts.slice(0, 4).map((p) => (
                        <Link
                          key={p.entityId}
                          href={`${toProductUrl((p as any).path)}?id=${p.entityId}`}
                          onClick={handleCloseModal}
                          className="
                            group rounded-2xl p-3 text-left
                            bg-white transition hover:bg-gray-50
                            focus:outline-none focus:ring-2 focus:ring-black/10
                          "
                        >
                          <div className="relative w-full aspect-square rounded-xl bg-gray-50 overflow-hidden">
                            {p.defaultImage?.url ? (
                              <Image
                                src={p.defaultImage.url}
                                alt={p.defaultImage.altText ?? p.name}
                                fill
                                className="object-contain p-3 transition-transform group-hover:scale-[1.02]"
                                sizes="160px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                                No image
                              </div>
                            )}
                          </div>

                          <div className="mt-2 text-sm font-semibold leading-snug line-clamp-2">
                            {p.name}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === "product" && (
            <motion.div
              key="product"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex-1 flex flex-col min-h-0"
            >
              {/* header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-black/10">
                <div className="min-w-0 pr-4">
                  <h2 className="text-2xl md:text-3xl font-bold leading-tight tracking-tight line-clamp-2">
                    {currentProduct.name}
                  </h2>
                  <p className="text-xs text-gray-500 mt-1">
                    {detailLoading ? "Loading details..." : "\u00A0"}
                  </p>
                </div>

                <button
                  className="text-gray-600 text-2xl hover:text-gray-900 transition"
                  onClick={handleCloseModal}
                  type="button"
                  aria-label="Close"
                >
                  &times;
                </button>
              </div>

              {/* scroll area */}
              <div className="flex-1 min-h-0 overflow-auto p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* ✅ LEFT: viewer-like gallery */}
                  <GalleryPanelFlat
                    images={images}
                    productName={currentProduct.name}
                    fallbackAlt={currentProduct.defaultImage?.altText ?? currentProduct.name}
                  />

                  {/* RIGHT: keep your current right side exactly (except shadows removed) */}
                  <div className="flex flex-col justify-center gap-5">
                    {/* description */}
                    <div className="rounded-2xl border border-black/10 bg-white p-5">
                      <h3 className="text-sm uppercase tracking-widest text-gray-500">
                        Description
                      </h3>

                      {descriptionText ? (
                        <p className="text-gray-700 leading-relaxed mt-3 whitespace-pre-line">
                          {descriptionText}
                        </p>
                      ) : (
                        <p className="text-gray-500 text-sm mt-3">
                          {detailLoading ? "Loading description..." : "Description unavailable."}
                        </p>
                      )}
                    </div>

                    {/* price + qty */}
                    <div className="rounded-2xl border border-black/10 bg-white p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm uppercase tracking-widest text-gray-500">
                            Price
                          </div>
                          <div className="text-2xl font-bold mt-1">
                            {displayPrice !== null ? `$${displayPrice.toFixed(2)}` : "Price unavailable"}
                          </div>
                        </div>

                        <div className="flex flex-col items-end">
                          <span className="text-sm uppercase tracking-widest text-gray-500">
                            Quantity
                          </span>
                          <div className="mt-2 flex items-center gap-2">
                            <button
                              className="w-10 h-10 rounded-xl border border-black/10 bg-white transition hover:bg-gray-50"
                              onClick={() => handleQuantityChange(purchase.quantity - 1)}
                              type="button"
                            >
                              −
                            </button>
                            <div className="w-12 h-10 rounded-xl border border-black/10 bg-gray-50 flex items-center justify-center font-semibold">
                              {purchase.quantity}
                            </div>
                            <button
                              className="w-10 h-10 rounded-xl border border-black/10 bg-white transition hover:bg-gray-50"
                              onClick={() => handleQuantityChange(purchase.quantity + 1)}
                              type="button"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* options */}
                    {purchase.hasOptions && (
                      <div className="rounded-2xl border border-black/10 bg-white p-5">
                        <h3 className="text-sm uppercase tracking-widest text-gray-500">
                          Options
                        </h3>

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

                    {/* CTA */}
                    <div className="rounded-2xl border border-black/10 bg-white p-5">
                      <button
                        disabled={!purchase.canAddToCart}
                        onClick={handleAddToCart}
                        className={`
                          w-full px-4 py-3 rounded-xl font-semibold transition hover:cursor-pointer
                          ${purchase.canAddToCart
                            ? "bg-black text-white hover:opacity-90"
                            : "bg-gray-300 text-gray-700 cursor-not-allowed"
                          }
                        `}
                        type="button"
                      >
                        {purchase.hasOptions && !purchase.canAddToCart ? "Select Options" : "Add to Cart"}
                      </button>

                      <p className="text-xs text-gray-500 mt-3">
                        Taxes & shipping calculated at checkout.
                      </p>
                    </div>

                    {/* View Product Page */}
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-black/10 bg-white p-5">
                      <Link
                        href={`${toProductUrl(currentProduct.path)}?id=${currentProduct.entityId}`}
                        className="
                          text-center text-white w-full px-4 py-3 rounded-xl font-semibold
                          transition bg-gray-400 hover:opacity-90
                        "
                      >
                        View Product Page
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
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
        <div className="relative w-full max-w-[520px] aspect-square rounded-2xl bg-gray-50 overflow-hidden">
          {current?.url ? (
            <Image
              src={current.url}
              alt={current.alt ?? fallbackAlt}
              fill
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
      <div className="mt-4 h-[44px] flex items-center justify-center">
        {total > 1 ? (
          <div className="flex items-center">
            <button
              onClick={prev}
              className="m-2 p-2 rounded-xl bg-white/80 hover:bg-white transition hover:scale-105"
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
              className="m-2 p-2 rounded-xl bg-white/80 hover:bg-white transition hover:scale-105"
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
                  className={`shrink-0 rounded-lg transition ${
                    i === idx
                      ? "ring-2 ring-black/30"
                      : "ring-1 ring-black/10 hover:ring-black/20"
                  } bg-white`}
                  title={`Image ${i + 1}`}
                >
                  <div className="relative w-[52px] h-[52px] rounded-lg overflow-hidden bg-gray-50">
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
