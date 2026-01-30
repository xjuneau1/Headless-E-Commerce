"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { addToCart } from "@/app/lib/cartClient";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";

type ProductModalProps = {
  products: StorefrontProduct[];
  currentProduct: StorefrontProduct;
  setCurrentProduct: (p: StorefrontProduct | null) => void;
  handleCloseModal: () => void;
  startOnSuccess?: boolean;
};

function stripHtml(input?: string | null) {
  if (!input) return "";
  return input.replace(/<[^>]*>/g, "");
}

type OptionGroup = {
  optionId: number;
  name: string;
  isRequired: boolean;
  values: { valueId: number; label: string }[];
};

export default function ProductModal({
  products,
  currentProduct,
  startOnSuccess,
  setCurrentProduct,
  handleCloseModal,
}: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [step, setStep] = useState<"product" | "success">("product");

  // ✅ Hydrated detail payload from /api/products/[id]
  const [productDetail, setProductDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // ✅ Store selections as IDs: optionEntityId -> valueEntityId
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});

  const handleSelectChange = (optionEntityId: number, valueEntityId: number) => {
    setSelectedOptions((prev) => ({ ...prev, [optionEntityId]: valueEntityId }));
  };

  function buildVariantLabel(
    optionGroups: { optionId: number; name: string; values: { valueId: number; label: string }[] }[],
    selectedOptions: Record<number, number>
  ) {
    const parts: string[] = [];
    for (const g of optionGroups) {
      const selectedValueId = selectedOptions[g.optionId];
      if (!selectedValueId) continue;
      const v = g.values.find((x) => x.valueId === selectedValueId);
      if (v) parts.push(`${g.name}: ${v.label}`);
    }
    return parts.join(" / ");
  }

  // ✅ lock background scroll while modal is mounted
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  // Reset selection when switching products
  useEffect(() => {
    setSelectedOptions({});
    setQuantity(1);
    setStep(startOnSuccess ? "success" : "product");
  }, [currentProduct.entityId, startOnSuccess]);

  const handleQuantityChange = (value: number) => {
    setQuantity(Math.max(1, value));
  };

  // Price (storefront shape) — uses detail if present, otherwise list
  const displayPrice = useMemo(() => {
    const p: any = productDetail ?? currentProduct;
    const sale = p?.prices?.salePrice?.value;
    const base = p?.prices?.price?.value;
    return sale ?? base ?? null;
  }, [currentProduct, productDetail]);

  // Images: prefer gallery images from detail; fallback to defaultImage from list
  const galleryImages = useMemo(() => {
    const edges = productDetail?.images?.edges ?? [];
    return edges.map((e: any) => e?.node?.url).filter(Boolean) as string[];
  }, [productDetail]);

  const imageUrl = useMemo(() => {
    if (galleryImages.length > 0) return galleryImages[0];
    return currentProduct?.defaultImage?.url ?? null;
  }, [galleryImages, currentProduct]);

  // Category id for related products (storefront shape)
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

  // ✅ Fetch product details when modal opens / product changes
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

  // ✅ Build option groups from detail payload (uses IDs)
  const optionGroups = useMemo<OptionGroup[]>(() => {
    const edges = productDetail?.options?.edges ?? [];

    return edges
      .map((e: any) => e?.node)
      .filter(Boolean)
      .map((opt: any) => ({
        optionId: Number(opt.entityId),
        name: String(opt.displayName ?? ""),
        isRequired: !!opt.isRequired,
        values: (opt.values?.edges ?? [])
          .map((ve: any) => ve?.node)
          .filter(Boolean)
          .map((v: any) => ({
            valueId: Number(v.entityId),
            label: String(v.label ?? ""),
          })),
      }))
      .filter((g: OptionGroup) => Number.isFinite(g.optionId) && !!g.name && g.values.length > 0);
  }, [productDetail]);

  const hasOptions = optionGroups.length > 0;

  // ✅ Normalize variants: array or edges
  const variantList = useMemo<any[]>(() => {
    const v = productDetail?.variants;
    if (Array.isArray(v)) return v;
    if (v?.edges) return (v.edges ?? []).map((e: any) => e?.node).filter(Boolean);
    return [];
  }, [productDetail]);

  // ✅ Find matched variantEntityId by optionId/valueId
  const matchedVariantEntityId = useMemo<number | null>(() => {
    if (!variantList.length) return null;

    const requiredOptionIds = optionGroups
      .filter((g) => g.isRequired)
      .map((g) => g.optionId);

    const allRequiredSelected = requiredOptionIds.every((id) => {
      const v = Number(selectedOptions[id]);
      return Number.isFinite(v) && v > 0;
    });

    if (!allRequiredSelected) return null;

    for (const variant of variantList) {
      const vId = Number(variant?.entityId);
      if (!Number.isFinite(vId)) continue;

      const vMap: Record<number, number> = {};
      const vOptEdges = variant?.options?.edges ?? [];

      for (const oe of vOptEdges) {
        const opt = oe?.node;
        const optionId = Number(opt?.entityId);
        const valueId = Number(opt?.values?.edges?.[0]?.node?.entityId);
        if (Number.isFinite(optionId) && Number.isFinite(valueId)) {
          vMap[optionId] = valueId;
        }
      }

      const matches = requiredOptionIds.every((oid) => vMap[oid] === Number(selectedOptions[oid]));
      if (matches) return vId;
    }

    return null;
  }, [variantList, optionGroups, selectedOptions]);

  const canAddToCart = useMemo(() => {
    if (!hasOptions) return true;
    return matchedVariantEntityId !== null;
  }, [hasOptions, matchedVariantEntityId]);

  const handleAddToCart = async () => {
    if (!canAddToCart) return;

    const variantLabel = buildVariantLabel(optionGroups, selectedOptions);
    const variantKey = `${currentProduct.entityId}:${matchedVariantEntityId ?? 0}`;
    localStorage.setItem(`variantLabel:${variantKey}`, variantLabel);

    await addToCart({
      productId: currentProduct.entityId,
      quantity,
      ...(matchedVariantEntityId ? { variantId: matchedVariantEntityId } : {}),
    });

    setStep("success");
  };

  const handleGoBack = () => setStep("product");

  const handleSelectNewProduct = (id: number) => {
    const p = products.find((x) => x.entityId === id);
    if (p) {
      setStep("product");
      setCurrentProduct(p);
    }
  };

  const modalRef = useRef<HTMLDivElement>(null);

  // ✅ close when clicking outside modal
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleCloseModal();
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [handleCloseModal]);

  // Description: prefer detail.description if present
  const descriptionText = useMemo(() => {
    const desc = productDetail?.description ?? (currentProduct as any)?.description ?? null;
    return desc ? stripHtml(String(desc)) : "";
  }, [productDetail, currentProduct]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overscroll-contain">
      {/* overlay */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div
        ref={modalRef}
        className="
          relative w-full max-w-[92vw] h-[92vh]
          rounded-2xl overflow-hidden
          border border-white/10
          bg-gradient-to-b from-white to-gray-50
          shadow-2xl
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
                  className="px-3 py-2 rounded-xl border border-black/10 hover:border-black/60 bg-white shadow-sm hover:shadow transition hover:cursor-pointer transform transition-transform duration-300 hover:scale-103"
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

              {/* ✅ only this area scrolls */}
              <div className="flex-1 overflow-auto p-6">
                <div className="max-w-2xl mx-auto text-center">
                  <h2 className="text-3xl font-bold">Added to cart</h2>
                  <p className="text-gray-600 mt-2">Your item was added successfully.</p>

                  <Link
                    href="/cart"
                    className="inline-flex items-center justify-center mt-6 px-6 py-3 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition transition hover:cursor-pointer transform transition-transform duration-300 hover:scale-103"
                  >
                    Go to Cart
                  </Link>
                </div>

                {relatedProducts.length > 0 && (
                  <div className="mt-10">
                    <h3 className="text-xl font-semibold mb-4">You might also like</h3>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {relatedProducts.slice(0, 4).map((p) => (
                        <button
                          key={p.entityId}
                          type="button"
                          onClick={() => handleSelectNewProduct(p.entityId)}
                          className="
                            group rounded-2xl p-4 text-left
                            border border-black/10 bg-white
                            shadow-sm hover:shadow-lg transition hover:cursor-pointer
                          "
                        >
                          <div className="relative w-full aspect-square rounded-xl bg-gray-50 border border-black/5 overflow-hidden">
                            {p.defaultImage?.url ? (
                              <Image
                                src={p.defaultImage.url}
                                alt={p.defaultImage.altText ?? p.name}
                                fill
                                className="object-contain p-3"
                                sizes="160px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                                No image
                              </div>
                            )}
                          </div>


                          <div className="mt-3 text-sm font-semibold leading-snug max-h-[2.6rem] overflow-hidden">
                            {p.name}
                          </div>
                        </button>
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
                <div className="min-w-0">

                  <h2 className="text-xl md:text-2xl font-bold truncate">
                    {currentProduct.name}
                  </h2>
                  <p className="text-sm text-gray-500">{detailLoading ? "Loading details..." : " "}</p>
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

              {/* ✅ only this area scrolls */}
              <div className="flex-1 min-h-0 overflow-auto p-6 p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* LEFT: gallery */}
                  <GalleryPanel
                    imageUrl={imageUrl}
                    galleryImages={galleryImages}
                    productName={currentProduct.name}
                    productAlt={currentProduct.defaultImage?.altText ?? currentProduct.name}
                  />

                  {/* RIGHT: details */}
                  <div className="flex flex-col gap-5">
                    {/* description */}
                    <div className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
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
                    <div className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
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
                              className="w-10 h-10 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition"
                              onClick={() => handleQuantityChange(quantity - 1)}
                              type="button"
                            >
                              −
                            </button>
                            <div className="w-12 h-10 rounded-xl border border-black/10 bg-gray-50 flex items-center justify-center font-semibold">
                              {quantity}
                            </div>
                            <button
                              className="w-10 h-10 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition"
                              onClick={() => handleQuantityChange(quantity + 1)}
                              type="button"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* options */}
                    {hasOptions && (
                      <div className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
                        <h3 className="text-sm uppercase tracking-widest text-gray-500">
                          Options
                        </h3>

                        <div className="mt-4 grid grid-cols-1 gap-4">
                          {optionGroups.map((group) => (
                            <div key={group.optionId}>
                              <label className="block mb-2 font-semibold">
                                {group.name}
                                {group.isRequired ? <span className="text-red-500"> *</span> : null}
                              </label>

                              <select
                                className="w-full rounded-xl border border-black/10 bg-white px-3 py-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-black/10"
                                value={selectedOptions[group.optionId] ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === "") {
                                    setSelectedOptions((prev) => {
                                      const copy = { ...prev };
                                      delete copy[group.optionId];
                                      return copy;
                                    });
                                    return;
                                  }
                                  handleSelectChange(group.optionId, Number(raw));
                                }}
                              >
                                <option value="">Select {group.name}</option>
                                {group.values.map((v) => (
                                  <option key={v.valueId} value={v.valueId}>
                                    {v.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 text-sm text-gray-500">
                          {buildVariantLabel(optionGroups, selectedOptions) || "No options selected."}
                        </div>
                      </div>
                    )}

                    {/* CTA */}
                    <div className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
                      <button
                        disabled={!canAddToCart}
                        onClick={handleAddToCart}
                        className={`
                          w-full px-4 py-3 rounded-xl font-semibold
                          transition shadow-sm hover:cursor-pointer hover:bg-blue-600
                          ${canAddToCart
                            ? "bg-black text-white hover:shadow-md"
                            : "bg-gray-300 text-gray-700 cursor-not-allowed"
                          }
                        `}
                        type="button"
                      >
                        {hasOptions && !canAddToCart ? "Select Options" : "Add to Cart"}
                      </button>

                      <p className="text-xs text-gray-500 mt-3">
                        Taxes & shipping calculated at checkout.
                      </p>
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

/** Image gallery with arrows + thumbs (no line-clamp) */
function GalleryPanel({
  imageUrl,
  galleryImages,
  productName,
  productAlt,
}: {
  imageUrl: string | null;
  galleryImages: string[];
  productName: string;
  productAlt: string;
}) {
  const images = useMemo(() => {
    if (galleryImages?.length) return galleryImages;
    return imageUrl ? [imageUrl] : [];
  }, [galleryImages, imageUrl]);

  const [idx, setIdx] = useState(0);
  const total = images.length;

  useEffect(() => setIdx(0), [productName]);

  const next = () => total > 1 && setIdx((i) => (i + 1) % total);
  const prev = () => total > 1 && setIdx((i) => (i - 1 + total) % total);

  const current = images[idx] ?? null;

  return (
    <div className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
      <div className="text-sm uppercase tracking-widest text-gray-500">
        Product images
      </div>

      <div className="mt-4 flex justify-center">
        <div className="relative w-full max-w-[520px] aspect-square rounded-2xl bg-gray-50 border border-black/5 shadow-inner overflow-hidden">
          {current ? (
            <Image
              src={current}
              alt={productAlt}
              fill
              className="object-contain p-4"
              sizes="420px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
              No image
            </div>
          )}
        </div>
      </div>

      {/* arrows row (reserved) */}
      <div className="mt-4 h-[44px] flex items-center justify-center">
        {total > 1 ? (
          <div className="flex items-center">
            <button
              onClick={prev}
              className="m-2 p-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow hover:scale-105 transition"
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
              className="m-2 p-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow hover:scale-105 transition"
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

      {/* thumbs (reserved) */}
      <div className="h-[56px] flex items-center justify-center">
        {total > 1 ? (
          <div className="w-full overflow-x-auto">
            <div className="flex gap-2 justify-center px-1 pb-1">
              {images.map((u, i) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={`shrink-0 rounded-lg border ${i === idx ? "border-black" : "border-transparent"
                    } bg-white shadow-sm hover:shadow transition`}
                  title={`Image ${i + 1}`}
                >
                  <div className="relative w-[44px] h-[44px] rounded-lg overflow-hidden bg-gray-50">
                    <Image
                      src={u}
                      alt={productAlt}
                      fill
                      className="object-contain p-1"
                      sizes="44px"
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
