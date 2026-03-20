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
  focusOptionsOnOpen?: boolean;
};

type Img = { url: string; alt?: string };
type DescriptionSection = { heading: string; items: string[] };

function getNonShopAllCategoryIds(edges: any[] | undefined): number[] {
  return (edges ?? [])
    .map((e) => e?.node)
    .filter(Boolean)
    .filter((node: any) => {
      const name = String(node?.name ?? "").trim().toLowerCase();
      return name !== "shop all";
    })
    .map((node: any) => Number(node?.entityId))
    .filter((id: number) => Number.isFinite(id));
}

function getNonShopAllCategoryNames(edges: any[] | undefined): string[] {
  return Array.from(
    new Set(
      (edges ?? [])
        .map((e) => e?.node)
        .filter(Boolean)
        .map((node: any) => String(node?.name ?? "").trim())
        .filter((name: string) => name.length > 0 && name.toLowerCase() !== "shop all")
    )
  );
}

const SPEC_HEADINGS = new Set([
  "General Specifications",
  "Operating Pressure",
  "Max. inlet temperature",
  "Flow rate",
  "Pressure dew point",
  "Power supply",
  "Refrigerant",
]);

function isLikelySpecHeading(label: string): boolean {
  const value = label.trim();
  if (!value) return false;
  if (value.length > 80) return false;
  if (!/^[A-Z]/.test(value)) return false;
  if (!/^[A-Za-z0-9@/%().,+\- ]+$/.test(value)) return false;
  return true;
}

