"use client";

import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";
import FilterBar from "./filterbar";
import ProductViewerBanner from "./viewerbanner";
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

type ButtonMode = "default" | "select" | "loading";

export default function ProductViewer({
  products,
  categories,
  handleShowModal,
}: {
  products: ProductsProp;
  categories: CategoryNode[];
  featuredIds?: number[];
  handleShowModal: (show: boolean, id: number, opts?: { startOnSuccess?: boolean }) => void;
}) {
  const { setDropdownOpen, fetchCart } = useCartContext();
  const productsArray = useMemo(() => normalizeProducts(products), [products]);
  // ✅ filters
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [brandFilter, setBrandFilter] = useState<string[]>([]);
  const [priceFilter, setPriceFilter] = useState<{ min: number | null; max: number | null }>({
    min: null,
    max: null,
  });
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);

  // ✅ remote pagination (Storefront cursor paging)
  const LIMIT = 12; // server page size
  const [remoteProducts, setRemoteProducts] = useState<StorefrontProduct[]>(productsArray);
  const [remotePageInfo, setRemotePageInfo] = useState<{ hasNextPage: boolean; endCursor: string | null } | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteLoadingMore, setRemoteLoadingMore] = useState(false);

  // ✅ image state
  const [currentIndices, setCurrentIndices] = useState<Record<number, number>>({});

  // swipe support for cards (mobile)
  const touchStartX = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEndCard = (e: React.TouchEvent, productId: number, totalImages: number) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const threshold = 40; // pixels
    if (deltaX > threshold) {
      prevImage(productId, totalImages);
    } else if (deltaX < -threshold) {
      nextImage(productId, totalImages);
    }
    // stop propagation so we don't trigger card click
    e.stopPropagation();
  };

  // ✅ Quick add UI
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
      handleShowModal(true, productId);
    }, 1500);

    const clear = window.setTimeout(() => {
      clearQuickUiFor(productId);
    }, 3500);

    timersRef.current[productId] = { open, clear };
  };

  // keep in sync if parent sends a new first page (SSR/props change)
  useEffect(() => {
    setRemoteProducts(productsArray);
  }, [productsArray]);

  const buildBaseParams = () => {
    const sp = new URLSearchParams();
    sp.set("limit", String(LIMIT));

    // ✅ server-supported filters (your API supports these)
    if (activeCategoryId != null) sp.set("category", String(activeCategoryId));
    if (priceFilter.min != null) sp.set("min_price", String(priceFilter.min));
    if (priceFilter.max != null) sp.set("max_price", String(priceFilter.max));

    return sp;
  };
  
  const fetchFirstPageRemote = useCallback(async () => {
    setRemoteLoading(true);
    try {
      const sp = buildBaseParams();
      const res = await fetch(`/api/products?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch products");
      const data = await res.json();

      setRemoteProducts((data.products ?? []) as StorefrontProduct[]);
      setRemotePageInfo(data.pageInfo ?? null);
    } finally {
      setRemoteLoading(false);
    }
  }, []);

  const fetchNextPageRemote = useCallback(async () => {
    if (!remotePageInfo?.hasNextPage || !remotePageInfo?.endCursor) return;

    setRemoteLoadingMore(true);
    try {
      const sp = buildBaseParams();
      sp.set("after", remotePageInfo.endCursor);

      const res = await fetch(`/api/products?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch next page");
      const data = await res.json();

      const nextProducts = (data.products ?? []) as StorefrontProduct[];
      const nextInfo = data.pageInfo ?? null;

      // ✅ append, de-dupe by entityId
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
  }, [activeCategoryId, priceFilter.min, priceFilter.max]);

  // ✅ only refetch server when server-supported filters change
  useEffect(() => {
    fetchFirstPageRemote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategoryId, priceFilter.min, priceFilter.max]);

  // ✅ derive filtered products (category + brand + price + rating)
  const filteredProducts = useMemo(() => {
    let list = remoteProducts;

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

        // overlap test between product range and selected filter range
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

    return list;
  }, [remoteProducts, activeCategoryId, brandFilter, priceFilter, ratingFilter]);

  // ✅ "Load more" style: reveal more cards progressively
  const STEP = 12; // how many new cards show per click
  const [visibleCount, setVisibleCount] = useState(STEP);

  // reset visible count when filters change (client-side)
  useEffect(() => {
    setVisibleCount(STEP);
  }, [activeCategoryId, brandFilter, priceFilter, ratingFilter]);

  // reset per-product UI when the underlying list changes significantly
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
    // 1) Reveal more already-loaded items
    if (visibleCount < filteredProducts.length) {
      setVisibleCount((c) => Math.min(c + STEP, filteredProducts.length));
      return;
    }

    // 2) If we’ve revealed everything loaded so far, fetch next remote page (if any)
    if (remotePageInfo?.hasNextPage && !remoteLoadingMore) {
      await fetchNextPageRemote();
      // after new products are appended, show the next chunk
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
      handleShowModal(true, productId);
      return;
    }

    try {
      setAdding((prev) => ({ ...prev, [productId]: true }));
      await addToCart({ productId, quantity: 1 });
      fetchCart(); // refresh cart contents
      setDropdownOpen(true); // open cart dropdown on success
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
        px-4 py-2 rounded-xl
        bg-slate-500 hover:bg-slate-600 text-white
        shadow-sm hover:shadow-md transition
        hover:scale-[1.03]
      `;
    }

    if (mode === "loading") {
      return `
        px-4 py-2 rounded-xl
        bg-slate-500 text-white
        shadow-sm transition
        opacity-95
        cursor-wait
      `;
    }

    return `
      px-4 py-2 rounded-xl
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
    (visibleCount < filteredProducts.length || !!remotePageInfo?.hasNextPage);

  return (
    <div className="flex flex-col w-full h-full items-center">
      <ProductViewerBanner />

      <div className="flex flex-col w-full h-full md:flex-row mx-4 mb-4 rounded-2xl shadow-lg bg-white overflow-hidden">
        <FilterBar
          categories={categories}
          products={remoteProducts}
          showByCategory={showByCategory}
          onChangeBrands={setBrandFilter}
          onChangePrice={setPriceFilter}
          onChangeRating={setRatingFilter}
        />

        <div className="flex flex-col justify-center w-full p-6 md:p-8 gap-6">
          {/* top header */}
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

          {/* GRID */}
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
                      handleShowModal(true, productId);
                    }}
                    className="
                      group relative w-full rounded-2xl p-5
                      border border-[#D9DEE4] bg-white
                      transition-transform duration-200 ease-out
                      hover:shadow-md hover:-translate-y-[-4px] hover:cursor-pointer
                      flex flex-col min-h-[600px]
                    "
                  >
                    {/* HEADER */}
                    <div className="min-h-[52px] flex items-center justify-center">
                      <h3 className="text-lg text-center font-semibold leading-snug max-h-[3rem] overflow-hidden">
                        {p.name}
                      </h3>
                    </div>

                    {/* IMAGE */}
                    <div className="mt-3 w-full flex justify-center"
                         onTouchStart={handleTouchStart}
                         onTouchEnd={(e) => handleTouchEndCard(e, productId, totalImages)}
                    >
                      <div className="relative h-[220px] w-[220px] overflow-hidden rounded-xl border border-[#1E3A5F]/12 bg-white/80">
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

                    {/* ARROWS / COUNTER */}
                    <div className="mt-3 h-[44px] flex items-center justify-center">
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

                    {/* THUMBNAILS */}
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
                                className={`shrink-0 rounded-md border transition ${idx === currentIndex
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
                                  className="rounded-md object-contain p-1"
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="opacity-0 select-none">thumbnails</div>
                      )}
                    </div>

                    {/* DESCRIPTION */}
                    <div className="mt-3 min-h-[72px] flex items-start justify-center">
                      <p className="text-center text-sm text-gray-600 leading-relaxed max-h-[4.5rem] overflow-hidden">
                        {description}
                      </p>
                    </div>

                    {/* BOTTOM */}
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

          {/* Load More */}
          {canLoadMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={remoteLoadingMore}
                className="
                  px-5 py-3 rounded-xl
                  border border-black/10
                  bg-white shadow-sm hover:shadow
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