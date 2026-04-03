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
type QuoteFormState = {
  name: string;
  email: string;
  company: string;
  phone: string;
  quantity: string;
  message: string;
};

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

  const brandName = useMemo(() => {
    return String(product.brand?.name ?? "").trim();
  }, [product.brand?.name]);

  const heroDescription = useMemo(() => {
    const allItems = descriptionSections.flatMap((section) => section.items);
    const combined = allItems.join(" ").trim();

    if (!combined) {
      return "Built for demanding compressed air workflows, with configuration and pricing details ready directly in this view.";
    }

    return combined;
  }, [descriptionSections]);

  const availabilityLabel = useMemo(() => {
    if ((product as any)?.availabilityV2?.description) {
      return (product as any).availabilityV2.description as string;
    }

    if ((product as any)?.isInStock === true) return "In stock";
    if ((product as any)?.isInStock === false) return "Availability on request";

    return "Quote-ready";
  }, [product]);

  const availabilityTextTone = (product as any)?.isInStock === false
    ? "text-amber-700"
    : "text-emerald-700";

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

  const selectedOptionsSummary = useMemo(() => {
    const groups = (purchase.hasVariantSelection
      ? purchase.variantOptionGroups
      : purchase.optionGroups) as any[];

    const selected = groups
      .map((group: any) => {
        const selectedValueId = purchase.selectedOptions[group.optionId];
        if (selectedValueId == null) return null;

        const selectedValue = group.values?.find((value: any) => value.valueId === selectedValueId);
        const cleanedGroupName = String(group.name ?? "")
          .replace(/^configuration$/i, "")
          .trim();
        return selectedValue
          ? cleanedGroupName
            ? `${cleanedGroupName}: ${selectedValue.label}`
            : `${selectedValue.label}`
          : null;
      })
      .filter(Boolean);

    return selected.length > 0 ? selected.join(", ") : "No options selected";
  }, [
    purchase.hasVariantSelection,
    purchase.optionGroups,
    purchase.selectedOptions,
    purchase.variantOptionGroups,
  ]);

  useEffect(() => {
    purchase.setSelectedOptions({});
    purchase.setSelectedVariantId(null);
    purchase.setQuantity(1);
    setIsQuoteModalOpen(false);
    setQuoteStatus(null);
    setQuoteForm({
      name: "",
      email: "",
      company: "",
      phone: "",
      quantity: "1",
      message: `I'm interested in a personalized quote for ${product.name}.`,
    });

    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
    
  }, [product.entityId]);

  const handleQty = (next: number) => purchase.setQuantity(Math.max(1, next));

  const [adding, setAdding] = useState(false);
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [isQuoteSubmitting, setIsQuoteSubmitting] = useState(false);
  const [quoteStatus, setQuoteStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [quoteForm, setQuoteForm] = useState<QuoteFormState>({
    name: "",
    email: "",
    company: "",
    phone: "",
    quantity: "1",
    message: "",
  });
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

  const openQuoteModal = () => {
    setQuoteStatus(null);
    setQuoteForm((prev) => ({
      ...prev,
      quantity: String(Math.max(1, purchase.quantity)),
      message: prev.message.trim() || `I'm interested in a personalized quote for ${product.name}.`,
    }));
    setIsQuoteModalOpen(true);
  };

  const updateQuoteField = (field: keyof QuoteFormState, value: string) => {
    setQuoteForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleQuoteSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isQuoteSubmitting) return;

    try {
      setIsQuoteSubmitting(true);
      setQuoteStatus(null);

      const response = await fetch("/api/quote-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...quoteForm,
          productId: product.entityId,
          productName: product.name,
          productPath: product.path ?? "",
          price: displayPrice ?? "Price unavailable",
          selectedOptions: selectedOptionsSummary,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.error || "Unable to send quote request right now.");
      }

      setQuoteStatus({
        type: "success",
        message: "Your quote request has been sent. We’ll follow up shortly.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to send quote request right now.";
      setQuoteStatus({ type: "error", message });
    } finally {
      setIsQuoteSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8 md:py-10">
        <article>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <GalleryPanelFlat
                images={images.slice(0, 10)}
                productName={product.name}
                fallbackAlt={fallbackAlt}
              />
            </div>

            <div className="flex flex-col gap-6">
              <div>
                <div className="flex min-h-[1.1rem] flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E] sm:text-[11px]">
                  {brandName ? <span className="truncate">{brandName}</span> : null}
                  {brandName ? <span className="text-[#1E3A5F]/35">•</span> : null}
                  <span className="truncate">{primaryCategoryName}</span>
                  <span className="text-[#1E3A5F]/35">•</span>
                  <span className={availabilityTextTone}>{availabilityLabel}</span>
                </div>

                <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight text-[#1E3A5F] md:text-4xl">
                  {product.name}
                </h1>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600">
                  {heroDescription}
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">Price</div>
                  <div className="mt-1 text-3xl font-bold tracking-tight text-[#0E2A47]">
                    {displayPrice ?? "Price unavailable"}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">Quantity</div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      className="flex h-10 w-10 items-center justify-center border border-black/10 text-lg text-[#1E3A5F] transition hover:bg-[#F4F8FC] hover:cursor-pointer disabled:cursor-not-allowed"
                      onClick={() => handleQty(purchase.quantity - 1)}
                      type="button"
                    >
                      −
                    </button>
                    <div className="flex h-10 w-12 items-center justify-center border border-black/10 text-sm font-semibold text-gray-900">
                      {purchase.quantity}
                    </div>
                    <button
                      className="flex h-10 w-10 items-center justify-center border border-black/10 text-lg text-[#1E3A5F] transition hover:bg-[#F4F8FC] hover:cursor-pointer disabled:cursor-not-allowed"
                      onClick={() => handleQty(purchase.quantity + 1)}
                      type="button"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {(purchase.hasVariantSelection || purchase.hasOptionSelection) && (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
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
                          <label className="mb-2 block text-sm font-semibold text-[#1E3A5F]">
                            {displayName}
                            {group.isRequired ? <span className="text-red-500"> *</span> : null}
                          </label>

                          <select
                            className="w-full border border-black/10 bg-[#FBFCFE] px-3 py-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 hover:cursor-pointer"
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
                </div>
              )}

              <div>
                <button
                  disabled={!purchase.canAddToCart || adding}
                  onClick={handleAdd}
                  className={`w-full px-4 py-3 text-sm font-semibold transition ${purchase.canAddToCart && !adding
                    ? "bg-[#1E3A5F] text-white hover:cursor-pointer hover:bg-[#162E4B]"
                    : "cursor-not-allowed bg-gray-300 text-gray-700"
                    }`}
                  type="button"
                >
                  {adding
                    ? "Adding…"
                    : (purchase.hasVariantSelection || purchase.hasOptionSelection) && !purchase.canAddToCart
                      ? "Select Options"
                      : "Add to Cart"}
                </button>

                <button
                  type="button"
                  onClick={openQuoteModal}
                  className="mt-3 inline-flex text-sm font-semibold text-[#1E3A5F] underline underline-offset-4 transition hover:cursor-pointer hover:text-[#162E4B]"
                >
                  Contact us for a personalized quote
                </button>

                <p className="mt-3 text-xs text-gray-500">Taxes & shipping calculated at checkout.</p>
              </div>

              <div className="pt-2">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                    Product Description
                  </h3>
                </div>

                {descriptionSections.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {descriptionSections.map((section, sectionIdx) => {
                      const isOverview = section.heading.toLowerCase() === "overview";
                      const hasSingleItem = section.items.length === 1;

                      return (
                        <div
                          key={`${section.heading}-${sectionIdx}`}
                          className={`py-1 ${isOverview ? "md:col-span-2" : ""}`}
                        >
                          <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                            {section.heading}
                          </h4>

                          {hasSingleItem ? (
                            <p className={`mt-2 whitespace-pre-line leading-relaxed text-gray-700 ${isOverview ? "text-[15px]" : "text-sm"}`}>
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
                  <p className="mt-3 text-sm text-gray-500">Description unavailable.</p>
                )}
              </div>
            </div>
          </div>
        </article>

        <div className="pb-4">
          {/* <BrandAdWireframe
            brandName={product.brand?.name}
            productName={product.name}
          /> */}
        </div>

        {isQuoteModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setIsQuoteModalOpen(false);
              }
            }}
          >
            <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-xl sm:rounded-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-black/5 px-4 py-4 sm:px-6 sm:py-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                    Personalized Quote
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#1E3A5F] sm:text-xl">Request pricing for {product.name}</h2>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-gray-600">
                    Share your details and we’ll email you a tailored quote.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsQuoteModalOpen(false)}
                  className="rounded-full p-2 px-4 text-2xl leading-none text-gray-400 transition hover:cursor-pointer hover:bg-gray-100 hover:text-gray-700"
                  aria-label="Close quote request form"
                >
                  ×
                </button>
              </div>

              <form className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5" onSubmit={handleQuoteSubmit}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-sm text-gray-700">
                    <span className="mb-1 block font-medium">Name</span>
                    <input
                      type="text"
                      required
                      value={quoteForm.name}
                      onChange={(event) => updateQuoteField("name", event.target.value)}
                      className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                    />
                  </label>

                  <label className="block text-sm text-gray-700">
                    <span className="mb-1 block font-medium">Email</span>
                    <input
                      type="email"
                      required
                      value={quoteForm.email}
                      onChange={(event) => updateQuoteField("email", event.target.value)}
                      className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                    />
                  </label>

                  <label className="block text-sm text-gray-700">
                    <span className="mb-1 block font-medium">Company</span>
                    <input
                      type="text"
                      value={quoteForm.company}
                      onChange={(event) => updateQuoteField("company", event.target.value)}
                      className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                    />
                  </label>

                  <label className="block text-sm text-gray-700">
                    <span className="mb-1 block font-medium">Phone</span>
                    <input
                      type="tel"
                      value={quoteForm.phone}
                      onChange={(event) => updateQuoteField("phone", event.target.value)}
                      className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                    />
                  </label>
                </div>

                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block font-medium">Quantity</span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quoteForm.quantity}
                    onChange={(event) => updateQuoteField("quantity", event.target.value)}
                    className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                  />
                </label>

                <div className="border border-[#D9E3F0] bg-gradient-to-r from-[#F7FAFD] to-[#EEF4FA] p-4 text-sm text-gray-600">
                  <div className="mb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                      Quote Summary
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      We’ll use this information to prepare a more accurate quote for your setup.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div><span className="font-semibold text-[#1E3A5F]">Product:</span> {product.name}</div>
                    <div><span className="font-semibold text-[#1E3A5F]">Current price:</span> {displayPrice ?? "Price unavailable"}</div>
                    <div><span className="font-semibold text-[#1E3A5F]">Selected options:</span> {selectedOptionsSummary}</div>
                  </div>
                </div>

                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block font-medium">Message</span>
                  <textarea
                    required
                    rows={5}
                    value={quoteForm.message}
                    onChange={(event) => updateQuoteField("message", event.target.value)}
                    className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                  />
                </label>

                {quoteStatus ? (
                  <p className={`text-sm ${quoteStatus.type === "success" ? "text-emerald-700" : "text-red-600"}`}>
                    {quoteStatus.message}
                  </p>
                ) : null}

                <div className="sticky bottom-0 -mx-4 mt-6 flex flex-col-reverse gap-2 border-t border-black/5 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => setIsQuoteModalOpen(false)}
                    className="px-4 py-3 text-sm font-medium text-gray-600 transition hover:cursor-pointer hover:text-gray-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isQuoteSubmitting}
                    className="bg-[#1E3A5F] px-4 py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-[#162E4B] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isQuoteSubmitting ? "Sending..." : "Send quote request"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] mt-16 w-screen px-4 md:px-8 lg:px-16 xl:px-24 2xl:px-32">
          {filteredRelatedProducts.length > 0 && (
            <section className="mx-auto w-full max-w-[1500px]">
              <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-3xl font-semibold tracking-[-0.02em] text-[#1E3A5F]">Related Products</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-500">
                    Explore products similar to {product.name} that might also fit your needs.
                  </p>
                </div>

                <div className="text-xs font-medium text-gray-400">
                  {Math.min(filteredRelatedProducts.length, 8)} suggestions
                </div>
              </div>

              <div className="grid auto-rows-fr grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4 xl:gap-5">
                {filteredRelatedProducts.slice(0, 8).map((rp) => {
                  const rpImages = getImageUrls(rp);
                  const rpFallbackAlt = rp.defaultImage?.altText ?? rp.name;
                  const relatedCategory = getNonShopAllCategoryNames(rp.categories?.edges as any[] | undefined)[0] ?? "Related product";
                  const relatedBrand = String(rp.brand?.name ?? "").trim() || "Atlantic Compressor";
                  const description = stripHtml(rp.description).trim();
                  const shortDescription = description.length > 120 ? `${description.slice(0, 120)}…` : description;
                  const sale = rp.prices?.salePrice?.value;
                  const base = rp.prices?.price?.value;
                  const value = sale ?? base ?? null;
                  const currencyCode = rp.prices?.salePrice?.currencyCode ?? rp.prices?.price?.currencyCode ?? "USD";
                  const priceText = typeof value === "number"
                    ? new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode }).format(value)
                    : "Price unavailable";

                  return (
                    <Link href={`/products${rp.path}?id=${rp.entityId}`} key={rp.entityId} className="group flex h-full min-h-full flex-col px-0.5 py-1 transition duration-300 hover:-translate-y-1 sm:px-1 sm:py-1.5 md:px-1.5">
                      <div className="px-1 sm:px-2">
                        <div className="relative flex h-[165px] w-full items-center justify-center overflow-hidden sm:h-[190px] xl:h-[175px]">
                          {rpImages[0]?.url ? (
                            <Image
                              fill
                              src={rpImages[0].url}
                              alt={rpImages[0].alt ?? rpFallbackAlt}
                              className="object-contain p-2"
                              sizes="(max-width: 768px) 100vw, 33vw"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                              No image
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-1 flex-col px-1 sm:mt-4 sm:px-2">
                        <div className="space-y-2.5 sm:space-y-3">
                          <div className="flex min-h-[1.1rem] flex-wrap gap-x-2.5 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E] sm:min-h-[1.25rem] sm:gap-x-3 sm:text-[11px]">
                            <span className="truncate">{relatedBrand}</span>
                            <span className="text-[#1E3A5F]/35">•</span>
                            <span className="truncate">{relatedCategory}</span>
                          </div>

                          <div className="space-y-2">
                            <h3 className="line-clamp-2 min-h-[3rem] text-base font-semibold text-[#1E3A5F] sm:min-h-[3.5rem] sm:text-lg md:text-[1.15rem]">
                              {rp.name}
                            </h3>
                            <p className="line-clamp-3 min-h-[3.9rem] text-[13px] leading-5 text-gray-600 sm:min-h-[4.5rem] sm:text-sm sm:leading-6">
                              {shortDescription || "Contact us for more details on this product."}
                            </p>
                            <div className="min-h-[2.2rem] pt-0.5 sm:min-h-[2.5rem] sm:pt-1">
                              <span className="text-xl font-bold tracking-tight text-[#0E2A47] sm:text-2xl md:text-[1.7rem]">
                                Starting at {priceText}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-auto pt-4 sm:pt-5">
                          <span className="inline-flex w-full items-center justify-center bg-[#1E3A5F] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition group-hover:bg-[#162E4B] sm:px-4 sm:py-3 sm:text-sm">
                            View details
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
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
    <div className="flex w-full flex-col gap-3">
      <div
        className="relative aspect-[4/3] w-full overflow-hidden lg:aspect-square max-h-[420px] lg:max-h-[520px]"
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

      <div className="flex h-[36px] items-center justify-center">
        <div className="flex items-center">
          <button
            onClick={prev}
            disabled={total <= 1}
            className={`mx-2 p-2 text-[#1E3A5F] transition ${total > 1 ? "hover:text-[#162E4B] hover:cursor-pointer" : "cursor-not-allowed opacity-50"}`}
            type="button"
            title="Previous image"
          >
            <span className="mx-2 text-lg">‹</span>
          </button>

          <span className="w-[64px] text-center text-xs text-gray-500">
            {Math.min(idx + 1, Math.max(total, 1))}/{Math.max(total, 1)}
          </span>

          <button
            onClick={next}
            disabled={total <= 1}
            className={`mx-2 p-2 text-[#1E3A5F] transition ${total > 1 ? "hover:text-[#162E4B] hover:cursor-pointer" : "cursor-not-allowed opacity-50"}`}
            type="button"
            title="Next image"
          >
            <span className="mx-2 text-lg">›</span>
          </button>
        </div>
      </div>

      <div className="flex h-[52px] items-center justify-center">
        <div className="w-full overflow-x-auto">
          <div className="flex justify-center gap-2 px-1 pb-1">
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                type="button"
                onClick={() => setIdx(i)}
                disabled={total <= 1}
                className={`shrink-0 rounded-md transition ${i === idx ? "opacity-100" : "opacity-65"} ${total > 1 ? "hover:cursor-pointer hover:opacity-100" : "cursor-default"}`}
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

