"use client";

import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";
import Link from "next/link";
import FilterBar from "./filterbar";
import ProductViewerBanner from "./viewerbanner";
import ProductSearchBar from "./searchbar";
import { useCartContext } from "@/app/lib/cartProvider";
import toProductUrl from "@/app/lib/utils/toProductUrl";
type ProductsProp = StorefrontProduct[] | { data: StorefrontProduct[] };
type SpecColumnDef = {
  key: string;
  label: string;
  aliases: string[];
  priority: number;
};

type SummarySpecColumn =
  | { kind: "option"; key: string; label: string; priority: number }
  | { kind: "preset"; key: string; label: string; def: SpecColumnDef; priority: number };

const SPEC_COLUMN_DEFS: SpecColumnDef[] = [
  { key: "power", label: "Power", aliases: ["power", "horsepower", "hp"], priority: 1 },
  { key: "phase", label: "Phase", aliases: ["phase"], priority: 2 },
  { key: "cfm", label: "CFM", aliases: ["cfm", "air flow", "airflow"], priority: 3 },
  { key: "psi", label: "PSI", aliases: ["psi", "pressure", "working pressure"], priority: 4 },
  { key: "voltage", label: "Voltage", aliases: ["voltage", "volt", "v"], priority: 5 },
  { key: "tank", label: "Tank", aliases: ["tank", "tank size", "receiver"], priority: 6 },
  { key: "drive", label: "Drive", aliases: ["drive", "drive type"], priority: 7 },
  { key: "lubrication", label: "Lubrication", aliases: ["lubrication", "lubricated", "oil"], priority: 8 },
];

const DETAIL_FALLBACK_TEXT = "Inquire for details";
const MAX_OPEN_ACCORDIONS = 3;

function normalizeProducts(input: ProductsProp): StorefrontProduct[] {
  if (Array.isArray(input)) return input;
  if (input && Array.isArray((input as any).data)) return (input as any).data;
  return [];
}

function getImageUrls(p: StorefrontProduct): { url: string; alt?: string }[] {
  const edges = p.images?.edges ?? [];
  const urls = edges
    .map((e) => {
      const n = e?.node;
      const url = n?.url ?? null;
      if (!url) return null;
      return { url, alt: n?.altText ?? undefined };
    })
    .filter(Boolean) as { url: string; alt?: string }[];

  if (urls.length === 0 && p.defaultImage?.url) {
    return [{ url: p.defaultImage.url, alt: p.defaultImage.altText ?? undefined }];
  }
  return urls;
}

function getPriceRange(p: StorefrontProduct): { min: number; max: number } | null {
  const variantValues = ((p as any)?.variants?.edges ?? [])
    .map((e: any) => {
      const node = e?.node;
      return node?.prices?.salePrice?.value ?? node?.prices?.price?.value ?? null;
    })
    .filter((v: any): v is number => typeof v === "number");

  if (variantValues.length > 0) {
    return {
      min: Math.min(...variantValues),
      max: Math.max(...variantValues),
    };
  }

  const base = p?.prices?.salePrice?.value ?? p?.prices?.price?.value ?? null;
  if (typeof base === "number") return { min: base, max: base };

  return null;
}

function formatPriceRange(range: { min: number; max: number } | null): string {
  if (!range) return "Price unavailable";
  if (Math.abs(range.max - range.min) < 0.005) return `$${range.min.toFixed(2)}`;
  return `$${range.min.toFixed(2)} - $${range.max.toFixed(2)}`;
}

function withProductIdQuery(url: string, productId: number): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}id=${encodeURIComponent(String(productId))}`;
}

function getProductSku(p: any): string {
  const directSku = String(p?.sku ?? "").trim();
  if (directSku) return directSku;

  const variantEdges = p?.variants?.edges ?? [];
  for (const edge of variantEdges) {
    const sku = String(edge?.node?.sku ?? "").trim();
    if (sku) return sku;
  }

  return DETAIL_FALLBACK_TEXT;
}

function getPrimaryCategoryName(p: StorefrontProduct): string {
  const edges = p.categories?.edges ?? [];

  const isShopAllCategory = (name: string) => {
    const normalized = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return normalized === "shop all";
  };

  for (const edge of edges) {
    const name = String(edge?.node?.name ?? "").trim();
    if (name && !isShopAllCategory(name)) return name;
  }

  for (const edge of edges) {
    const name = String(edge?.node?.name ?? "").trim();
    if (name) return DETAIL_FALLBACK_TEXT;
  }

  return "Uncategorized";
}

function getBrandName(p: any): string {
  return String(p?.brand?.name ?? "").trim() || DETAIL_FALLBACK_TEXT;
}

function getSpecValue(p: any, labels: string[]): string | null {
  const normalizedLabels = labels.map((label) => label.toLowerCase());

  const optionsEdges = p?.options?.edges ?? p?.productOptions?.edges ?? [];
  for (const edge of optionsEdges) {
    const node = edge?.node;
    const displayName = String(node?.displayName ?? "").toLowerCase();
    const isMatch = normalizedLabels.some((label) => displayName.includes(label));
    if (!isMatch) continue;

    const optionValue =
      node?.values?.edges?.[0]?.node?.label ??
      node?.optionValues?.edges?.[0]?.node?.label ??
      null;

    const text = String(optionValue ?? "").trim();
    if (text) return text;
  }

  const plain = String((p as any)?.plainTextDescription ?? p?.description ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ");

  if (!plain) return null;

  for (const label of normalizedLabels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:${escaped})\\s*[:\\-]\\s*([^|,.;]{2,40})`, "i");
    const match = plain.match(rx);
    if (match?.[1]) {
      const value = match[1].trim();
      if (value) return value;
    }
  }

  return null;
}

function getImportantDetails(p: StorefrontProduct, limit = 3): string[] {
  const plain = String((p as any)?.plainTextDescription ?? p.description ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!plain) return [];

  const chunks = plain
    .split(/[•\n]|\.\s+/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length >= 12)
    .slice(0, limit);

  return chunks;
}

function getSpecValueByDef(p: StorefrontProduct, def: SpecColumnDef): string | null {
  return getSpecValue(p as any, def.aliases);
}