function buildDescriptionSections(text: string): DescriptionSection[] {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: DescriptionSection[] = [];
  let current: DescriptionSection | null = null;

  const ensureCurrent = (): DescriptionSection => {
    if (!current) {
      current = { heading: "Overview", items: [] };
      sections.push(current);
    }
    return current;
  };

  for (const line of lines) {
    const match = line.match(/^([^:]{2,60}):\s*(.*)$/);
    const maybeHeading = match?.[1]?.trim() ?? "";
    const rest = match?.[2]?.trim() ?? "";

    if (SPEC_HEADINGS.has(line)) {
      current = { heading: line, items: [] };
      sections.push(current);
      continue;
    }

    if (
      SPEC_HEADINGS.has(maybeHeading) ||
      (isLikelySpecHeading(maybeHeading) && rest.length === 0)
    ) {
      current = { heading: maybeHeading, items: [] };
      if (rest) current.items.push(rest);
      sections.push(current);
      continue;
    }

    if (maybeHeading && rest) {
      const activeSection = ensureCurrent();
      activeSection.items.push(`${maybeHeading}: ${rest}`);
      continue;
    }

    const activeSection = ensureCurrent();
    activeSection.items.push(line.replace(/^[-*•]\s*/, ""));
  }

  return sections;
}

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
  focusOptionsOnOpen = false,
}: ProductModalProps) {
  const { fetchCart, setDropdownOpen } = useCartContext();
  console.log("Rendering ProductModal for product:", currentProduct);
  const [adding, setAdding] = useState(false);
  const [addedFlash, setAddedFlash] = useState(false);

  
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

  
  const images = useMemo(
    () => getImageUrlsFromDetailOrProduct(productDetail, currentProduct),
    [productDetail, currentProduct]
  );

  const defaultImageUrl = currentProduct.defaultImage?.url ?? null;

  const galleryImages = useMemo(
    () => {
      if (images.length <= 1) return images;

      if (!defaultImageUrl) return images.slice(0, 10);

      const nonDefaultImages = images.filter((img) => img.url !== defaultImageUrl);
      if (nonDefaultImages.length > 0) return nonDefaultImages.slice(0, 10);

      return images.slice(0, 1);
    },
    [images, defaultImageUrl]
  );

  
  const currentCategoryIds = useMemo(() => {
    const edges =
      (productDetail?.categories?.edges ??
        currentProduct?.categories?.edges ??
        []) as any[];
    return getNonShopAllCategoryIds(edges);
  }, [currentProduct, productDetail]);

  const [relatedProducts, setRelatedProducts] = useState<StorefrontProduct[]>([]);

  useEffect(() => {
    if (!currentCategoryIds.length) {
      setRelatedProducts([]);
      return;
    }

    const currentCategorySet = new Set(currentCategoryIds);
    const filtered = products.filter((p) => {
      const ids = getNonShopAllCategoryIds((p.categories?.edges ?? []) as any[]);
      return ids.some((id) => currentCategorySet.has(id));
    });


    setRelatedProducts(filtered.filter((p) => p.entityId !== currentProduct.entityId));
  }, [currentCategoryIds, products, currentProduct.entityId]);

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
      fetchCart(); 
      
      setAddedFlash(true);

      
      window.setTimeout(() => {
        handleCloseModal();

        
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
  const scrollContentRef = useRef<HTMLDivElement>(null);
  const optionsSectionRef = useRef<HTMLDivElement>(null);
  const firstOptionSelectRef = useRef<HTMLSelectElement | null>(null);
  const hasFocusedOptionsRef = useRef(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleCloseModal();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleCloseModal]);

  useEffect(() => {
    hasFocusedOptionsRef.current = false;
    firstOptionSelectRef.current = null;
  }, [currentProduct.entityId, focusOptionsOnOpen]);

  const descriptionText = useMemo(() => {
    const desc = productDetail?.description ?? (currentProduct as any)?.description ?? null;
    return desc ? stripHtml(String(desc)) : "";
  }, [productDetail, currentProduct]);

  const descriptionSections = useMemo(
    () => (descriptionText ? buildDescriptionSections(descriptionText) : []),
    [descriptionText]
  );

  const categoryNames = useMemo(() => {
    const edges = (productDetail?.categories?.edges ?? currentProduct.categories?.edges ?? []) as any[];
    const names = edges
      .map((edge) => edge?.node)
      .map((node) => String(node?.name ?? "").trim())
      .filter((name) => name.length > 0 && name.toLowerCase() !== "shop all");

    return Array.from(new Set(names)).slice(0, 3);
  }, [currentProduct.categories?.edges, productDetail?.categories?.edges]);

  const primaryCategoryName = useMemo(() => {
    return categoryNames[0] ?? "Industrial Equipment";
  }, [categoryNames]);

  const availabilityLabel = useMemo(() => {
    if (currentProduct.availabilityV2?.description) {
      return currentProduct.availabilityV2.description;
    }

    if (currentProduct.isInStock === true) return "In stock";
    if (currentProduct.isInStock === false) return "Availability on request";

    return "Quote-ready";
  }, [currentProduct.availabilityV2?.description, currentProduct.isInStock]);

  const availabilityTone = currentProduct.isInStock === false
    ? "border-amber-300/70 bg-amber-50 text-amber-900"
    : "border-emerald-300/70 bg-emerald-50 text-emerald-900";

  useEffect(() => {
    if (!focusOptionsOnOpen) return;
    if (!(purchase.hasVariantSelection || purchase.hasOptionSelection)) return;
    if (hasFocusedOptionsRef.current) return;

    const scrollContainer = scrollContentRef.current;
    const optionsSection = optionsSectionRef.current;
    if (!scrollContainer || !optionsSection) return;

    hasFocusedOptionsRef.current = true;

    const timer = window.setTimeout(() => {
      const containerRect = scrollContainer.getBoundingClientRect();
      const sectionRect = optionsSection.getBoundingClientRect();
      const nextTop = scrollContainer.scrollTop + (sectionRect.top - containerRect.top) - 16;

      scrollContainer.scrollTo({
        top: Math.max(0, nextTop),
        behavior: "smooth",
      });

      window.setTimeout(() => {
        firstOptionSelectRef.current?.focus();
      }, 180);
    }, 80);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    currentProduct.entityId,
    focusOptionsOnOpen,
    purchase.hasOptionSelection,
    purchase.hasVariantSelection,
  ]);

  const isAddToCartState =
    purchase.canAddToCart && !adding && !addedFlash;
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overscroll-contain bg-black/70 backdrop-blur-sm sm:items-center sm:justify-center sm:p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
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
        <motion.div
          key={currentProduct.entityId}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="flex-1 flex flex-col min-h-0 bg-[#EEF2F6]"
        >
          <div className="relative flex items-start rounded-none sm:rounded-t-2xl border-b border-black/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(245,248,251,0.98))] px-6 py-6 pr-24 sm:py-5 sm:pr-28">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 pb-3">
                {categoryNames.length > 0 ? (
                  categoryNames.map((categoryName) => (
                    <span
                      key={categoryName}
                      className="rounded-full border border-[#1E3A5F]/15 bg-[#1E3A5F]/6 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]"
                    >
                      {categoryName}
                    </span>
                  ))
                ) : (
                  <span className="rounded-full border border-[#1E3A5F]/15 bg-[#1E3A5F]/6 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]">
                    {primaryCategoryName}
                  </span>
                )}
                <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${availabilityTone}`}>
                  {availabilityLabel}
                </span>
              </div>

              <h2 className="max-w-4xl text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-gray-900 md:text-4xl">
                {currentProduct.name}
              </h2>

              <p className="mt-3 max-w-2xl text-sm font-medium leading-relaxed text-gray-500 md:text-[15px]">
                Built for demanding compressed air workflows, with configuration and pricing details ready directly in this view.
              </p>
            </div>

            <button
              className="group absolute right-0 top-0 inline-flex h-12 w-12 items-center justify-center rounded-bl-xl border-b border-l border-[#1E3A5F]/20 bg-white/92 text-[#1E3A5F]/75 backdrop-blur-sm transition duration-200 hover:cursor-pointer hover:border-red-300/70 hover:bg-red-50 hover:text-red-600 sm:h-14 sm:w-14"
              onClick={handleCloseModal}
              type="button"
              aria-label="Close"
            >
              <span className="flex h-full w-full items-center justify-center text-[26px] leading-none transition-transform duration-200 group-hover:scale-120 sm:text-[30px]">
                &times;
              </span>
            </button>
          </div>

          <div ref={scrollContentRef} className="flex-1 min-h-0 overflow-auto bg-[#EEF2F6] p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="lg:sticky lg:top-6 lg:self-start">
                <GalleryPanelFlat
                  images={galleryImages}
                  productName={currentProduct.name}
                  fallbackAlt={currentProduct.defaultImage?.altText ?? currentProduct.name}
                />
              </div>

              <div className="flex flex-col justify-center gap-5">
                <div className="relative overflow-hidden rounded-3xl border border-[#1E3A5F]/12 bg-white p-7 pb-16 shadow-sm">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1E3A5F] via-[#3A5F87] to-[#8AA2BA]" />
                  <div className="mb-4 flex items-center justify-between gap-3 pt-1">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]">
                      Product Description
                    </h3>
                  </div>

                  {descriptionSections.length > 0 ? (
                    <div className="mt-2 pb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {descriptionSections.map((section, sectionIdx) => {
                        const isOverview = section.heading.toLowerCase() === "overview";
                        const hasSingleItem = section.items.length === 1;

                        return (
                          <div
                            key={`${section.heading}-${sectionIdx}`}
                            className={`rounded-2xl border border-[#1E3A5F]/12 bg-[#F8FBFE] p-4 ${isOverview ? "md:col-span-2" : ""}`}
                          >
                            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A5F]">
                              {section.heading}
                            </h4>

                            {hasSingleItem ? (
                              <p className={`mt-2 leading-relaxed text-gray-700 ${isOverview ? "text-[15px]" : "text-sm"}`}>
                                {section.items[0]}
                              </p>
                            ) : section.items.length > 1 ? (
                              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-gray-700 marker:text-[#1E3A5F]/60">
                                {section.items.map((item, itemIdx) => (
                                  <li key={`${section.heading}-${itemIdx}`}>{item}</li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-sm mt-3">
                      {detailLoading ? "Loading description..." : "Description unavailable."}
                    </p>
                  )}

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

                {(purchase.hasVariantSelection || purchase.hasOptionSelection) && (
                  <div ref={optionsSectionRef} className="rounded-2xl border border-[#1E3A5F]/15 bg-white/90 p-5">
                    <h3 className="text-sm uppercase tracking-widest text-gray-500">
                      {purchase.hasVariantSelection ? "Configure" : "Options"}
                    </h3>

                    <div className="mt-4 grid grid-cols-1 gap-4">
                      {(purchase.hasVariantSelection
                        ? purchase.variantOptionGroups
                        : purchase.optionGroups
                      ).map((group: any, groupIdx: number) => {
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
                              ref={groupIdx === 0 ? firstOptionSelectRef : undefined}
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

            {relatedProducts.length > 0 && (
              <div className="-mx-6 mt-10 border-t border-[#1E3A5F]/12 bg-white px-6 pb-6 pt-8">
                <div className="mb-6 flex flex-col md:flex-row md:items-end md:justify-between">
                  <div>
                    <h3 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-gray-900">
                      Related Products
                    </h3>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-500">
                      Explore products similar to {currentProduct.name} that might also fit your needs.
                    </p>
                  </div>

                  <div className="text-xs font-medium text-gray-400">
                    {Math.min(relatedProducts.length, 8)} suggestions
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {relatedProducts.slice(0, 8).map((p) => {
                    const firstImage = p.images?.edges?.[0]?.node?.url ?? null;
                    const secondImage = p.images?.edges?.[1]?.node?.url ?? null;
                    const startingAtText = getStartingAtPriceText(p);
                    const relatedCategory = getNonShopAllCategoryNames(p.categories?.edges as any[] | undefined)[0] ?? "Related product";
                    const relatedAvailability = p.isInStock === false ? "Availability on request" : "Available to configure";
                    return (
                      <Link
                        key={p.entityId}
                        href={`${toProductUrl((p as any).path)}?id=${p.entityId}`}
                        className="
                        group relative block w-full overflow-hidden rounded-[1.75rem] border border-[#D9DEE4] bg-white p-5 text-left
                        transition-all duration-200 ease-out hover:-translate-y-[4px] hover:border-[#1E3A5F]/20 hover:shadow-xl
                      "
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="rounded-full border border-[#1E3A5F]/12 bg-[#1E3A5F]/6 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]">
                            {relatedCategory}
                          </span>
                        </div>

                        <div className="mt-4 min-h-[56px]">
                          <div className="text-lg font-semibold leading-snug text-gray-900 line-clamp-2">
                            {p.name}
                          </div>
                        </div>

                        <div className="mt-4 flex w-full justify-center bg-white p-3">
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

                        <div className="mt-5 flex items-end justify-between gap-4">
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">
                              Starting at
                            </div>
                            <div className="mt-1 text-base font-semibold text-[#1E3A5F]">
                              {startingAtText.replace(/^Starting at\s*/i, "")}
                            </div>
                          </div>

                          <span className="inline-flex items-center text-sm font-semibold text-[#1E3A5F] transition group-hover:translate-x-1 group-hover:text-[#162E4B]">
                            View details
                          </span>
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

      <div className="mt-4 flex items-center justify-center">
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={prev}
            disabled={total <= 1}
            aria-label="Previous image"
            className={`m-2 flex flex-col items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white/90 px-4 text-2xl text-[#1E3A5F] transition ${total > 1 ? "hover:bg-[#1E3A5F]/8 hover:cursor-pointer" : "opacity-50"}`}
            title="Previous image"
          >
            <span className="pb-1">‹</span>
          </button>

          <span className="text-md text-gray-500 w-[64px] text-center">
            {Math.min(idx + 1, Math.max(total, 1))}/{Math.max(total, 1)}
          </span>

          <button
            type="button"
            onClick={next}
            disabled={total <= 1}
            aria-label="Next image"
            className={`m-2 flex flex-col items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white/90 px-4 text-2xl text-[#1E3A5F] transition ${total > 1 ? "hover:bg-[#1E3A5F]/8 hover:cursor-pointer" : "opacity-50"}`}
            title="Next image"
          >
            <span className="pb-1">›</span>
          </button>
        </div>
      </div>

      <div className="h-[60px] flex items-center justify-center">
        <div className="w-full overflow-x-auto">
          <div className="flex gap-2 justify-center px-1 pb-1">
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                type="button"
                onClick={() => setIdx(i)}
                disabled={total <= 1}
                className={`shrink-0 rounded-md border transition ${i === idx
                  ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/8"
                  : "border-[#1E3A5F]/15 bg-white"
                  } ${total > 1 ? "hover:cursor-pointer" : "cursor-default"}`}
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
      </div>
    </div>
  );
}
