"use client";

import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import { useMemo, useState, useEffect, useRef } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";
import FilterBar from "./filterbar";
import ProductViewerBanner from "./viewerbanner";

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

function getPrice(p: StorefrontProduct): number | null {
  const v = p?.prices?.salePrice?.value ?? p?.prices?.price?.value ?? null;
  return typeof v === "number" ? v : null;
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
  const productsArray = useMemo(() => normalizeProducts(products), [products]);

  // ✅ filters
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [brandFilter, setBrandFilter] = useState<string[]>([]);
  const [priceFilter, setPriceFilter] = useState<{ min: number | null; max: number | null }>({
    min: null,
    max: null,
  });
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);
  // ✅ image state
  const [currentIndices, setCurrentIndices] = useState<Record<number, number>>({});

  const PAGE_SIZE = 6;
  const [page, setPage] = useState(0);

  const [adding, setAdding] = useState<Record<number, boolean>>({});

  // ✅ Button label override (per product)
  const [quickAddMsg, setQuickAddMsg] = useState<Record<number, string>>({});

  // ✅ Button visual mode (per product)
  const [quickAddMode, setQuickAddMode] = useState<Record<number, ButtonMode>>({});

  // Keep timeout handles so we can cancel/replace them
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
    // Cancel any previous timers for this product
    clearTimersFor(productId);

    // Set button label + style immediately
    setQuickAddMsg((prev) => ({ ...prev, [productId]: "Select Options" }));
    setQuickAddMode((prev) => ({ ...prev, [productId]: "select" }));

    // After a short delay, show the modal (keeps your "see the label change" effect)
    const open = window.setTimeout(() => {
      setQuickAddMode((prev) => ({ ...prev, [productId]: "loading" })); // visual cue "something is happening"
      handleShowModal(true, productId);
    }, 1500);

    // Auto-revert back to normal after a bit (your original 3.5s vibe)
    const clear = window.setTimeout(() => {
      clearQuickUiFor(productId);
    }, 3500);

    timersRef.current[productId] = { open, clear };
  };

  // Reset page + indices when product list changes
  useEffect(() => {
    setCurrentIndices({});
    setPage(0);
    // also clear any per-product UI state (prevents stale "Select Options" after filters/pagination)
    setQuickAddMsg({});
    setQuickAddMode({});
    timersRef.current = {};
  }, [productsArray]);

  // ✅ derive filtered products (category + brand + price)
  const filteredProducts = useMemo(() => {
    let list = productsArray;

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
        const price = getPrice(p);
        if (price == null) return false;
        if (priceFilter.min != null && price < priceFilter.min) return false;
        if (priceFilter.max != null && price > priceFilter.max) return false;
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
  }, [productsArray, activeCategoryId, brandFilter, priceFilter, ratingFilter]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(filteredProducts.length / PAGE_SIZE) - 1);
    setPage((p) => Math.min(p, maxPage));
  }, [filteredProducts.length]);

  useEffect(() => {
    setPage(0);
  }, [activeCategoryId, brandFilter, priceFilter]);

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

  const maxPage = Math.max(0, Math.ceil(filteredProducts.length / PAGE_SIZE) - 1);
  const pageStart = page * PAGE_SIZE;
  const visibleProducts = filteredProducts.slice(pageStart, pageStart + PAGE_SIZE);

  const handleQuickAdd = async (e: React.MouseEvent, p: StorefrontProduct) => {
    e.stopPropagation();

    const productId = p.entityId;

    // If the button is already in "select/loading" state, treat click as "open modal now"
    const mode = quickAddMode[productId];
    if (mode === "select" || mode === "loading") {
      clearQuickUiFor(productId);
      handleShowModal(true, productId);
      return;
    }

    try {
      setAdding((prev) => ({ ...prev, [productId]: true }));
      await addToCart({ productId, quantity: 1 });

      window.dispatchEvent(new Event("cart:open"));
    } catch (err: any) {
      console.error("Quick add failed (structured):", err);

      if (err?.code === "VARIANT_REQUIRED") {
        // ✅ Change button label + style, then open modal after a short delay
        setSelectOptionsUiFor(productId);
        return;
      }

      // For generic failures, you can optionally flash a label too (no modal)
      // (If you prefer NO label changes on generic failures, delete this block.)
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
        bg-amber-500 hover:bg-amber-600 text-white
        shadow-sm hover:shadow-md transition
        hover:scale-[1.03]
        ring-2 ring-amber-300/70
      `;
    }

    if (mode === "loading") {
      return `
        px-4 py-2 rounded-xl
        bg-amber-500 text-white
        shadow-sm transition
        opacity-95
        cursor-wait
      `;
    }

    // default
    return `
      px-4 py-2 rounded-xl
      bg-black hover:bg-blue-600 text-white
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

  return (
    <div className="flex flex-col w-full h-full items-center">
      <ProductViewerBanner total={productsArray.length} filtered={filteredProducts.length} />

      <div className="flex flex-col w-full h-full md:flex-row m-4 rounded-2xl shadow-lg border border-black/5 bg-white overflow-hidden">
        <FilterBar
          categories={categories}
          products={productsArray}
          showByCategory={showByCategory}
          onChangeBrands={setBrandFilter}
          onChangePrice={setPriceFilter}
          onChangeRating={setRatingFilter}
        />

        <div className="flex flex-col justify-center w-full p-6 md:p-8 gap-6">
          {/* top controls */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <h2 className="text-xl font-semibold">Products</h2>
              <p className="text-sm text-gray-500">
                Showing {filteredProducts.length === 0 ? 0 : pageStart + 1}–
                {Math.min(pageStart + PAGE_SIZE, filteredProducts.length)} of {filteredProducts.length}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow disabled:opacity-40 transition"
                title="Previous"
              >
                <FaArrowLeft />
              </button>

              <span className="text-sm text-gray-600 min-w-[80px] text-center">
                Page {page + 1} / {maxPage + 1}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
                disabled={page >= maxPage}
                className="px-3 py-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow disabled:opacity-40 transition"
                title="Next"
              >
                <FaArrowRight />
              </button>
            </div>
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
                const currentIndex = Math.min(currentIndices[productId] || 0, Math.max(totalImages - 1, 0));
                const currentImg = images[currentIndex] ?? null;

                const price = getPrice(p);

                return (
                  <div
                    key={productId}
                    onClick={() => {
                      clearQuickUiFor(productId);
                      handleShowModal(true, productId);
                    }}
                    className="
                      group relative w-full rounded-2xl p-5
                      border border-black/10 bg-white shadow-sm
                      transition hover:shadow-md hover:cursor-pointer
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
                    <div className="mt-3 w-full flex justify-center">
                      <div className="relative w-[220px] h-[220px] rounded-2xl bg-gray-50 border border-black/5 shadow-inner overflow-hidden">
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
                            className="m-2 p-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow hover:scale-105 transition"
                            type="button"
                            title="Previous image"
                          >
                            <FaArrowLeft />
                          </button>

                          <span className="text-xs text-gray-500 w-[64px] text-center">{`${currentIndex + 1}/${totalImages}`}</span>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              nextImage(productId, totalImages);
                            }}
                            className="m-2 p-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow hover:scale-105 transition"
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
                                className={`shrink-0 rounded-lg border ${
                                  idx === currentIndex ? "border-black" : "border-transparent"
                                } bg-white shadow-sm hover:shadow transition`}
                                title={`Image ${idx + 1}`}
                              >
                                <Image
                                  src={img.url}
                                  alt={img.alt ?? p.defaultImage?.altText ?? p.name}
                                  width={44}
                                  height={44}
                                  className="rounded-lg object-contain p-1"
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
                        <p className="text-base font-semibold text-gray-900">
                          {price !== null ? `$${price.toFixed(2)}` : "Price unavailable"}
                        </p>

                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleQuickAdd(e, p);
                          }}
                          disabled={!!adding[productId]} // we still disable only while *actually* adding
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

          {/* bottom controls */}
          {filteredProducts.length > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-4 py-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow disabled:opacity-40 transition"
              >
                Prev
              </button>
              <span className="text-sm text-gray-600">
                Page {page + 1} / {maxPage + 1}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
                disabled={page >= maxPage}
                className="px-4 py-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow disabled:opacity-40 transition"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}