function normalizeLabelKey(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizeOptionValue(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function collectOptionNodeValues(node: any): string[] {
  const values: string[] = [];

  const directEdges = node?.values?.edges ?? node?.optionValues?.edges ?? [];
  for (const valueEdge of directEdges) {
    const label = String(valueEdge?.node?.label ?? "").trim();
    if (label) values.push(label);
  }

  return values;
}

function getOptionValuesForLabelKey(p: StorefrontProduct, key: string): string[] {
  const collected = new Set<string>();

  const optionEdges = ((p as any)?.options?.edges ?? (p as any)?.productOptions?.edges ?? []) as any[];

  for (const edge of optionEdges) {
    const node = edge?.node;
    const displayName = String(node?.displayName ?? "").trim();
    if (!displayName) continue;
    if (normalizeLabelKey(displayName) !== key) continue;

    for (const value of collectOptionNodeValues(node)) {
      collected.add(value);
    }
  }

  const variantEdges = ((p as any)?.variants?.edges ?? []) as any[];
  for (const variantEdge of variantEdges) {
    const variantOptionEdges = (variantEdge?.node?.options?.edges ?? []) as any[];
    for (const optionEdge of variantOptionEdges) {
      const node = optionEdge?.node;
      const displayName = String(node?.displayName ?? "").trim();
      if (!displayName) continue;
      if (normalizeLabelKey(displayName) !== key) continue;

      for (const value of collectOptionNodeValues(node)) {
        collected.add(value);
      }
    }
  }

  return Array.from(collected);
}

function getOptionValueForLabelKey(p: StorefrontProduct, key: string): string | null {
  const values = getOptionValuesForLabelKey(p, key);
  if (values.length === 0) return null;

  if (values.length <= 4) return values.join(", ");
  return `${values.slice(0, 4).join(", ")} +${values.length - 4} more`;
}

function getAvailableOptionColumns(products: StorefrontProduct[]): SummarySpecColumn[] {
  const stats = new Map<string, { label: string; valueHits: number; presenceHits: number }>();

  for (const product of products) {
    const optionEdges = (((product as any)?.options?.edges ?? (product as any)?.productOptions?.edges ?? []) as any[]);

    for (const edge of optionEdges) {
      const node = edge?.node;
      const displayName = String(node?.displayName ?? "").trim();
      if (!displayName) continue;

      const key = normalizeLabelKey(displayName);
      if (!key) continue;

      const values = getOptionValuesForLabelKey(product, key);
      const entry = stats.get(key) ?? { label: displayName, valueHits: 0, presenceHits: 0 };
      entry.presenceHits += 1;
      if (values.length > 0) entry.valueHits += 1;
      if (!stats.has(key)) stats.set(key, entry);
    }
  }

  return Array.from(stats.entries())
    .map(([key, entry]) => ({ key, ...entry }))
    .sort((a, b) => {
      if (b.valueHits !== a.valueHits) return b.valueHits - a.valueHits;
      if (b.presenceHits !== a.presenceHits) return b.presenceHits - a.presenceHits;
      return a.label.localeCompare(b.label);
    })
    .map((entry, index) => ({
      kind: "option" as const,
      key: entry.key,
      label: entry.label,
      priority: index + 1,
    }));
}

function resolvePresetSpecColumns(products: StorefrontProduct[], count = 2): SpecColumnDef[] {
  const scored = SPEC_COLUMN_DEFS.map((def) => {
    let hitCount = 0;
    for (const product of products) {
      const value = getSpecValueByDef(product, def);
      if (value && value !== DETAIL_FALLBACK_TEXT) hitCount += 1;
    }
    return { def, hitCount };
  })
    .filter((row) => row.hitCount > 0)
    .sort((a, b) => {
      if (b.hitCount !== a.hitCount) return b.hitCount - a.hitCount;
      return a.def.priority - b.def.priority;
    })
    .slice(0, count)
    .map((row) => row.def);

  return scored;
}

function resolveOptionSpecColumns(products: StorefrontProduct[], count = 2): SummarySpecColumn[] {
  return getAvailableOptionColumns(products).slice(0, count);
}

function resolveSummarySpecColumns(products: StorefrontProduct[], count = 2): SummarySpecColumn[] {
  return resolveOptionSpecColumns(products, count);
}

function getSummarySpecValue(p: StorefrontProduct, column: SummarySpecColumn | undefined): string {
  if (!column) return DETAIL_FALLBACK_TEXT;

  if (column.kind === "preset") {
    return getSpecValueByDef(p, column.def) ?? DETAIL_FALLBACK_TEXT;
  }

  const optionValue = getOptionValueForLabelKey(p, column.key);
  if (optionValue) return optionValue;

  const textMatch = getSpecValue(p as any, [column.label, column.key]);
  return textMatch ?? DETAIL_FALLBACK_TEXT;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function getRoundedStars(p: any): number {
  const rs = p?.reviewSummary;
  const count = Number(rs?.numberOfReviews ?? 0);
  const sum = Number(rs?.summationOfRatings ?? 0);

  if (!Number.isFinite(count) || count <= 0) return 0;
  if (!Number.isFinite(sum) || sum <= 0) return 0;

  const avg = sum / count;
  if (!Number.isFinite(avg) || avg <= 0) return 0;

  return clamp(Math.round(avg), 1, 5);
}

function isVariantRequiredError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return false;
  if (e.code === "VARIANT_REQUIRED") return true;
  const msg = String(e.message ?? "").toLowerCase();
  return msg.includes("variant id is required") || (msg.includes("has options") && msg.includes("required"));
}

function isVariantPurchasable(variant: any): boolean {
  if (typeof variant?.isPurchasable === "boolean") return variant.isPurchasable;

  if (typeof variant?.inventory?.isInStock === "boolean") {
    return variant.inventory.isInStock;
  }

  const availableToSell = Number(variant?.inventory?.aggregated?.availableToSell);
  if (Number.isFinite(availableToSell)) return availableToSell > 0;

  return true;
}

function getQuickAddVariantId(product: StorefrontProduct): number | undefined {
  const variantEdges = ((product as any)?.variants?.edges ?? []) as any[];
  const variants = variantEdges.map((edge) => edge?.node).filter(Boolean);
  if (variants.length === 0) return undefined;

  const allIds = variants
    .map((variant) => Number(variant?.entityId))
    .filter((id): id is number => Number.isFinite(id));

  const purchasableIds = variants
    .filter((variant) => isVariantPurchasable(variant))
    .map((variant) => Number(variant?.entityId))
    .filter((id): id is number => Number.isFinite(id));

  // Safe auto-select only when there is exactly one viable choice.
  if (purchasableIds.length === 1) return purchasableIds[0];
  if (purchasableIds.length === 0 && allIds.length === 1) return allIds[0];

  return undefined;
}

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/&[^;\s]+;?/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenizeSearchText(input: string): string[] {
  return normalizeSearchText(input).split(/\s+/).filter(Boolean);
}

function getBigrams(input: string): Set<string> {
  if (input.length < 2) return new Set([input]);

  const grams = new Set<string>();
  for (let i = 0; i < input.length - 1; i += 1) {
    grams.add(input.slice(i, i + 2));
  }
  return grams;
}

function diceCoefficient(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const aGrams = getBigrams(a);
  const bGrams = getBigrams(b);

  let overlap = 0;
  for (const gram of aGrams) {
    if (bGrams.has(gram)) overlap += 1;
  }

  return (2 * overlap) / (aGrams.size + bGrams.size);
}

function subsequenceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;

  const shorter = a.length <= b.length ? a : b;
  const longer = a.length > b.length ? a : b;

  let matched = 0;
  let cursor = 0;

  for (let i = 0; i < longer.length && cursor < shorter.length; i += 1) {
    if (longer[i] === shorter[cursor]) {
      matched += 1;
      cursor += 1;
    }
  }

  return matched / shorter.length;
}

function tokenSimilarity(queryToken: string, targetToken: string): number {
  if (!queryToken || !targetToken) return 0;
  if (queryToken === targetToken) return 1;

  if (targetToken.startsWith(queryToken)) {
    return Math.max(0.88, queryToken.length / targetToken.length);
  }

  if (queryToken.startsWith(targetToken)) {
    return Math.max(0.7, targetToken.length / queryToken.length);
  }

  if (targetToken.includes(queryToken) || queryToken.includes(targetToken)) {
    const ratio = Math.min(queryToken.length, targetToken.length) / Math.max(queryToken.length, targetToken.length);
    return Math.max(0.6, ratio * 0.8);
  }

  const dice = diceCoefficient(queryToken, targetToken);
  const subseq = subsequenceSimilarity(queryToken, targetToken);
  return Math.max(dice * 0.9, subseq * 0.78);
}

function getProductOptionSearchText(product: StorefrontProduct): string {
  const tokens = new Set<string>();

  const addToken = (value: unknown) => {
    const text = String(value ?? "").trim();
    if (text) tokens.add(text);
  };

  const optionEdges = (((product as any)?.options?.edges ?? (product as any)?.productOptions?.edges ?? []) as any[]);
  for (const edge of optionEdges) {
    const node = edge?.node;
    addToken(node?.displayName);

    const valueEdges = (node?.values?.edges ?? node?.optionValues?.edges ?? []) as any[];
    for (const valueEdge of valueEdges) {
      addToken(valueEdge?.node?.label);
    }
  }

  const variantEdges = (((product as any)?.variants?.edges ?? []) as any[]);
  for (const variantEdge of variantEdges) {
    const variant = variantEdge?.node;
    addToken(variant?.sku);

    const variantOptionEdges = (variant?.options?.edges ?? []) as any[];
    for (const optionEdge of variantOptionEdges) {
      const node = optionEdge?.node;
      addToken(node?.displayName);

      const valueEdges = (node?.values?.edges ?? node?.optionValues?.edges ?? []) as any[];
      for (const valueEdge of valueEdges) {
        addToken(valueEdge?.node?.label);
      }
    }
  }

  return Array.from(tokens).join(" ");
}

function scoreProductRelevance(product: StorefrontProduct, queryTokens: string[], normalizedQuery: string): number {
  const name = normalizeSearchText(product.name ?? "");
  const brand = normalizeSearchText((product as any)?.brand?.name ?? "");
  const description = normalizeSearchText(product.description ?? "");
  const categories = normalizeSearchText(
    ((product.categories?.edges ?? [])
      .map((e) => String(e?.node?.name ?? "").trim())
      .filter(Boolean)
      .join(" "))
  );
  const optionsText = normalizeSearchText(getProductOptionSearchText(product));

  const fullText = [name, brand, description, categories, optionsText].filter(Boolean).join(" ");
  if (!fullText) return 0;

  const nameTokens = tokenizeSearchText(name);
  const textTokens = tokenizeSearchText(fullText);

  if (textTokens.length === 0 || queryTokens.length === 0) return 0;

  const tokenScores = queryTokens.map((queryToken) => {
    let best = 0;
    for (const candidate of textTokens) {
      const score = tokenSimilarity(queryToken, candidate);
      if (score > best) best = score;
      if (best >= 0.999) break;
    }
    return best;
  });

  const strongMatches = tokenScores.filter((score) => score >= 0.45).length;
  if (strongMatches === 0) return 0;

  const avgTokenScore = tokenScores.reduce((sum, score) => sum + score, 0) / tokenScores.length;

  let score = avgTokenScore * 80 + (strongMatches / queryTokens.length) * 20;

  if (name.includes(normalizedQuery)) score += 25;
  else if (fullText.includes(normalizedQuery)) score += 15;

  const startsWithBoost = queryTokens.reduce((sum, queryToken) => {
    const hasPrefix = nameTokens.some((token) => token.startsWith(queryToken));
    return sum + (hasPrefix ? 3 : 0);
  }, 0);

  score += Math.min(startsWithBoost, 12);

  return score;
}

function buildProductSearchCorpus(product: StorefrontProduct): { fullText: string; tokens: string[] } {
  const name = normalizeSearchText(product.name ?? "");
  const brand = normalizeSearchText((product as any)?.brand?.name ?? "");
  const description = normalizeSearchText(product.description ?? "");
  const categories = normalizeSearchText(
    ((product.categories?.edges ?? [])
      .map((e) => String(e?.node?.name ?? "").trim())
      .filter(Boolean)
      .join(" "))
  );
  const optionsText = normalizeSearchText(getProductOptionSearchText(product));

  const fullText = [name, brand, description, categories, optionsText].filter(Boolean).join(" ");
  return { fullText, tokens: tokenizeSearchText(fullText) };
}

type ButtonMode = "default" | "select" | "loading";
type ShowModalOpts = { startOnSuccess?: boolean; focusOptionsOnOpen?: boolean };
type SortOption =
  | "relevance"
  | "price-asc"
  | "price-desc"
  | "name-asc"
  | "brand-asc"
  | "category-asc";

export default function ProductViewer({
  products,
  categories,
  searchQuery,
  onSearchQueryChange,
  handleShowModal,
}: {
  products: ProductsProp;
  categories: CategoryNode[];
  searchQuery?: string;
  onSearchQueryChange?: (nextValue: string) => void;
  featuredIds?: number[];
  handleShowModal: (
    show: boolean,
    id: number,
    opts?: ShowModalOpts,
    seedProduct?: StorefrontProduct
  ) => void;
}) {
  const { setDropdownOpen, fetchCart } = useCartContext();
  const productsArray = useMemo(() => normalizeProducts(products), [products]);
  
  const [activeCategoryIds, setActiveCategoryIds] = useState<number[]>([]);
  const [brandFilter, setBrandFilter] = useState<string[]>([]);
  const [categoryOptionFilters, setCategoryOptionFilters] = useState<Record<string, string[]>>({});
  const [sortBy, setSortBy] = useState<SortOption>("relevance");
  const [priceFilter, setPriceFilter] = useState<{ min: number | null; max: number | null }>({
    min: null,
    max: null,
  });
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);

  
  const LIMIT = 12; 
  const [remoteProducts, setRemoteProducts] = useState<StorefrontProduct[]>(productsArray);
  const [remotePageInfo, setRemotePageInfo] = useState<{ hasNextPage: boolean; endCursor: string | null } | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteLoadingMore, setRemoteLoadingMore] = useState(false);
  const [filterSourceProducts, setFilterSourceProducts] = useState<StorefrontProduct[]>(productsArray);
  const [expandedProductIds, setExpandedProductIds] = useState<number[]>([]);

  
  const [currentIndices, setCurrentIndices] = useState<Record<number, number>>({});
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [isTabletFilterOpen, setIsTabletFilterOpen] = useState(false);
  const [isMobileSearchSticky, setIsMobileSearchSticky] = useState(false);
  const mobileSearchWrapperRef = useRef<HTMLDivElement>(null);

  
  const touchStartX = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEndCard = (e: React.TouchEvent, productId: number, totalImages: number) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const threshold = 40; 
    if (deltaX > threshold) {
      prevImage(productId, totalImages);
    } else if (deltaX < -threshold) {
      nextImage(productId, totalImages);
    }
    
    e.stopPropagation();
  };

  
  const [adding, setAdding] = useState<Record<number, boolean>>({});
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [quickAddMsg, setQuickAddMsg] = useState<Record<number, string>>({});
  const [quickAddMode, setQuickAddMode] = useState<Record<number, ButtonMode>>({});
  const timersRef = useRef<Record<number, { clear?: number; open?: number }>>({});

  const clearTimersFor = (productId: number) => {
    const t = timersRef.current[productId];
    if (t?.clear) window.clearTimeout(t.clear);
    if (t?.open) window.clearTimeout(t.open);
    delete timersRef.current[productId];
  };

  const clearQuickUiFor = (productId: number) => {
    clearTimersFor(productId);

    setQuickAddMsg((prev) => {
      if (!prev[productId]) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });

    setQuickAddMode((prev) => {
      if (!prev[productId]) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  const setSelectOptionsUiFor = (productId: number) => {
    clearTimersFor(productId);

    setQuickAddMsg((prev) => ({ ...prev, [productId]: "Make a Selection" }));
    setQuickAddMode((prev) => ({ ...prev, [productId]: "select" }));

    const open = window.setTimeout(() => {
      setQuickAddMode((prev) => ({ ...prev, [productId]: "loading" }));
      handleShowModal(true, productId, { focusOptionsOnOpen: true });
    }, 1500);

    const clear = window.setTimeout(() => {
      clearQuickUiFor(productId);
    }, 3500);

    timersRef.current[productId] = { open, clear };
  };

  
  useEffect(() => {
    setRemoteProducts(productsArray);
  }, [productsArray]);

  useEffect(() => {
    let cancelled = false;

    const fetchAllFilterProducts = async () => {
      try {
        const all: StorefrontProduct[] = [];
        const seen = new Set<number>();
        let after: string | null = null;

        // Use a conservative page size that the API reliably accepts.
        for (let page = 0; page < 60; page += 1) {
          const sp = new URLSearchParams();
          sp.set("limit", "50");
          if (after) sp.set("after", after);

          const res = await fetch(`/api/products?${sp.toString()}`, { cache: "no-store" });
          if (!res.ok) {
            console.error("Filter-source fetch page failed:", res.status, res.statusText);
            break;
          }

          const data = await res.json();
          const pageProducts = (data?.products ?? []) as StorefrontProduct[];

          for (const p of pageProducts) {
            if (!seen.has(p.entityId)) {
              seen.add(p.entityId);
              all.push(p);
            }
          }

          const nextInfo = data?.pageInfo ?? null;
          if (!nextInfo?.hasNextPage || !nextInfo?.endCursor) break;
          after = String(nextInfo.endCursor);
        }

        if (!cancelled) {
          if (all.length > 0) {
            const merged = new Map<number, StorefrontProduct>();
            for (const p of productsArray) merged.set(p.entityId, p);
            for (const p of all) merged.set(p.entityId, p);
            setFilterSourceProducts(Array.from(merged.values()));
          } else {
            setFilterSourceProducts(productsArray);
          }
        }
      } catch (err) {
        console.error("Failed to fetch complete filter source products:", err);
      }
    };

    setFilterSourceProducts(productsArray);
    fetchAllFilterProducts();

    return () => {
      cancelled = true;
    };
  }, [productsArray]);

  useEffect(() => {
    const updateStickyState = () => {
      if (window.innerWidth >= 768) {
        setIsMobileSearchSticky(false);
        return;
      }

      const wrapper = mobileSearchWrapperRef.current;
      if (!wrapper) return;

      const computedTop = Number.parseFloat(window.getComputedStyle(wrapper).top || "0");
      const stickyTopPx = Number.isFinite(computedTop) ? computedTop : 0;
      setIsMobileSearchSticky(wrapper.getBoundingClientRect().top <= stickyTopPx + 1);
    };

    updateStickyState();
    window.addEventListener("scroll", updateStickyState, { passive: true });
    window.addEventListener("resize", updateStickyState);

    return () => {
      window.removeEventListener("scroll", updateStickyState);
      window.removeEventListener("resize", updateStickyState);
    };
  }, []);

  useEffect(() => {
    const closeTabletFiltersWhenDesktopOrMobile = () => {
      const width = window.innerWidth;
      if (width <= 768 || width > 1200) {
        setIsTabletFilterOpen(false);
      }
    };

    closeTabletFiltersWhenDesktopOrMobile();
    window.addEventListener("resize", closeTabletFiltersWhenDesktopOrMobile);

    return () => {
      window.removeEventListener("resize", closeTabletFiltersWhenDesktopOrMobile);
    };
  }, []);

  const buildBaseParams = () => {
    const sp = new URLSearchParams();
    sp.set("limit", String(LIMIT));

    // Category is filtered client-side. Avoid sending category to the API,
    // since some storefront configs reject this filter and return 500s.
    if (priceFilter.min != null) sp.set("min_price", String(priceFilter.min));
    if (priceFilter.max != null) sp.set("max_price", String(priceFilter.max));

    return sp;
  };
  
  const fetchFirstPageRemote = useCallback(async () => {
    setRemoteLoading(true);
    try {
      const sp = buildBaseParams();
      const res = await fetch(`/api/products?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        console.error("Failed to fetch products:", res.status, res.statusText);
        return;
      }
      const data = await res.json();

      setRemoteProducts((data.products ?? []) as StorefrontProduct[]);
      setRemotePageInfo(data.pageInfo ?? null);
    } finally {
      setRemoteLoading(false);
    }
  }, [activeCategoryIds, priceFilter.min, priceFilter.max]);

  const fetchNextPageRemote = useCallback(async () => {
    if (!remotePageInfo?.hasNextPage || !remotePageInfo?.endCursor) return;

    setRemoteLoadingMore(true);
    try {
      const sp = buildBaseParams();
      sp.set("after", remotePageInfo.endCursor);

      const res = await fetch(`/api/products?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        console.error("Failed to fetch next page:", res.status, res.statusText);
        return;
      }
      const data = await res.json();

      const nextProducts = (data.products ?? []) as StorefrontProduct[];
      const nextInfo = data.pageInfo ?? null;

      
      setRemoteProducts((prev) => {
        const seen = new Set(prev.map((p) => p.entityId));
        const merged = [...prev];
        for (const p of nextProducts) if (!seen.has(p.entityId)) merged.push(p);
        return merged;
      });

      setRemotePageInfo(nextInfo);
    } finally {
      setRemoteLoadingMore(false);
    }
  }, [priceFilter.min, priceFilter.max, remotePageInfo]);

  
  useEffect(() => {
    fetchFirstPageRemote();
    
  }, [activeCategoryIds, priceFilter.min, priceFilter.max]);

  const normalizedSearchQuery = normalizeSearchText(searchQuery ?? "");
  const hasCategoryOptionFilters = Object.values(categoryOptionFilters).some((values) => values.length > 0);
  const useFullFilterSource =
    activeCategoryIds.length > 0 ||
    brandFilter.length > 0 ||
    hasCategoryOptionFilters ||
    ratingFilter != null ||
    normalizedSearchQuery.length > 0;

  
  const filteredProducts = useMemo(() => {
    let list = useFullFilterSource && filterSourceProducts.length > 0
      ? filterSourceProducts
      : remoteProducts;

    if (activeCategoryIds.length > 0) {
      list = list.filter((p) => {
        const edges = p.categories?.edges ?? [];
        return edges.some((e) => {
          const id = e?.node?.entityId;
          return typeof id === "number" && activeCategoryIds.includes(id);
        });
      });
    }

    const optionEntries = Object.entries(categoryOptionFilters).filter(([, values]) => values.length > 0);
    if (optionEntries.length > 0) {
      list = list.filter((p) => {
        return optionEntries.every(([optionKey, selectedValues]) => {
          const availableValues = new Set(
            getOptionValuesForLabelKey(p, optionKey)
              .map((value) => normalizeOptionValue(value))
              .filter(Boolean)
          );

          return selectedValues.some((selected) => {
            const normalized = normalizeOptionValue(selected);
            return normalized && availableValues.has(normalized);
          });
        });
      });
    }

    if (brandFilter.length > 0) {
      list = list.filter((p: any) => {
        const b = p?.brand?.name ?? null;
        return b && brandFilter.includes(b);
      });
    }

    if (priceFilter.min != null || priceFilter.max != null) {
      list = list.filter((p) => {
        const range = getPriceRange(p);
        if (!range) return false;

        
        if (priceFilter.min != null && range.max < priceFilter.min) return false;
        if (priceFilter.max != null && range.min > priceFilter.max) return false;
        return true;
      });
    }

    if (ratingFilter != null) {
      let threshold = ratingFilter;
      let attempt = list.filter((p: any) => getRoundedStars(p) >= threshold);

      while (threshold > 1 && attempt.length === 0) {
        threshold -= 1;
        attempt = list.filter((p: any) => getRoundedStars(p) >= threshold);
      }

      list = attempt;
    }

    const normalizedQuery = normalizedSearchQuery;
    if (normalizedQuery.length > 0) {
      const queryTokens = tokenizeSearchText(normalizedQuery);

      list = list
        .map((product) => ({
          product,
          score: scoreProductRelevance(product, queryTokens, normalizedQuery),
          containsAllTokens: (() => {
            const corpus = buildProductSearchCorpus(product);
            if (!corpus.fullText) return false;

            if (corpus.fullText.includes(normalizedQuery)) return true;

            return queryTokens.every((queryToken) =>
              corpus.tokens.some((candidate) =>
                candidate.includes(queryToken) || tokenSimilarity(queryToken, candidate) >= 0.7
              )
            );
          })(),
        }))
        .filter((entry) => entry.containsAllTokens || entry.score >= 32)
        .sort((a, b) => {
          if (a.containsAllTokens !== b.containsAllTokens) {
            return a.containsAllTokens ? -1 : 1;
          }
          if (b.score !== a.score) return b.score - a.score;
          return a.product.name.localeCompare(b.product.name);
        })
        .map((entry) => entry.product);
    }

    return list;
  }, [
    remoteProducts,
    filterSourceProducts,
    useFullFilterSource,
    activeCategoryIds,
    brandFilter,
    categoryOptionFilters,
    priceFilter,
    ratingFilter,
    normalizedSearchQuery,
  ]);

  
  const STEP = 12; 
  const [visibleCount, setVisibleCount] = useState(STEP);

  
  useEffect(() => {
    setVisibleCount(STEP);
  }, [activeCategoryIds, brandFilter, categoryOptionFilters, priceFilter, ratingFilter, searchQuery]);

  
  useEffect(() => {
    setCurrentIndices({});
    setQuantities({});
    setQuickAddMsg({});
    setQuickAddMode({});
    setExpandedProductIds([]);
    timersRef.current = {};
  }, [remoteProducts]);

  useEffect(() => {
    const allowed = new Set(filteredProducts.map((p) => p.entityId));
    setExpandedProductIds((prev) => prev.filter((id) => allowed.has(id)).slice(-MAX_OPEN_ACCORDIONS));
  }, [filteredProducts]);

  const sortedProducts = useMemo(() => {
    const sorted = [...filteredProducts];

    const compareText = (a: string, b: string) =>
      a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

    const getMinPriceValue = (p: StorefrontProduct): number => {
      const range = getPriceRange(p);
      return range?.min ?? Number.POSITIVE_INFINITY;
    };

    if (sortBy !== "relevance") {
      sorted.sort((a, b) => {
        switch (sortBy) {
          case "price-asc":
            return getMinPriceValue(a) - getMinPriceValue(b);
          case "price-desc":
            return getMinPriceValue(b) - getMinPriceValue(a);
          case "name-asc":
            return compareText(a.name ?? "", b.name ?? "");
          case "brand-asc":
            return compareText(getBrandName(a as any), getBrandName(b as any));
          case "category-asc":
            return compareText(getPrimaryCategoryName(a), getPrimaryCategoryName(b));
          default:
            return 0;
        }
      });
    }

    return sorted;
  }, [filteredProducts, sortBy]);

  const visibleProducts = useMemo(
    () => sortedProducts.slice(0, visibleCount),
    [sortedProducts, visibleCount]
  );

  const summarySpecColumns = useMemo(
    () => resolveSummarySpecColumns(filteredProducts, 2),
    [filteredProducts]
  );

  const desktopSummaryGridTemplate = useMemo(() => {
    if (summarySpecColumns.length >= 2) {
      return "minmax(0,1.6fr) minmax(0,1.1fr) minmax(0,1fr) minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)";
    }
    if (summarySpecColumns.length === 1) {
      return "minmax(0,1.7fr) minmax(0,1.1fr) minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr)";
    }
    return "minmax(0,1.9fr) minmax(0,1.1fr) minmax(0,1fr) minmax(0,1.6fr) minmax(0,1fr)";
  }, [summarySpecColumns]);

  const handleLoadMore = async () => {
    
    if (visibleCount < sortedProducts.length) {
      setVisibleCount((c) => Math.min(c + STEP, sortedProducts.length));
      return;
    }

    
    if (!useFullFilterSource && remotePageInfo?.hasNextPage && !remoteLoadingMore) {
      await fetchNextPageRemote();
      
      setVisibleCount((c) => c + STEP);
    }
  };

  const nextImage = (productId: number, totalImages: number) => {
    setCurrentIndices((prev) => {
      const current = prev[productId] || 0;
      const next = (current + 1) % totalImages;
      return { ...prev, [productId]: next };
    });
  };

  const prevImage = (productId: number, totalImages: number) => {
    setCurrentIndices((prev) => {
      const current = prev[productId] || 0;
      const next = (current - 1 + totalImages) % totalImages;
      return { ...prev, [productId]: next };
    });
  };

  const showByCategory = (categoryEntityIds: number[]) => {
    setActiveCategoryIds(Array.isArray(categoryEntityIds) ? categoryEntityIds : []);
  };

  const toggleExpandedProduct = (productId: number) => {
    setExpandedProductIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }

      const next = [...prev, productId];
      if (next.length > MAX_OPEN_ACCORDIONS) {
        return next.slice(next.length - MAX_OPEN_ACCORDIONS);
      }
      return next;
    });
  };

  const categoryNameById = useMemo(() => {
    const map = new Map<number, string>();

    const visit = (nodes: CategoryNode[]) => {
      for (const node of nodes) {
        if (typeof node?.entityId === "number") {
          map.set(node.entityId, String(node.name ?? "").trim() || "Products");
        }
        if (Array.isArray(node?.children) && node.children.length > 0) {
          visit(node.children);
        }
      }
    };

    visit(categories ?? []);
    return map;
  }, [categories]);

  const activeCategoryLabel = useMemo(() => {
    if (activeCategoryIds.length === 0) return "Products";

    const labels = activeCategoryIds
      .map((id) => categoryNameById.get(id))
      .filter((name): name is string => typeof name === "string" && name.trim().length > 0);

    if (labels.length === 0) return "Products";
    if (labels.length <= 2) return labels.join(" + ");
    return `${labels.slice(0, 2).join(" + ")} +${labels.length - 2}`;
  }, [activeCategoryIds, categoryNameById]);

  const handleQuickAdd = async (e: React.MouseEvent, p: StorefrontProduct, quantity = 1) => {
    e.stopPropagation();
    const productId = p.entityId;
    const safeQty = Math.max(1, Math.min(99, Math.floor(quantity || 1)));
    const quickAddVariantId = getQuickAddVariantId(p);

    const mode = quickAddMode[productId];
    if (mode === "select" || mode === "loading") {
      clearQuickUiFor(productId);
      handleShowModal(true, productId, { focusOptionsOnOpen: true });
      return;
    }

    try {
      setAdding((prev) => ({ ...prev, [productId]: true }));
      await addToCart({
        productId,
        quantity: safeQty,
        ...(Number.isFinite(quickAddVariantId) ? { variantId: quickAddVariantId } : {}),
      });
      fetchCart(); 
      setDropdownOpen(true); 
    } catch (err: any) {
      if (isVariantRequiredError(err)) {
        setSelectOptionsUiFor(productId);
        return;
      }

      console.error("Quick add failed:", err);

      clearTimersFor(productId);
      setQuickAddMsg((prev) => ({ ...prev, [productId]: "Try Again" }));
      setQuickAddMode((prev) => ({ ...prev, [productId]: "default" }));
      timersRef.current[productId] = {
        clear: window.setTimeout(() => clearQuickUiFor(productId), 2000),
      };
    } finally {
      setAdding((prev) => ({ ...prev, [productId]: false }));
    }
  };

  const getButtonClasses = (productId: number) => {
    const mode = quickAddMode[productId] ?? "default";
    const isBusy = !!adding[productId] || mode === "loading";

    if (mode === "select") {
      return `
        px-4 py-2 rounded-md
        bg-slate-500 hover:bg-slate-600 text-white
        shadow-sm hover:shadow-md transition
        hover:scale-[1.03]
      `;
    }

    if (mode === "loading") {
      return `
        px-4 py-2 rounded-md
        bg-slate-500 text-white
        shadow-sm transition
        opacity-95
        cursor-wait
      `;
    }

    return `
      px-4 py-2 rounded-md
      border border-[#1E3A5F] bg-[#1E3A5F] hover:bg-[#162E4B] text-white
      shadow-sm hover:shadow-md transition hover:scale-[1.03]
      disabled:opacity-60 hover:cursor-pointer
      ${isBusy ? "cursor-wait" : ""}
    `;
  };

  const getButtonLabel = (productId: number) => {
    const override = quickAddMsg[productId];
    if (typeof override === "string" && override.trim().length > 0) return override.trim();
    return adding[productId] ? "Adding…" : "Add to Cart";
  };

  const getProminentButtonClasses = (productId: number) => {
    const mode = quickAddMode[productId] ?? "default";
    const isBusy = !!adding[productId] || mode === "loading";

    if (mode === "select") {
      return `
        rounded-lg px-6 py-3 text-sm font-semibold
        bg-slate-500 text-white
        shadow-md transition hover:bg-slate-600 hover:shadow-lg
      `;
    }

    if (mode === "loading") {
      return `
        rounded-lg px-6 py-3 text-sm font-semibold
        bg-slate-500 text-white
        shadow-md opacity-95 cursor-wait transition
      `;
    }

    return `
      rounded-lg px-6 py-3 text-sm font-semibold
      border border-[#1E3A5F] bg-[#1E3A5F] text-white
      shadow-md transition hover:bg-[#162E4B] hover:shadow-lg
      disabled:opacity-60 hover:cursor-pointer
      ${isBusy ? "cursor-wait" : ""}
    `;
  };

  const canLoadMore =
    sortedProducts.length > 0 &&
    (visibleCount < sortedProducts.length || (!useFullFilterSource && !!remotePageInfo?.hasNextPage));

  const sortLabel = useMemo(() => {
    switch (sortBy) {
      case "price-asc":
        return "Price: Low to High";
      case "price-desc":
        return "Price: High to Low";
      case "name-asc":
        return "Name";
      case "brand-asc":
        return "Brand";
      case "category-asc":
        return "Category";
      default:
        return "Sort by";
    }
  }, [sortBy]);

  return (
    <div className="flex flex-col w-full h-full items-center">
      <ProductViewerBanner />

      <div
        id="product-search-top"
        className="sticky top-28 z-40 hidden w-full bg-white/95 md:block relative"
      >
        <ProductSearchBar
          inputId="product-search-desktop"
          value={searchQuery ?? ""}
          onChange={(next) => {
            if (onSearchQueryChange) onSearchQueryChange(next);
          }}
        />
        <button
          type="button"
          onClick={() => setIsTabletFilterOpen((prev) => !prev)}
          className="flex w-full justify-center border-t border-[#1E3A5F]/20 bg-white/95 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F7FA] min-[1201px]:hidden"
          aria-expanded={isTabletFilterOpen}
          aria-label="Toggle filters"
        >
          {isTabletFilterOpen ? "Hide Filters" : "Filters"}
        </button>
        <div className="border-b border-[#1E3A5F]/10" />
        <div id="tablet-filter-dropdown-anchor" className="absolute top-full left-0 w-full z-50" />
      </div>

      <div
        ref={mobileSearchWrapperRef}
        id="product-search-top-mobile"
        className="sticky top-[calc(env(safe-area-inset-top)+9.5rem)] z-40 w-full border-b border-[#1E3A5F]/10 bg-white/95 md:hidden"
      >
        <div className="relative z-10">
          <ProductSearchBar
            inputId="product-search-mobile"
            value={searchQuery ?? ""}
            onChange={(next) => {
              if (onSearchQueryChange) onSearchQueryChange(next);
            }}
          />
        </div>

        <div
          className={`relative z-[1] -mt-px pb-0 transition-all duration-200 ease-out ${
            !isMobileFilterOpen && isMobileSearchSticky
              ? "translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-2 opacity-0"
          }`}
          aria-hidden={isMobileFilterOpen || !isMobileSearchSticky}
        >
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className="flex w-full justify-center border-t border-[#1E3A5F]/20 bg-white/95 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F7FA]"
            aria-label="Open filters"
          >
            Filters
          </button>
        </div>
      </div>

      <div className="flex flex-col w-full h-full md:flex-row mx-4 mb-4 rounded-2xl border border-[#1E3A5F]/12 bg-gradient-to-br from-[#F7FAFC] via-white to-[#EFF4F9] shadow-lg overflow-visible">
        <FilterBar
          categories={categories}
          products={filterSourceProducts}
          showByCategory={showByCategory}
          onChangeBrands={setBrandFilter}
          onChangeCategoryOptionValues={setCategoryOptionFilters}
          onChangePrice={setPriceFilter}
          onChangeRating={setRatingFilter}
          mobileOpen={isMobileFilterOpen}
          tabletOpen={isTabletFilterOpen}
          onCloseMobile={() => setIsMobileFilterOpen(false)}
          onCloseTablet={() => setIsTabletFilterOpen(false)}
        />

        <div className="flex flex-col justify-start w-full gap-5 bg-white/75 p-4 md:gap-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E3A5F]/10 bg-[#F4F8FC] px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1E3A5F]">
                {activeCategoryLabel}
              </h2>
              <span className="h-1 w-1 rounded-full bg-[#1E3A5F]/35" aria-hidden="true" />
              <p className="truncate text-xs text-[#35597E]">
                {sortedProducts.length === 0
                  ? "Showing 0 of 0"
                  : `Showing 1-${Math.min(visibleCount, sortedProducts.length)} of ${sortedProducts.length}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="product-sort" className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#35597E]">
                Sort
              </label>
              <select
                id="product-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-md border border-[#1E3A5F]/20 bg-white px-2 py-1 text-xs text-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                aria-label="Sort products"
                title={`Sorting by ${sortLabel}`}
              >
                <option value="relevance">Sort by</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name</option>
                <option value="brand-asc">Brand</option>
                <option value="category-asc">Category</option>
              </select>

            </div>
          </div>

          <div className="rounded-xl border border-[#1E3A5F]/15 bg-[#F9FBFD] overflow-hidden">
            <div
              className="hidden lg:grid gap-3 border-b border-[#1E3A5F]/10 bg-[#EEF3F8] px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]"
              style={{ gridTemplateColumns: desktopSummaryGridTemplate }}
            >
              <span>Name</span>
              <span>Brand</span>
              <span>SKU</span>
              <span>Category</span>
              {summarySpecColumns.map((col) => (
                <span key={col.key}>{col.label}</span>
              ))}
              <span className="text-right">Price</span>
            </div>

            <div className="scroll-mt-24 space-y-2 bg-[#F4F8FC] p-2 md:space-y-3 md:p-3">
            {sortedProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center w-full p-6 col-span-full">
                <h2 className="text-lg h-64 font-semibold">No Products Found</h2>
              </div>
            ) : (
              visibleProducts.map((p, idx) => {
                const productId = p.entityId;
                const isExpanded = expandedProductIds.includes(productId);
                const isStriped = idx % 2 === 1;

                const rawDesc = (p.description ?? "").replace(/<[^>]*>/g, "");
                const description = rawDesc.length > 110 ? rawDesc.slice(0, 110) + "…" : rawDesc;
                const sku = getProductSku(p as any);
                const brand = getBrandName(p as any);
                const category = getPrimaryCategoryName(p);
                const specEntries = summarySpecColumns.map((col) => ({
                  key: col.key,
                  label: col.label,
                  value: getSummarySpecValue(p, col),
                }));
                const importantDetails = getImportantDetails(p, 3);

                const images = getImageUrls(p);
                const totalImages = images.length;
                const currentIndex = Math.min(
                  currentIndices[productId] || 0,
                  Math.max(totalImages - 1, 0)
                );
                const currentImg = images[currentIndex] ?? null;
                const summaryThumbUrl = p.defaultImage?.url ?? null;
                const summaryThumbAlt = p.defaultImage?.altText ?? p.name;

                const priceRange = getPriceRange(p);

                return (
                  <div
                    key={productId}
                    className={`w-full overflow-hidden rounded-xl border shadow-sm transition hover:shadow-md ${
                      isStriped
                        ? "border-[#1E3A5F]/18 bg-[#FAFCFF]"
                        : "border-[#1E3A5F]/14 bg-white"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        clearQuickUiFor(productId);
                        toggleExpandedProduct(productId);
                      }}
                      className="w-full px-3 py-3 text-left transition hover:cursor-pointer hover:bg-[#EEF4FB] md:px-4 md:py-6"
                      aria-expanded={isExpanded}
                    >
                      <div
                        className="hidden lg:grid gap-3 items-center text-sm"
                        style={{ gridTemplateColumns: desktopSummaryGridTemplate }}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {summaryThumbUrl ? (
                            <Image
                              src={summaryThumbUrl}
                              alt={summaryThumbAlt}
                              width={36}
                              height={36}
                              className="h-[36px] w-[36px] shrink-0 rounded-sm bg-white object-contain p-0.5"
                            />
                          ) : null}
                          <span className="truncate font-semibold text-[#0E2A47]">{p.name}</span>
                        </span>
                        <span className="font-semibold text-[#1E3A5F] truncate">{brand}</span>
                        <span className="text-gray-700 truncate">{sku}</span>
                        <span className="text-gray-700 truncate">{category}</span>
                        {specEntries.map((entry) => (
                          <span key={entry.key} className="text-gray-700 truncate">{entry.value}</span>
                        ))}
                        <span className="text-right font-semibold text-[#1E3A5F]">{formatPriceRange(priceRange)}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm lg:hidden">
                        <div className="col-span-2 border-b border-[#1E3A5F]/10 pb-2">
                          <div className="flex items-start gap-2.5">
                            {summaryThumbUrl ? (
                              <Image
                                src={summaryThumbUrl}
                                alt={summaryThumbAlt}
                                width={56}
                                height={56}
                                className="h-14 w-14 shrink-0 rounded-md bg-white object-contain p-1"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <h3 className="line-clamp-2 text-base font-semibold leading-5 text-[#1E3A5F]">{p.name}</h3>
                              <p className="mt-1 text-sm font-semibold text-[#0E2A47]">{formatPriceRange(priceRange)}</p>
                            </div>
                          </div>
                        </div>

                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-[0.06em] text-[#5A7693]">Brand</p>
                          <p className="truncate font-medium text-[#1E3A5F]">{brand}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-[0.06em] text-[#5A7693]">SKU</p>
                          <p className="truncate font-medium text-[#1E3A5F]">{sku}</p>
                        </div>

                        <div className="col-span-2 min-w-0">
                          <p className="text-[11px] uppercase tracking-[0.06em] text-[#5A7693]">Category</p>
                          <p className="truncate font-medium text-[#1E3A5F]">{category}</p>
                        </div>

                        {specEntries.length > 0 ? (
                          <div className="col-span-2 rounded-md border border-[#1E3A5F]/10 bg-[#F7FAFD] px-2.5 py-2">
                            <dl className="space-y-1.5">
                              {specEntries.map((entry) => (
                                <div key={entry.key} className="flex items-start justify-between gap-3">
                                  <dt className="text-[11px] uppercase tracking-[0.06em] text-[#5A7693]">{entry.label}</dt>
                                  <dd className="text-right font-medium text-[#1E3A5F]">{entry.value}</dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        ) : null}
                      </div>
                    </button>

                    <div
                      className={`grid overflow-hidden transition-all duration-300 ease-out ${
                        isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                      }`}
                      aria-hidden={!isExpanded}
                    >
                      <div className="min-h-0">
                        <div className="border-t border-[#1E3A5F]/10 bg-white px-3 py-4 md:px-5 md:py-5">
                        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[260px_1fr]">
                          <div
                            className="w-full flex flex-col items-center"
                            onTouchStart={handleTouchStart}
                            onTouchEnd={(e) => handleTouchEndCard(e, productId, totalImages)}
                          >
                            <div className="relative h-[210px] w-full max-w-[250px] overflow-hidden rounded-md border border-[#1E3A5F]/12 bg-white/80 sm:h-[220px] sm:w-[220px] sm:max-w-none">
                              {currentImg?.url ? (
                                <Image
                                  fill
                                  src={currentImg.url}
                                  alt={currentImg.alt ?? p.defaultImage?.altText ?? p.name}
                                  className="object-contain p-3"
                                  sizes="220px"
                                />
                              ) : (
                                <div className="w-full h-full bg-gray-200 flex items-center justify-center text-sm text-gray-500">
                                  No image
                                </div>
                              )}
                            </div>

                            <div className="mt-3 mb-2 h-[44px] flex items-center justify-center">
                              {totalImages > 1 ? (
                                <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      prevImage(productId, totalImages);
                                    }}
                                    className="m-2 rounded-md border border-[#1E3A5F]/15 bg-white/90 p-2 text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
                                    type="button"
                                    title="Previous image"
                                  >
                                    <FaArrowLeft />
                                  </button>

                                  <span className="w-[64px] text-center text-xs text-gray-600">{`${currentIndex + 1}/${totalImages}`}</span>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      nextImage(productId, totalImages);
                                    }}
                                    className="m-2 rounded-md border border-[#1E3A5F]/15 bg-white/90 p-2 text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
                                    type="button"
                                    title="Next image"
                                  >
                                    <FaArrowRight />
                                  </button>
                                </div>
                              ) : (
                                <div className="w-full flex items-center justify-center opacity-0 select-none">
                                  <span className="text-xs w-[64px] text-center">0/0</span>
                                </div>
                              )}
                            </div>

                            {totalImages > 1 ? (
                              <div className="w-full overflow-x-auto" onClick={(e) => e.stopPropagation()}>
                                <div className="flex gap-2 px-1 pb-1 justify-center">
                                  {images.map((img, idx) => (
                                    <button
                                      key={img.url}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCurrentIndices((prev) => ({ ...prev, [productId]: idx }));
                                      }}
                                      className={`shrink-0 rounded-sm border transition ${idx === currentIndex
                                        ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/8"
                                        : "border-[#1E3A5F]/15 bg-white"
                                        }`}
                                      title={`Image ${idx + 1}`}
                                    >
                                      <Image
                                        src={img.url}
                                        alt={img.alt ?? p.defaultImage?.altText ?? p.name}
                                        width={44}
                                        height={44}
                                        className="rounded-sm object-contain p-1"
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ) : null}
                          </div>

                          <div className="flex h-full flex-col gap-3">
                            <div>
                              <h3 className="text-lg font-semibold text-[#1E3A5F]">{p.name}</h3>
                              <p className="mt-1 text-sm leading-6 text-gray-600">{description}</p>
                            </div>

                            {importantDetails.length > 0 && (
                              <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                                {importantDetails.map((detail) => (
                                  <li key={detail}>{detail}</li>
                                ))}
                              </ul>
                            )}

                            <div className="flex flex-wrap gap-2 text-xs">
                              <span className="rounded-full border border-[#1E3A5F]/20 bg-[#F4F8FC] px-3 py-1 text-[#1E3A5F]">Brand: {brand}</span>
                              <span className="rounded-full border border-[#1E3A5F]/20 bg-[#F4F8FC] px-3 py-1 text-[#1E3A5F]">SKU: {sku}</span>
                              <span className="rounded-full border border-[#1E3A5F]/20 bg-[#F4F8FC] px-3 py-1 text-[#1E3A5F]">Category: {category}</span>
                              {specEntries.map((entry) => (
                                <span key={entry.key} className="rounded-full border border-[#1E3A5F]/20 bg-[#F4F8FC] px-3 py-1 text-[#1E3A5F]">
                                  {entry.label}: {entry.value}
                                </span>
                              ))}
                            </div>

                            <div className="mt-auto flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                              <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
                                <Link
                                  href={withProductIdQuery(toProductUrl(p.path), productId)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full rounded-md border border-[#1E3A5F]/20 bg-white px-4 py-2 text-center text-sm font-medium text-[#1E3A5F] transition hover:bg-[#F4F8FC] sm:w-auto"
                                >
                                  View Product Page
                                </Link>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleShowModal(true, productId, undefined, p);
                                  }}
                                  className="w-full rounded-md border border-black/10 bg-white px-4 py-2 text-sm text-gray-700 transition hover:cursor-pointer hover:bg-gray-100 sm:w-auto"
                                >
                                  Quick View
                                </button>
                              </div>

                              <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-end lg:w-auto">
                                <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#1E3A5F]/25 bg-white">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setQuantities((prev) => {
                                        const current = Math.max(1, Number(prev[productId] ?? 1));
                                        return { ...prev, [productId]: Math.max(1, current - 1) };
                                      });
                                    }}
                                    className="px-3 py-2 text-sm font-semibold text-[#1E3A5F] transition hover:bg-[#F4F8FC] hover:cursor-pointer"
                                    aria-label="Decrease quantity"
                                  >
                                    -
                                  </button>

                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    max={99}
                                    value={Math.max(1, Number(quantities[productId] ?? 1))}
                                    onChange={(e) => {
                                      const raw = Number.parseInt(e.target.value, 10);
                                      const next = Number.isFinite(raw) ? Math.max(1, Math.min(99, raw)) : 1;
                                      setQuantities((prev) => ({ ...prev, [productId]: next }));
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-14 border-x border-[#1E3A5F]/20 bg-white px-2 py-2 text-center text-sm font-semibold text-[#1E3A5F] outline-none"
                                    aria-label="Quantity"
                                  />

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setQuantities((prev) => {
                                        const current = Math.max(1, Number(prev[productId] ?? 1));
                                        return { ...prev, [productId]: Math.min(99, current + 1) };
                                      });
                                    }}
                                    className="px-3 py-2 text-sm font-semibold text-[#1E3A5F] transition hover:bg-[#F4F8FC] hover:cursor-pointer"
                                    aria-label="Increase quantity"
                                  >
                                    +
                                  </button>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleQuickAdd(e, p, Math.max(1, Number(quantities[productId] ?? 1)));
                                  }}
                                  disabled={!!adding[productId]}
                                  className={`${getProminentButtonClasses(productId)} w-full sm:w-auto`}
                                  type="button"
                                  title="Add selected quantity to cart"
                                >
                                  {getButtonLabel(productId)}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            </div>
          </div>

          {canLoadMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={remoteLoadingMore}
                className="
                  px-5 py-3 rounded-md
                  border border-black/10
                  bg-white shadow-sm hover:shadow hover:cursor-pointer
                  hover:bg-gray-100
                  disabled:opacity-50 transition
                "
              >
                {remoteLoadingMore ? "Loading…" : "Load More Products"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
