"use client";

import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";
import FilterBar from "./filterbar";
import ProductViewerBanner from "./viewerbanner";
import ProductSearchBar from "./searchbar";
import { useCartContext } from "@/app/lib/cartProvider";
type ProductsProp = StorefrontProduct[] | { data: StorefrontProduct[] };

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

function scoreProductRelevance(product: StorefrontProduct, queryTokens: string[], normalizedQuery: string): number {
  const name = normalizeSearchText(product.name ?? "");
  const brand = normalizeSearchText((product as any)?.brand?.name ?? "");
  const description = normalizeSearchText(product.description ?? "");

  const fullText = [name, brand, description].filter(Boolean).join(" ");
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

type ButtonMode = "default" | "select" | "loading";
type ShowModalOpts = { startOnSuccess?: boolean; focusOptionsOnOpen?: boolean };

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
  
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [brandFilter, setBrandFilter] = useState<string[]>([]);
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

  
  const [currentIndices, setCurrentIndices] = useState<Record<number, number>>({});
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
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
  }, [activeCategoryId, priceFilter.min, priceFilter.max]);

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
    
  }, [activeCategoryId, priceFilter.min, priceFilter.max]);

  const normalizedSearchQuery = normalizeSearchText(searchQuery ?? "");
  const useFullFilterSource =
    activeCategoryId != null ||
    brandFilter.length > 0 ||
    ratingFilter != null ||
    normalizedSearchQuery.length > 0;

  
  const filteredProducts = useMemo(() => {
    let list = useFullFilterSource && filterSourceProducts.length > 0
      ? filterSourceProducts
      : remoteProducts;

    if (activeCategoryId != null) {
      list = list.filter((p) => {
        const edges = p.categories?.edges ?? [];
        return edges.some((e) => e?.node?.entityId === activeCategoryId);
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
        }))
        .filter((entry) => entry.score >= 40)
        .sort((a, b) => {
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
    activeCategoryId,
    brandFilter,
    priceFilter,
    ratingFilter,
    normalizedSearchQuery,
  ]);

  
  const STEP = 12; 
  const [visibleCount, setVisibleCount] = useState(STEP);

  
  useEffect(() => {
    setVisibleCount(STEP);
  }, [activeCategoryId, brandFilter, priceFilter, ratingFilter, searchQuery]);

  
  useEffect(() => {
    setCurrentIndices({});
    setQuickAddMsg({});
    setQuickAddMode({});
    timersRef.current = {};
  }, [remoteProducts]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const handleLoadMore = async () => {
    
    if (visibleCount < filteredProducts.length) {
      setVisibleCount((c) => Math.min(c + STEP, filteredProducts.length));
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

  const showByCategory = (categoryEntityId: number | null) => {
    setActiveCategoryId(categoryEntityId);
  };

  const handleQuickAdd = async (e: React.MouseEvent, p: StorefrontProduct) => {
    e.stopPropagation();
    const productId = p.entityId;

    const mode = quickAddMode[productId];
    if (mode === "select" || mode === "loading") {
      clearQuickUiFor(productId);
      handleShowModal(true, productId, { focusOptionsOnOpen: true });
      return;
    }

    try {
      setAdding((prev) => ({ ...prev, [productId]: true }));
      await addToCart({ productId, quantity: 1 });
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
      setQuickAddMode((prev) => ({ ...prev, [productId]: "select" }));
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

  const canLoadMore =
    filteredProducts.length > 0 &&
    (visibleCount < filteredProducts.length || (!useFullFilterSource && !!remotePageInfo?.hasNextPage));

  return (
    <div className="flex flex-col w-full h-full items-center">
      <ProductViewerBanner />

      <div
        id="product-search-top"
        className="sticky top-28 z-40 hidden w-full border-b border-[#1E3A5F]/10 bg-white/95 md:block"
      >
        <ProductSearchBar
          inputId="product-search-desktop"
          value={searchQuery ?? ""}
          onChange={(next) => {
            if (onSearchQueryChange) onSearchQueryChange(next);
          }}
        />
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
          onChangePrice={setPriceFilter}
          onChangeRating={setRatingFilter}
          mobileOpen={isMobileFilterOpen}
          onCloseMobile={() => setIsMobileFilterOpen(false)}
        />

        <div className="flex flex-col justify-center w-full p-6 md:p-8 gap-6 bg-white/75">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <h2 className="text-xl font-semibold">Products</h2>
              <p className="text-sm text-gray-500">
                Showing {filteredProducts.length === 0 ? 0 : 1}–
                {Math.min(visibleCount, filteredProducts.length)} of {filteredProducts.length}
              </p>
            </div>
            {remoteLoading && (
              <div className="text-sm text-gray-500">Loading…</div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 scroll-mt-24">
            {filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center w-full p-6 col-span-full">
                <h2 className="text-lg h-64 font-semibold">No Products Found</h2>
              </div>
            ) : (
              visibleProducts.map((p) => {
                const productId = p.entityId;

                const rawDesc = (p.description ?? "").replace(/<[^>]*>/g, "");
                const description = rawDesc.length > 110 ? rawDesc.slice(0, 110) + "…" : rawDesc;

                const images = getImageUrls(p);
                const totalImages = images.length;
                const currentIndex = Math.min(
                  currentIndices[productId] || 0,
                  Math.max(totalImages - 1, 0)
                );
                const currentImg = images[currentIndex] ?? null;

                const priceRange = getPriceRange(p);

                return (
                  <div
                    key={productId}
                    onClick={() => {
                      clearQuickUiFor(productId);
                      handleShowModal(true, productId, undefined, p);
                    }}
                    className="
                      group relative w-full rounded-md p-5
                      border border-[#D9DEE4] bg-white
                      transition-transform duration-200 ease-out
                      hover:shadow-md hover:-translate-y-[-4px] hover:cursor-pointer
                      flex flex-col min-h-[600px]
                    "
                  >
                    <div className="min-h-[52px] flex items-center justify-center">
                      <h3 className="text-lg text-center font-semibold leading-snug max-h-[3rem] overflow-hidden">
                        {p.name}
                      </h3>
                    </div>

                    <div className="mt-3 w-full flex justify-center"
                         onTouchStart={handleTouchStart}
                         onTouchEnd={(e) => handleTouchEndCard(e, productId, totalImages)}
                    >
                      <div className="relative h-[220px] w-[220px] overflow-hidden rounded-md border border-[#1E3A5F]/12 bg-white/80">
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
                    </div>

                    <div className="mt-3 mb-3 h-[44px] flex items-center justify-center">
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

                    <div className="h-[54px] flex items-center justify-center">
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
                      ) : (
                        <div className="opacity-0 select-none">thumbnails</div>
                      )}
                    </div>

                    <div className="mt-3 min-h-[72px] flex items-start justify-center">
                      <p className="text-center text-sm text-gray-600 leading-relaxed max-h-[4.5rem] overflow-hidden">
                        {description}
                      </p>
                    </div>

                    <div className="mt-auto pt-4">
                      <div className="w-full flex items-center justify-between gap-3">
                        <p className="text-base font-semibold text-[#1E3A5F]">
                          {formatPriceRange(priceRange)}
                        </p>

                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleQuickAdd(e, p);
                          }}
                          disabled={!!adding[productId]}
                          className={getButtonClasses(productId)}
                          type="button"
                          title="Add 1 to cart"
                        >
                          {getButtonLabel(productId)}
                        </button>
                      </div>
                    </div>
                  </div>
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
