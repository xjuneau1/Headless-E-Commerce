"use client";

import { FaArrowLeft, FaArrowRight, FaTasks } from "react-icons/fa";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";
import { useRouter } from "next/navigation";
import FilterBar from "./filterbar";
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

function getConfigurationCount(p: StorefrontProduct): number {
  const variantEdges = ((p as any)?.variants?.edges ?? []) as any[];
  const uniqueVariantIds = new Set<number>();

  for (const edge of variantEdges) {
    const id = Number(edge?.node?.entityId);
    if (Number.isFinite(id)) uniqueVariantIds.add(id);
  }

  if (uniqueVariantIds.size > 0) return uniqueVariantIds.size;

  const optionEdges = getProductOptionEdges(p);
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

function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatPriceRange(range: { min: number; max: number } | null): string {
  if (!range) return "Price unavailable";
  if (Math.abs(range.max - range.min) < 0.005) return formatCurrency(range.min);
  return `${formatCurrency(range.min)} - ${formatCurrency(range.max)}`;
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

function getProductOptionEdges(product: any): any[] {
  return ((product?.productOptions?.edges ?? product?.options?.edges ?? []) as any[]);
}

function getSpecValue(p: any, labels: string[]): string | null {
  const normalizedLabels = labels.map((label) => label.toLowerCase());

  const optionsEdges = getProductOptionEdges(p);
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
  const byNormalized = new Map<string, string>();
  const directEdges = [
    ...((node?.values?.edges ?? []) as any[]),
    ...((node?.optionValues?.edges ?? []) as any[]),
  ];

  for (const valueEdge of directEdges) {
    const label = String(valueEdge?.node?.label ?? "").trim();
    if (!label) continue;

    const normalized = normalizeOptionValue(label);
    if (!byNormalized.has(normalized)) byNormalized.set(normalized, label);
  }

  return Array.from(byNormalized.values());
}

function getOptionValuesForLabelKey(p: StorefrontProduct, key: string): string[] {
  const collected = new Set<string>();

  const optionEdges = getProductOptionEdges(p);

  for (const edge of optionEdges) {
    const node = edge?.node;
    const displayName = String(node?.displayName ?? "").trim();
    if (!displayName) continue;
    if (normalizeLabelKey(displayName) !== key) continue;

    for (const value of collectOptionNodeValues(node)) {
      collected.add(value);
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
    const optionEdges = getProductOptionEdges(product);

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

  const optionEdges = getProductOptionEdges(product);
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
  initialCategoryIds = [],
  initialBrandNames = [],
  handleShowModal,
}: {

  products: ProductsProp;
  categories: CategoryNode[];
  searchQuery?: string;
  onSearchQueryChange?: (nextValue: string) => void;
  initialCategoryIds?: number[];
  initialBrandNames?: string[];
  featuredIds?: number[];
  handleShowModal: (
    show: boolean,
    id: number,
    opts?: ShowModalOpts,
    seedProduct?: StorefrontProduct
  ) => void;
}) {
  const router = useRouter();
  const { setDropdownOpen, fetchCart } = useCartContext();
  const productsArray = useMemo(() => normalizeProducts(products), [products]);
  const normalizedInitialCategoryIds = useMemo(
    () => (Array.isArray(initialCategoryIds) ? initialCategoryIds.filter((id): id is number => Number.isFinite(id)) : []),
    [initialCategoryIds]
  );
  const normalizedInitialBrandNames = useMemo(
    () => (Array.isArray(initialBrandNames) ? initialBrandNames.map((name) => String(name).trim()).filter(Boolean) : []),
    [initialBrandNames]
  );
  
  const [activeCategoryIds, setActiveCategoryIds] = useState<number[]>(normalizedInitialCategoryIds);
  const [brandFilter, setBrandFilter] = useState<string[]>(normalizedInitialBrandNames);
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
    setActiveCategoryIds(normalizedInitialCategoryIds);
    setBrandFilter(normalizedInitialBrandNames);
    setCategoryOptionFilters({});
    setSortBy("relevance");
    setPriceFilter({ min: null, max: null });
    setRatingFilter(null);
  }, [normalizedInitialCategoryIds, normalizedInitialBrandNames]);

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
      if (width < 768 || width >= 1024) {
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
        px-6 py-3 text-sm font-semibold
        bg-slate-500 text-white
        shadow-md transition hover:bg-slate-600 hover:shadow-lg
      `;
    }

    if (mode === "loading") {
      return `
        px-6 py-3 text-sm font-semibold
        bg-slate-500 text-white
        shadow-md opacity-95 cursor-wait transition
      `;
    }

    return `
      px-6 py-3 text-sm font-semibold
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
    <div className="flex h-full w-full max-w-[1760px] flex-col items-center lg:mx-auto lg:py-6 2xl:px-4">
      <div
        id="product-search-top"
        className="sticky top-[6.7rem] md:top-[7.5rem] z-40 hidden w-full bg-white/95 md:block lg:hidden relative"
      >
        <button
          type="button"
          onClick={() => setIsTabletFilterOpen((prev) => !prev)}
          className="flex w-full items-center justify-center gap-2 bg-white/95 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3A5F] shadow-[0_2px_6px_rgba(30,58,95,0.035)] transition hover:cursor-pointer hover:bg-[#F4F7FA]"
          aria-expanded={isTabletFilterOpen}
          aria-label="Toggle filters"
        >
          <FaTasks className="text-sm" aria-hidden="true" />
          <span>{isTabletFilterOpen ? "Hide Filters" : "Filters"}</span>
        </button>
        <div id="tablet-filter-dropdown-anchor" className="absolute top-full left-0 w-full z-50" />
      </div>

      <div
        ref={mobileSearchWrapperRef}
        id="product-search-top-mobile"
        className="sticky top-[6.7rem] z-40 w-full bg-white/95 shadow-[0_2px_6px_rgba(25,58,75,0.035)] md:hidden"
      >
        <div className="relative z-[1]">
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className="flex w-full items-center justify-center gap-2 bg-white/95 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F7FA]"
            aria-label="Open filters"
          >
            <FaTasks className="text-sm" aria-hidden="true" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      <div className="mb-4 grid w-full grid-cols-1 gap-4 overflow-visible px-3 sm:px-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6 lg:px-10 xl:grid-cols-[280px_minmax(0,1fr)] xl:px-16 2xl:px-24">
        <FilterBar
          categories={categories}
          products={filterSourceProducts}
          activeCategoryIds={activeCategoryIds}
          selectedBrands={brandFilter}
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

        <div className="flex w-full min-w-0 flex-col justify-start">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-1">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-md text-sm md:text-md lg:text-lg font-semibold uppercase tracking-[0.12em] text-[#1E3A5F]">
                {activeCategoryLabel}
              </h2>
              <span className="h-1 w-1 rounded-full bg-[#1E3A5F]/35" aria-hidden="true" />
              <p className="truncate text-sm text-[#35597E]">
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
                className="bg-white px-2 py-1 text-xs text-[#1E3A5F] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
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

          <div className="grid auto-rows-fr scroll-mt-24 grid-cols-1 gap-3 bg-white md:grid-cols-2 md:gap-4 xl:grid-cols-3">
            {sortedProducts.length === 0 ? (
              <div className="col-span-full flex min-h-[280px] flex-col items-center justify-center bg-[#F4F8FC] p-6 text-center shadow-[0_10px_30px_rgba(30,58,95,0.06)]">
                <h2 className="text-lg font-semibold text-[#1E3A5F]">No Products Found</h2>
                <p className="mt-2 text-sm text-gray-600">Try adjusting your filters or search terms.</p>
              </div>
            ) : (
              visibleProducts.map((p) => {
                const productId = p.entityId;
                const rawDesc = (p.description ?? "").replace(/<[^>]*>/g, "");
                const description = rawDesc.length > 120 ? rawDesc.slice(0, 120) + "…" : rawDesc;
                const brand = getBrandName(p as any);
                const category = getPrimaryCategoryName(p);

                const images = getImageUrls(p);
                const totalImages = images.length;
                const currentIndex = Math.min(
                  currentIndices[productId] || 0,
                  Math.max(totalImages - 1, 0)
                );
                const currentImg = images[currentIndex] ?? null;
                const productHref = withProductIdQuery(toProductUrl(p.path), productId);
                const hasSelectableOptions = getProductOptionEdges(p).length > 0;
                const priceRange = getPriceRange(p);
                const configurationCount = getConfigurationCount(p);
                const shouldShowStartingAt = !!priceRange;
                const configurationLabel = configurationCount > 0
                  ? formatConfigurationLabel(configurationCount)
                  : "";

                return (
                  <article
                    key={productId}
                    role="link"
                    tabIndex={0}
                    aria-label={`View ${p.name}`}
                    onClick={() => router.push(productHref)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(productHref);
                      }
                    }}
                    className="group flex h-full min-h-full cursor-pointer flex-col bg-white px-0.5 py-1.5 transition duration-300 hover:-translate-y-1 hover:bg-[#FBFCFE] hover:shadow-[0_16px_34px_rgba(30,58,95,0.1)] sm:px-1 sm:py-2 md:px-2"
                  >
                    <div
                      className="px-1 sm:px-2"
                      onTouchStart={handleTouchStart}
                      onTouchEnd={(e) => handleTouchEndCard(e, productId, totalImages)}
                    >
                      <div className="relative flex h-[190px] w-full items-center justify-center overflow-hidden sm:h-[220px]">
                        {currentImg?.url ? (
                          <Image
                            fill
                            src={currentImg.url}
                            alt={currentImg.alt ?? p.defaultImage?.altText ?? p.name}
                            className="object-contain p-2"
                            sizes="(max-width: 768px) 100vw, 33vw"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                            No image
                          </div>
                        )}
                      </div>

                      {totalImages > 1 ? (
                        <div className="mt-1.5 flex items-center justify-center gap-1.5 sm:mt-2 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              prevImage(productId, totalImages);
                            }}
                            className="p-1.5 text-[#1E3A5F] transition hover:bg-[#F4F8FC] hover:cursor-pointer sm:p-2"
                            type="button"
                            title="Previous image"
                          >
                            <FaArrowLeft />
                          </button>

                          <span className="w-[64px] text-center text-[11px] font-medium text-[#35597E] sm:text-xs">{`${currentIndex + 1}/${totalImages}`}</span>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              nextImage(productId, totalImages);
                            }}
                            className="p-1.5 text-[#1E3A5F] transition hover:bg-[#F4F8FC] hover:cursor-pointer sm:p-2"
                            type="button"
                            title="Next image"
                          >
                            <FaArrowRight />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-1 flex-col px-1 sm:mt-4 sm:px-2">
                      <div className="space-y-2.5 sm:space-y-3">
                        <div className="flex min-h-[1.1rem] flex-wrap gap-x-2.5 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E] sm:min-h-[1.25rem] sm:gap-x-3 sm:text-[11px]">
                          <span className="truncate">{brand}</span>
                          <span className="text-[#1E3A5F]/35">•</span>
                          <span className="truncate">{category}</span>
                        </div>

                        <div className="space-y-2">
                          <h3 className="line-clamp-2 min-h-[3rem] text-base font-semibold text-[#1E3A5F] sm:min-h-[3.5rem] sm:text-lg md:text-[1.15rem]">
                            {p.name}
                          </h3>
                          <p className="line-clamp-3 min-h-[3.9rem] text-[13px] leading-5 text-gray-600 sm:min-h-[4.5rem] sm:text-sm sm:leading-6">
                            {description || "Contact us for more details on this product."}
                          </p>
                          <div className="min-h-[3.2rem] pt-0.5 sm:min-h-[3.75rem] sm:pt-1">
                            {shouldShowStartingAt ? (
                              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E] sm:text-[11px]">
                                Starting at
                              </p>
                            ) : null}
                            <span className="text-xl font-bold tracking-tight text-[#0E2A47] sm:text-2xl md:text-[1.7rem]">
                              {priceRange ? formatCurrency(priceRange.min) : "Price unavailable"}
                            </span>
                            {configurationLabel ? (
                              <p className="mt-1 text-xs text-[#35597E] sm:text-[13px]">
                                {configurationLabel}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="mt-auto pt-4 sm:pt-5">
                        {hasSelectableOptions ? (
                          <div className="inline-flex w-full items-center justify-center bg-[#1E3A5F] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition group-hover:bg-[#162E4B] sm:px-4 sm:py-3 sm:text-sm">
                            Select Options
                          </div>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleQuickAdd(e, p, 1);
                            }}
                            disabled={!!adding[productId]}
                            className="inline-flex w-full items-center justify-center bg-[#1E3A5F] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition hover:cursor-pointer hover:bg-[#162E4B] disabled:opacity-60 sm:px-4 sm:py-3 sm:text-sm"
                            type="button"
                            title="Add this product to cart"
                          >
                            {getButtonLabel(productId)}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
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
