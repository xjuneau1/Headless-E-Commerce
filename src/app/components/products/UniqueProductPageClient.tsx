"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import Image from "next/image";
import Script from "next/script";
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
type PriceInfo = { value: number; currencyCode?: string | null };
type DescriptionSection = { heading: string; items: string[] };
type QuoteFormState = {
  name: string;
  email: string;
  company: string;
  phone: string;
  quantity: string;
  message: string;
};

type TurnstileRenderOptions = {
  sitekey: string;
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
  theme?: "light" | "dark" | "auto";
};

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
      reset: (widgetId?: string) => void;
    };
  }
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

function getPriceInfo(source: { prices?: Product["prices"] } | null | undefined): PriceInfo | null {
  const value = source?.prices?.salePrice?.value ?? source?.prices?.price?.value ?? null;
  const currencyCode =
    source?.prices?.salePrice?.currencyCode ??
    source?.prices?.price?.currencyCode ??
    null;

  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return { value, currencyCode };
}

function getLowestProductPrice(product: Product): PriceInfo | null {
  const candidates: PriceInfo[] = [];
  const productPrice = getPriceInfo(product);

  if (productPrice) {
    candidates.push(productPrice);
  }

  const variantNodes = Array.isArray(product.variants)
    ? product.variants
    : (product.variants?.edges ?? []).map((edge: any) => edge?.node).filter(Boolean);

  for (const variant of variantNodes) {
    const variantPrice = getPriceInfo(variant);
    if (variantPrice) {
      candidates.push(variantPrice);
    }
  }

  if (candidates.length === 0) return null;

  return candidates.reduce((lowest, current) =>
    current.value < lowest.value ? current : lowest
  );
}

function getProductOptionEdges(product: Product): any[] {
  return ((product as any)?.productOptions?.edges ?? product?.options?.edges ?? []) as any[];
}

function collectOptionNodeValues(node: any): string[] {
  const labels = new Set<string>();
  const directEdges = [
    ...((node?.values?.edges ?? []) as any[]),
    ...((node?.optionValues?.edges ?? []) as any[]),
  ];

  for (const edge of directEdges) {
    const label = String(edge?.node?.label ?? "").trim();
    if (label) labels.add(label);
  }

  return Array.from(labels);
}

function getConfigurationCount(product: Product): number {
  const variantEdges = ((product as any)?.variants?.edges ?? []) as any[];
  const uniqueVariantIds = new Set<number>();

  for (const edge of variantEdges) {
    const id = Number(edge?.node?.entityId);
    if (Number.isFinite(id)) uniqueVariantIds.add(id);
  }

  if (uniqueVariantIds.size > 0) return uniqueVariantIds.size;

  const optionEdges = getProductOptionEdges(product);
  if (optionEdges.length === 0) return 0;

  let combinations = 1;
  let hasValues = false;

  for (const edge of optionEdges) {
    const valueCount = collectOptionNodeValues(edge?.node).length;
    if (valueCount > 0) {
      combinations *= valueCount;
      hasValues = true;
    }
  }

  return hasValues ? combinations : optionEdges.length;
}

function formatConfigurationLabel(count: number): string {
  if (count <= 0) return "";
  return `${count.toLocaleString("en-US")} configuration${count === 1 ? "" : "s"} available`;
}

