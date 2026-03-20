"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Image from "next/image";
import { useProductPurchase } from "@/app/lib/useProductPurchase";
import { useCartContext } from "@/app/lib/cartProvider";
import stripHtml from "@/app/lib/utils/stripHtml";
import Link from "next/link";
import BrandAdWireframe from "./brand/BrandAdWireframe";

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
  brand?: {
    name?: string | null;
  } | null;
  path?: string;
  categories?: {
    edges?: {
      node?: {
        entityId?: number | null;
        name?: string | null;
      } | null;
    }[];
  } | null;
  options?: any;
  variants?: any;
};

type Img = { url: string; alt?: string };
type DescriptionSection = { heading: string; items: string[] };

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

  return urls;
}

export default function UniqueProductPageClient({ product, relatedProducts }: { product: Product, relatedProducts: Product[] }) {
  const purchase = useProductPurchase({
    productId: product.entityId,
    productDetail: product,
  });
  
  const descriptionText = stripHtml(product.description);
  const descriptionSections = useMemo(
    () => (descriptionText ? buildDescriptionSections(descriptionText) : []),
    [descriptionText]
  );

  const categoryNames = useMemo(() => {
    const edges = (product.categories?.edges ?? []) as any[];
    const names = edges
      .map((edge) => edge?.node)
      .map((node) => String(node?.name ?? "").trim())
      .filter((name) => name.length > 0 && name.toLowerCase() !== "shop all");

    return Array.from(new Set(names)).slice(0, 3);
  }, [product.categories?.edges]);

  const primaryCategoryName = useMemo(() => {
    return categoryNames[0] ?? "Industrial Equipment";
  }, [categoryNames]);

  const availabilityLabel = useMemo(() => {
    if ((product as any)?.availabilityV2?.description) {
      return (product as any).availabilityV2.description as string;
    }

    if ((product as any)?.isInStock === true) return "In stock";
    if ((product as any)?.isInStock === false) return "Availability on request";

    return "Quote-ready";
  }, [product]);

  const availabilityTone = (product as any)?.isInStock === false
    ? "border-amber-300/70 bg-amber-50 text-amber-900"
    : "border-emerald-300/70 bg-emerald-50 text-emerald-900";

  const images = useMemo(() => getImageUrls(product), [product]);

  const filteredRelatedProducts = useMemo(() => {
    const currentIds = new Set(getNonShopAllCategoryIds((product.categories?.edges ?? []) as any[]));
    if (currentIds.size === 0) {
      return relatedProducts.filter((rp) => rp.entityId !== product.entityId);
    }

    const hasCategoryDataOnRelated = relatedProducts.some(
      (rp) => (rp.categories?.edges?.length ?? 0) > 0
    );

    // Product page related query may not include categories; in that case keep
    // server-provided related products rather than filtering everything out.
    if (!hasCategoryDataOnRelated) {
      return relatedProducts.filter((rp) => rp.entityId !== product.entityId);
    }

    return relatedProducts.filter((rp) => {
      if (rp.entityId === product.entityId) return false;
      const rpIds = getNonShopAllCategoryIds((rp.categories?.edges ?? []) as any[]);
      return rpIds.some((id) => currentIds.has(id));
    });
  }, [product, relatedProducts]);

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
    
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
    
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
      <div className="mx-auto w-full max-w-[1200px] px-4 py-10 md:px-8">
        <div className="px-1 pb-2 pt-1 md:px-2 md:pb-3">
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

          <h1 className="max-w-4xl text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-gray-900 md:text-4xl">
            {product.name}
          </h1>
          <p className="mt-3 max-w-2xl text-sm font-medium leading-relaxed text-gray-500 md:text-[15px]">
            Built for demanding compressed air workflows, with configuration and pricing details ready directly in this view.
          </p>

          <div className="mt-4 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />
        </div>

        <div className="pt-4 pb-10 md:pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <GalleryPanelFlat
                images={images.slice(0, 10)}
                productName={product.name}
                fallbackAlt={fallbackAlt}
              />
            </div>

            <div className="flex flex-col gap-5">
              <div className="relative overflow-hidden rounded-3xl border border-[#1E3A5F]/12 bg-white p-6 shadow-sm">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1E3A5F] via-[#3A5F87] to-[#8AA2BA]" />
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A5F]">Price</div>
                    <div className="mt-1 text-3xl font-bold text-gray-900">{displayPrice ?? "Price unavailable"}</div>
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
              {(purchase.hasVariantSelection || purchase.hasOptionSelection) && (
                <div className="relative overflow-hidden rounded-3xl border border-[#1E3A5F]/12 bg-white p-6 shadow-sm">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1E3A5F] via-[#3A5F87] to-[#8AA2BA]" />
                  <h3 className="pt-1 text-sm font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]">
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

              <div className="relative overflow-hidden rounded-3xl border border-[#1E3A5F]/12 bg-white p-7 pb-16 shadow-sm">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1E3A5F] via-[#3A5F87] to-[#8AA2BA]" />
                <div className="mb-4 flex items-center justify-between gap-3 pt-1">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]">
                    Product Description
                  </h3>
                </div>

                {descriptionSections.length > 0 ? (
                  <div className="mt-2 grid grid-cols-1 gap-3 pb-4 md:grid-cols-2">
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
                  <p className="text-gray-500 text-sm mt-3">Description unavailable.</p>
                )}
              </div>




            </div>
          </div>

        </div>
        <div className="pb-4">
          {/* <BrandAdWireframe
            brandName={product.brand?.name}
            productName={product.name}
          /> */}
        </div>
        <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen px-4 md:px-8 lg:px-12">
        {filteredRelatedProducts.length > 0 && (
          <div className="my-16 overflow-hidden border-y border-[#1E3A5F]/12 bg-white p-6 shadow-sm md:mt-24 md:rounded-[2rem] md:border md:mx-auto md:max-w-[1400px]">
            <div className="mb-6 flex flex-col md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-3xl font-bold tracking-[-0.02em] text-gray-900">Related Products</h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-500">
                  Explore products similar to {product.name} that might also fit your needs.
                </p>
              </div>

              <div className="text-xs font-medium text-gray-400">
                {Math.min(filteredRelatedProducts.length, 8)} suggestions
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredRelatedProducts.slice(0, 8).map((rp) => {
                const rpImages = getImageUrls(rp);
                const rpFallbackAlt = rp.defaultImage?.altText ?? rp.name;
                const relatedCategory = getNonShopAllCategoryNames(rp.categories?.edges as any[] | undefined)[0] ?? "Related product";
                const startingAtText = (() => {
                  const sale = rp.prices?.salePrice?.value;
                  const base = rp.prices?.price?.value;
                  const value = sale ?? base ?? null;
                  return typeof value === "number"
                    ? `Starting at $${value.toFixed(2)}`
                    : "Starting at Price unavailable";
                })();
                return (
                  <Link href={`/products${rp.path}?id=${rp.entityId}`} key={rp.entityId} className="block w-full">
                    <div className="group relative block w-full overflow-hidden rounded-[1.75rem] border border-[#D9DEE4] bg-white p-5 text-left transition-all duration-200 ease-out hover:-translate-y-[4px] hover:border-[#1E3A5F]/20 hover:shadow-xl">
                      <div className="flex items-center justify-between gap-3">
                        <span className="rounded-full border border-[#1E3A5F]/12 bg-[#1E3A5F]/6 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]">
                          {relatedCategory}
                        </span>
                      </div>

                      <div className="mt-4 min-h-[56px]">
                        <div className="text-lg font-semibold leading-snug text-gray-900 line-clamp-2">{rp.name}</div>
                      </div>

                      <div className="mt-4 flex w-full justify-center bg-white p-3">
                        <div className="relative h-[220px] w-[220px] overflow-hidden">
                        {rpImages[0]?.url ? (
                          <Image
                            src={rpImages[0].url}
                            alt={rpImages[0].alt ?? rpFallbackAlt}
                            width={220}
                            height={220}
                            className="object-contain p-3"
                            sizes="220px"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                            No image
                          </div>
                        )}
                        </div>
                      </div>

                      <div className="mt-5 flex items-end justify-between gap-4">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">Starting at</div>
                          <div className="mt-1 text-base font-semibold text-[#1E3A5F]">
                            {startingAtText.replace(/^Starting at\s*/i, "")}
                          </div>
                        </div>

                        <span className="inline-flex items-center text-sm font-semibold text-[#1E3A5F] transition group-hover:translate-x-1 group-hover:text-[#162E4B]">
                          View details
                        </span>
                      </div>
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

  
  const touchStartX = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const threshold = 40; 
    if (deltaX > threshold) prev();
    else if (deltaX < -threshold) next();
  };

  useEffect(() => setIdx(0), [productName]);

  const current = images[idx] ?? null;

  const next = () => total > 1 && setIdx((i) => (i + 1) % total);
  const prev = () => total > 1 && setIdx((i) => (i - 1 + total) % total);

  return (
    <div className="w-full flex flex-col gap-2">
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

      <div className="h-[36px] flex items-center justify-center">
        <div className="flex items-center">
          <button
            onClick={prev}
            disabled={total <= 1}
            className={`mx-2 rounded-md border border-[#1E3A5F]/15 bg-white/90 p-2 text-[#1E3A5F] transition ${total > 1 ? "hover:bg-[#1E3A5F]/8 hover:cursor-pointer" : "opacity-50 cursor-not-allowed"}`}
            type="button"
            title="Previous image"
          >
            <span className="text-lg mx-2">‹</span>
          </button>

          <span className="text-xs text-gray-500 w-[64px] text-center">
            {Math.min(idx + 1, Math.max(total, 1))}/{Math.max(total, 1)}
          </span>

          <button
            onClick={next}
            disabled={total <= 1}
            className={`mx-2 rounded-md border border-[#1E3A5F]/15 bg-white/90 p-2 text-[#1E3A5F] transition ${total > 1 ? "hover:bg-[#1E3A5F]/8 hover:cursor-pointer" : "opacity-50 cursor-not-allowed"}`}
            type="button"
            title="Next image"
          >
            <span className="text-lg mx-2">›</span>
          </button>
        </div>
      </div>

      <div className="h-[52px] flex items-center justify-center">
        <div className="w-full overflow-x-auto">
          <div className="flex gap-2 justify-center px-1 pb-1">
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                type="button"
                onClick={() => setIdx(i)}
                disabled={total <= 1}
                className={`shrink-0 rounded-md border transition ${i === idx ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/8" : "border-[#1E3A5F]/15 bg-white"} ${total > 1 ? "hover:cursor-pointer" : "cursor-default"}`}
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
      </div>

      
    </div>
  );
}

