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
  // ✅ Build variant label for display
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

  // Reset selection when switching products
  useEffect(() => {
    setSelectedOptions({});
    setQuantity(1);
    setStep("product");
  }, [currentProduct.entityId]);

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
        console.log("Fetched product detail:", json);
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

  // ✅ Normalize variants: your API returns variants as an array, but we also support edges just in case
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

    // ✅ require selected valueId to be > 0 (not just finite)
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


  // ✅ Add-to-cart should require variant only when options exist
  const canAddToCart = useMemo(() => {
    if (!hasOptions) return true;
    return matchedVariantEntityId !== null;
  }, [hasOptions, matchedVariantEntityId]);

  const handleAddToCart = async () => {
    if (!canAddToCart) return;
    const variantLabel = buildVariantLabel(optionGroups, selectedOptions);
    const variantKey = `${currentProduct.entityId}:${matchedVariantEntityId ?? 0}`;

    // persist for cart UI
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
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="bg-white rounded-xl shadow-xl w-full max-w-4xl h-[80vh] relative flex flex-col overflow-hidden"
      >
        <AnimatePresence mode="wait">
          {step === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white"
            >
              <div
                onClick={handleGoBack}
                className="absolute top-1 left-1 px-2 mt-4 mx-4 font-semibold border-b hover:border-b-2 hover:cursor-pointer"
              >
                Go Back
              </div>

              <h2 className="text-2xl font-bold mb-4">Added to Cart</h2>

              <Link href="/cart" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded">
                Go to Cart
              </Link>

              {relatedProducts.length > 0 && (
                <div className="mt-8 w-full px-8">
                  <h3 className="text-xl font-semibold mb-4">You might also like</h3>
                  <div className="flex flex-wrap gap-4">
                    {relatedProducts.slice(0, 4).map((p) => (
                      <div key={p.entityId} className="w-40 flex flex-col items-center">
                        {p.defaultImage?.url ? (
                          <Image
                            src={p.defaultImage.url}
                            alt={p.defaultImage.altText ?? p.name}
                            width={150}
                            height={150}
                            className="rounded-lg object-contain hover:cursor-pointer"
                            onClick={() => handleSelectNewProduct(p.entityId)}
                          />
                        ) : (
                          <div className="w-40 h-40 bg-gray-200 flex items-center justify-center rounded-lg">
                            No image
                          </div>
                        )}
                        <span className="mt-2 text-center">{p.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {step === "product" && (
            <motion.div
              key="product"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col flex-1"
            >
              <button
                className="absolute top-4 right-4 text-gray-600 text-2xl hover:text-gray-800 cursor-pointer z-10"
                onClick={handleCloseModal}
                type="button"
              >
                &times;
              </button>

              <div className="flex flex-col items-center justify-center md:flex-row flex-1 overflow-auto gap-6 p-4">
                <div className="flex flex-col justify-center w-full h-full">
                  <h2 className="text-2xl font-bold text-center mb-4 px-4">{currentProduct.name}</h2>

                  <div className="w-full flex justify-center items-start">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={currentProduct.defaultImage?.altText ?? currentProduct.name}
                        width={300}
                        height={300}
                        className="max-w-full max-h-[50vh] rounded-lg object-contain"
                      />
                    ) : (
                      <div className="w-64 h-64 bg-gray-200 flex items-center justify-center rounded-lg">
                        No image
                      </div>
                    )}
                  </div>
                </div>

                <div className="w-full flex flex-col gap-4 p-2">
                  {descriptionText ? (
                    <p className="text-gray-700 leading-relaxed">{descriptionText}</p>
                  ) : (
                    <p className="text-gray-500 text-sm">
                      {detailLoading ? "Loading description..." : "Description unavailable."}
                    </p>
                  )}

                  <p className="text-xl font-semibold">
                    {displayPrice !== null ? `$${displayPrice.toFixed(2)}` : "Price unavailable"}
                  </p>

                  <div className="flex flex-col">
                    <span className="block mb-1 font-semibold">Quantity:</span>
                    <div className="flex items-center gap-2">
                      <button
                        className="px-4 py-2 border rounded hover:cursor-pointer"
                        onClick={() => handleQuantityChange(quantity - 1)}
                        type="button"
                      >
                        -
                      </button>
                      <div className="px-4 py-2 border rounded">{quantity}</div>
                      <button
                        className="px-4 py-2 border rounded hover:cursor-pointer"
                        onClick={() => handleQuantityChange(quantity + 1)}
                        type="button"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* ✅ Options (ID-based; supports reliable variant matching) */}
                  {hasOptions &&
                    optionGroups.map((group) => (
                      <div key={group.optionId}>
                        <label className="block mb-1 font-semibold">{group.name}:</label>
                        <select
                          className="w-full border rounded px-3 py-2 hover:cursor-pointer"
                          value={selectedOptions[group.optionId] ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value; // string
                            if (raw === "") {
                              setSelectedOptions((prev) => {
                                const copy = { ...prev };
                                delete copy[group.optionId]; // ✅ truly unselected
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

                  <button
                    disabled={!canAddToCart}
                    onClick={handleAddToCart}
                    className={`w-full mt-4 px-4 py-3 rounded text-white ${canAddToCart
                      ? "bg-blue-600 hover:bg-blue-700 hover:cursor-pointer"
                      : "bg-gray-400 cursor-not-allowed"
                      }`}
                    type="button"
                  >
                    {hasOptions && !canAddToCart ? "Select Options" : "Add to Cart"}
                  </button>
                  <div className="text-xs text-gray-500">
                    matchedVariantEntityId: {String(matchedVariantEntityId)} | selections: {JSON.stringify(selectedOptions)}
                  </div>
                  {/* Optional: link to product page if you have it */}
                  {currentProduct.path ? (
                    <Link className="text-blue-600 underline text-sm" href={currentProduct.path}>
                      View on site
                    </Link>
                  ) : null}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