function formatPriceInfo(price: PriceInfo | null): string {
  if (!price) return "Price unavailable";

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: price.currencyCode ?? "USD",
  }).format(price.value);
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

  const selectedVariantPrice = useMemo<PriceInfo | null>(() => {
    return getPriceInfo(purchase.selectedVariantData);
  }, [purchase.selectedVariantData]);

  const startingPrice = useMemo(() => getLowestProductPrice(product), [product]);

  const shouldShowStartingAt =
    (purchase.hasVariantSelection || purchase.hasOptionSelection) &&
    selectedVariantPrice == null;

  const displayPrice = useMemo(() => {
    const activePrice = selectedVariantPrice ?? startingPrice;
    if (!activePrice) return null;

    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: activePrice.currencyCode ?? "USD",
    }).format(activePrice.value);
  }, [selectedVariantPrice, startingPrice]);

  const priceSummaryText = useMemo(() => {
    if (!displayPrice) return "Price unavailable";
    return shouldShowStartingAt ? `Starting at ${displayPrice}` : displayPrice;
  }, [displayPrice, shouldShowStartingAt]);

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
    setIsQuoteModalVisible(false);
    setShowPaymentInfo(false);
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
  const [isQuoteModalVisible, setIsQuoteModalVisible] = useState(false);
  const [showPaymentInfo, setShowPaymentInfo] = useState(false);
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
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const isTurnstileEnabled = turnstileSiteKey.length > 0;
  const [isTurnstileReady, setIsTurnstileReady] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showPaymentInfo) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowPaymentInfo(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPaymentInfo]);

  useEffect(() => {
    if (!isQuoteModalOpen) {
      setIsQuoteModalVisible(false);
      setTurnstileToken("");
      setTurnstileError(null);
      turnstileWidgetIdRef.current = null;
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setIsQuoteModalVisible(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isQuoteModalOpen]);

  useEffect(() => {
    if (
      !isQuoteModalOpen ||
      !isTurnstileEnabled ||
      !isTurnstileReady ||
      !turnstileContainerRef.current ||
      typeof window === "undefined" ||
      !window.turnstile ||
      turnstileWidgetIdRef.current
    ) {
      return;
    }

    turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
      sitekey: turnstileSiteKey,
      theme: "light",
      callback: (token: string) => {
        setTurnstileToken(token);
        setTurnstileError(null);
      },
      "expired-callback": () => {
        setTurnstileToken("");
        setTurnstileError("Verification expired. Please complete the security check again.");
      },
      "error-callback": () => {
        setTurnstileToken("");
        setTurnstileError("Security verification failed to load. Please refresh and try again.");
      },
    });
  }, [isQuoteModalOpen, isTurnstileEnabled, isTurnstileReady, turnstileSiteKey]);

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
    setTurnstileToken("");
    setTurnstileError(null);
    turnstileWidgetIdRef.current = null;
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

    if (isTurnstileEnabled && !turnstileToken) {
      setTurnstileError("Please complete the security check before sending your request.");
      return;
    }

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
          price: priceSummaryText,
          selectedOptions: selectedOptionsSummary,
          turnstileToken,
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
      {isTurnstileEnabled ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={() => setIsTurnstileReady(true)}
        />
      ) : null}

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

                {descriptionSections.length > 0 ? (
                  <div className="mt-4 max-w-3xl space-y-4 text-sm leading-6 text-gray-600">
                    {descriptionSections.map((section, sectionIdx) => {
                      const isOverview = section.heading.toLowerCase() === "overview";
                      const hasSingleItem = section.items.length === 1;

                      return (
                        <div key={`${section.heading}-${sectionIdx}`} className="space-y-2">
                          {!isOverview ? (
                            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                              {section.heading}
                            </h3>
                          ) : null}

                          {hasSingleItem ? (
                            <p className="whitespace-pre-line text-sm leading-6 text-gray-600">
                              {section.items[0]}
                            </p>
                          ) : section.items.length > 1 ? (
                            <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-gray-600 marker:text-[#1E3A5F]/60">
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
                  <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600">
                    Description unavailable.
                  </p>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    {shouldShowStartingAt && displayPrice ? (
                      <span className="text-sm font-semibold uppercase tracking-[0.08em] text-[#35597E]">
                        Starting at
                      </span>
                    ) : null}
                    <span className="text-3xl font-bold tracking-tight text-[#0E2A47]">
                      {displayPrice ?? "Price unavailable"}
                    </span>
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

              <div className="flex flex-col gap-2" >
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
                <button
                  type="button"
                  onClick={() => setShowPaymentInfo(true)}
                  className="mt-2 inline-flex text-xs font-medium text-[#1E3A5F] underline underline-offset-4 transition hover:cursor-pointer hover:text-[#162E4B]"
                  aria-haspopup="dialog"
                  aria-expanded={showPaymentInfo}
                >
                  How payment processing works
                </button>
                <p className="mt-3 text-xs text-gray-500">Taxes & shipping calculated at checkout.</p>

              </div>

            </div>
          </div>
        </article>

        <div
          className={`fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-[#0E1F33]/60 px-4 pt-24 pb-6 transition-opacity duration-200 sm:px-6 sm:pt-28 ${showPaymentInfo ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowPaymentInfo(false);
            }
          }}
          aria-hidden={!showPaymentInfo}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-processing-modal-title"
            className={`w-full max-w-2xl overflow-hidden border border-black/5 bg-white shadow-2xl transition-all duration-200 ${showPaymentInfo ? "translate-y-0 scale-100" : "translate-y-3 scale-95"}`}
          >
            <div className="bg-gradient-to-r from-[#F7FAFD] via-white to-[#EEF4FA] px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                    Secure Checkout
                  </p>
                  <h2 id="payment-processing-modal-title" className="mt-1 text-xl font-semibold text-[#1E3A5F] sm:text-2xl">
                    How payment processing works
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
                    Orders are completed through our trusted BigCommerce checkout so your payment information stays in a secure, hosted checkout environment.
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                    <span>Powered by</span>
                    <Image
                      src="/images/bigcommerce-ar21.svg"
                      alt="BigCommerce"
                      width={200}
                      height={50}
                      className="h-auto w-[110px] sm:w-[180px]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPaymentInfo(false)}
                  className="p-2 text-xl leading-none text-gray-400 transition hover:cursor-pointer hover:bg-white/80 hover:text-gray-700"
                  aria-label="Close payment information"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex flex-col gap-4">
                <div className="border border-[#D9E3F0] bg-[#FBFCFE] p-4">
                  <h3 className="text-sm font-semibold text-[#1E3A5F]">What happens at checkout</h3>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-gray-600">
                    <li>• You review your cart in this storefront.</li>
                    <li>• You’re redirected to BigCommerce to complete payment.</li>
                    <li>• Shipping, taxes, and final checkout details are handled there securely.</li>
                  </ul>
                </div>

                <div className="border border-[#D9E3F0] bg-[#FBFCFE] p-4">
                  <h3 className="text-sm font-semibold text-[#1E3A5F]">What we do not handle here</h3>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-gray-600">
                    <li>• No card numbers are entered on this site.</li>
                    <li>• We do not store or directly process payment credentials on this site.</li>
                    <li>• Sensitive payment entry happens on BigCommerce’s hosted checkout.</li>
                  </ul>
                </div>
              </div>

              <div className="mt-4 border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-900">
                <span className="font-semibold">Why this helps:</span> it keeps checkout familiar, secure, and separated from the browsing experience on this site.
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowPaymentInfo(false)}
                  className="inline-flex items-center justify-center bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-[#162E4B]"
                >
                  Understood
                </button>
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

        {isQuoteModalOpen && (
          <div
            className={`fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-[#0E1F33]/60 px-4 pt-20 pb-6 transition-opacity duration-200 sm:px-6 sm:pt-24 ${isQuoteModalVisible ? "opacity-100" : "opacity-0"}`}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setIsQuoteModalOpen(false);
              }
            }}
          >
            <div className={`flex h-[calc(100dvh-5rem)] w-full flex-col overflow-hidden border border-black/5 bg-white shadow-2xl transition-all duration-200 sm:h-auto sm:max-h-[90vh] sm:max-w-xl ${isQuoteModalVisible ? "translate-y-0 scale-100" : "translate-y-3 scale-95"}`}>
              <div className="flex items-start justify-between gap-4 border-b border-black/5 bg-gradient-to-r from-[#F7FAFD] via-white to-[#EEF4FA] px-4 py-4 sm:px-6 sm:py-5">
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
                  className="p-2 px-4 text-2xl leading-none text-gray-400 transition hover:cursor-pointer hover:bg-white/80 hover:text-gray-700"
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
                    <div><span className="font-semibold text-[#1E3A5F]">Current price:</span> {priceSummaryText}</div>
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

                {isTurnstileEnabled ? (
                  <div className="space-y-2 border border-[#D9E3F0] bg-[#FBFCFE] p-4">
                    <span className="block text-sm font-medium text-gray-700">Security Check</span>
                    <div
                      ref={turnstileContainerRef}
                      className="min-h-[72px] overflow-hidden border border-black/10 bg-white p-2"
                    />
                    <p className={`text-xs ${turnstileError ? "text-red-600" : "text-gray-500"}`}>
                      {turnstileError ?? "Please complete this verification to help prevent spam and abuse."}
                    </p>
                  </div>
                ) : null}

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
                    disabled={isQuoteSubmitting || (isTurnstileEnabled && !turnstileToken)}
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
                  const relatedHasSelectableOptions = getProductOptionEdges(rp).length > 0;
                  const relatedLowestPrice = getLowestProductPrice(rp);
                  const relatedPriceText = formatPriceInfo(relatedLowestPrice);
                  const relatedConfigurationCount = getConfigurationCount(rp);
                  const relatedShouldShowStartingAt = !!relatedLowestPrice;
                  const relatedConfigurationLabel = relatedConfigurationCount > 0
                    ? formatConfigurationLabel(relatedConfigurationCount)
                    : "";

                  return (
                    <Link
                      href={`/products${rp.path}?id=${rp.entityId}`}
                      key={rp.entityId}
                      className="group flex h-full min-h-full flex-col bg-white px-0.5 py-1.5 transition duration-300 hover:-translate-y-1 hover:bg-[#FBFCFE] hover:shadow-[0_16px_34px_rgba(30,58,95,0.1)] sm:px-1 sm:py-2 md:px-2"
                    >
                      <div className="px-1 sm:px-2">
                        <div className="relative flex h-[190px] w-full items-center justify-center overflow-hidden sm:h-[220px]">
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
                            <div className="min-h-[3.2rem] pt-0.5 sm:min-h-[3.75rem] sm:pt-1">
                              {relatedShouldShowStartingAt ? (
                                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E] sm:text-[11px]">
                                  Starting at
                                </p>
                              ) : null}
                              <span className="text-xl font-bold tracking-tight text-[#0E2A47] sm:text-2xl md:text-[1.7rem]">
                                {relatedPriceText}
                              </span>
                              {relatedConfigurationLabel ? (
                                <p className="mt-1 text-xs text-[#35597E] sm:text-[13px]">
                                  {relatedConfigurationLabel}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="mt-auto pt-4 sm:pt-5">
                          <span className="inline-flex w-full items-center justify-center bg-[#1E3A5F] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition group-hover:bg-[#162E4B] sm:px-4 sm:py-3 sm:text-sm">
                            {relatedHasSelectableOptions ? "Select Options" : "View details"}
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

