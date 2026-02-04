"use client";

import { useEffect, useMemo, useState } from "react";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";

function getPrice(p: StorefrontProduct): number | null {
  const v = p?.prices?.salePrice?.value ?? p?.prices?.price?.value ?? null;
  return typeof v === "number" ? v : null;
}

function getBrandName(p: any): string | null {
  const name = p?.brand?.name ?? null;
  return typeof name === "string" && name.trim() ? name.trim() : null;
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

function RemovePill({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="
        text-xs px-2.5 py-1 rounded-xl
        border border-black/10 bg-white
        text-gray-600 hover:text-gray-900 hover:border-black/30
        transition hover:cursor-pointer
      "
      title="Remove filter"
    >
      Remove
    </button>
  );
}

function SectionTitle({
  title,
  showRemove,
  onRemove,
}: {
  title: string;
  showRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-2">
      <h4 className="text-sm uppercase tracking-widest text-gray-500">{title}</h4>
      {showRemove ? <RemovePill onClick={onRemove} /> : <div className="w-[66px]" />}
    </div>
  );
}

function StarPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const selected = value ?? 0;

  return (
    <div className="px-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => {
            const star = i + 1;
            const active = star <= selected;

            return (
              <button
                key={star}
                type="button"
                onClick={() => onChange(star)}
                className={`
                  text-2xl leading-none transition hover:cursor-pointer
                  ${active ? "text-yellow-500" : "text-gray-300 hover:text-gray-400"}
                `}
                aria-label={`${star} star`}
                title={`${star} star`}
              >
                ★
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function FilterBar({
  categories,
  products = [],
  showByCategory,
  onChangeBrands,
  onChangePrice,
  onChangeRating,
}: {
  categories: CategoryNode[];
  products?: StorefrontProduct[];
  showByCategory: (id: number | null) => void;
  onChangeBrands: (brands: string[]) => void;
  onChangePrice: (range: { min: number | null; max: number | null }) => void;
  onChangeRating: (minStars: number | null) => void;
}) {
  const safeProducts = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products]
  );

  const [activeCategory, setActiveCategory] = useState<number | null>(null);

  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);

  const prices = useMemo(() => {
    return safeProducts.map(getPrice).filter((v): v is number => typeof v === "number");
  }, [safeProducts]);

  const minAvailable = useMemo(() => (prices.length ? Math.min(...prices) : 0), [prices]);
  const maxAvailable = useMemo(() => (prices.length ? Math.max(...prices) : 0), [prices]);

  const [minInput, setMinInput] = useState<string>("");
  const [maxInput, setMaxInput] = useState<string>("");

  const [minStars, setMinStars] = useState<number | null>(null);

  const brands = useMemo(() => {
    const set = new Set<string>();
    for (const p of safeProducts as any[]) {
      const b = getBrandName(p);
      if (b) set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [safeProducts]);

  const ratingCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const p of safeProducts as any[]) {
      const s = getRoundedStars(p);
      if (s >= 0 && s <= 5) counts[s] += 1;
    }
    return counts;
  }, [safeProducts]);

  useEffect(() => {
    onChangeBrands(selectedBrands);
  }, [selectedBrands, onChangeBrands]);

  useEffect(() => {
    const min = minInput.trim() === "" ? null : Number(minInput);
    const max = maxInput.trim() === "" ? null : Number(maxInput);

    onChangePrice({
      min: Number.isFinite(min as any) ? (min as number) : null,
      max: Number.isFinite(max as any) ? (max as number) : null,
    });
  }, [minInput, maxInput, onChangePrice]);

  useEffect(() => {
    onChangeRating(minStars);
  }, [minStars, onChangeRating]);

  const toggleBrand = (name: string) => {
    setSelectedBrands((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const clearAll = () => {
    setActiveCategory(null);
    showByCategory(null);

    setSelectedBrands([]);
    setMinInput("");
    setMaxInput("");
    setMinStars(null);
  };

  // ✅ per-filter clears
  const clearCategory = () => {
    setActiveCategory(null);
    showByCategory(null);
  };

  const clearBrands = () => setSelectedBrands([]);

  const clearPrice = () => {
    setMinInput("");
    setMaxInput("");
  };

  const clearRating = () => setMinStars(null);

  const setQuickRange = (min: number | null, max: number | null) => {
    setMinInput(min == null ? "" : String(min));
    setMaxInput(max == null ? "" : String(max));
  };

  const isCategoryApplied = activeCategory !== null;
  const isBrandApplied = selectedBrands.length > 0;
  const isPriceApplied = minInput.trim() !== "" || maxInput.trim() !== "";
  const isRatingApplied = minStars !== null;

  return (
    <div
      className="
        relative w-full md:w-1/6
        p-4
        border-r border-black/10
        shadow-inner
        flex flex-col gap-6
      "
    >
      {/* header */}
      <div className="flex items-center justify-between px-2">
        <h3 className="text-sm uppercase tracking-widest text-gray-500">Filters</h3>
        <button
          type="button"
          onClick={clearAll}
          className="text-xs text-gray-500 hover:text-gray-900 transition hover:cursor-pointer border rounded-2xl p-1 hover:bg-gray-400 hover:text-white hover:border-black/40"
        >
          Clear All
        </button>
      </div>

      {/* Categories */}
      <div className="flex flex-col gap-3">
        <SectionTitle title="Categories" showRemove={isCategoryApplied} onRemove={clearCategory} />

        <div className="flex flex-col gap-2">

          {categories.map((category) => {
            const isActive = activeCategory === category.entityId;
            const name = category.name
            return (
              <div key={category.entityId}>
                {name !== "Shop All" && <button
                  key={category.entityId}
                  onClick={() => {
                    setActiveCategory(category.entityId);
                    showByCategory(category.entityId);
                  }}
                  type="button"
                  className={`
                  relative group w-full text-left
                  px-4 py-2 rounded-xl transition-all duration-200 border hover:cursor-pointer
                  ${isActive
                      ? "border-1 border-black bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10"
                      : "bg-white text-gray-800 border-black/10 hover:border-black/30"
                    }
                `}
                >
                  <span className="relative z-10 flex items-center justify-between">
                    <span className="font-medium">{category.name}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${isActive ? "bg-white" : "bg-black opacity-70"
                        }`}
                    />
                  </span>
                </button>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rating */}
      {/* <div className="flex flex-col gap-3">
        <SectionTitle title="Rating" showRemove={isRatingApplied} onRemove={clearRating} />
        <StarPicker value={minStars} onChange={setMinStars} />
      </div> */}

      {/* Brand */}
      <div className="flex flex-col gap-3">
        <SectionTitle title="Brand" showRemove={isBrandApplied} onRemove={clearBrands} />

        {brands.length === 0 ? (
          <div className="px-2 text-sm text-gray-500">No brands available.</div>
        ) : (
          <div className="flex flex-col gap-2 px-2 max-h-[220px] overflow-auto pr-1">
            {brands.map((b) => {
              const checked = selectedBrands.includes(b);
              return (
                <label
                  key={b}
                  className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBrand(b)}
                    className="h-4 w-4 rounded border-black/20"
                  />
                  <span className="truncate">{b}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Price */}
      <div className="flex flex-col gap-3">
        <SectionTitle title="Price" showRemove={isPriceApplied} onRemove={clearPrice} />

        <div className="px-2 text-xs text-gray-500">
          Range:{" "}
          {prices.length ? `$${minAvailable.toFixed(0)} – $${maxAvailable.toFixed(0)}` : "—"}
        </div>

        <div className="grid grid-cols-2 gap-2 px-2">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">Min</label>
            <input
              inputMode="numeric"
              value={minInput}
              onChange={(e) => setMinInput(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder={prices.length ? String(Math.floor(minAvailable)) : ""}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black/10"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">Max</label>
            <input
              inputMode="numeric"
              value={maxInput}
              onChange={(e) => setMaxInput(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder={prices.length ? String(Math.ceil(maxAvailable)) : ""}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black/10"
            />
          </div>
        </div>

        {prices.length > 0 && (
          <div className="flex flex-wrap gap-2 px-2">
            <button
              type="button"
              onClick={() => setQuickRange(null, null)}
              className="px-3 py-1.5 rounded-xl border border-black/10 bg-white text-sm hover:border-black/30 transition"
            >
              Any
            </button>
            <button
              type="button"
              onClick={() => setQuickRange(0, 50)}
              className="px-3 py-1.5 rounded-xl border border-black/10 bg-white text-sm hover:border-black/30 transition"
            >
              Under $50
            </button>
            <button
              type="button"
              onClick={() => setQuickRange(50, 100)}
              className="px-3 py-1.5 rounded-xl border border-black/10 bg-white text-sm hover:border-black/30 transition"
            >
              $50–$100
            </button>
            <button
              type="button"
              onClick={() => setQuickRange(100, null)}
              className="px-3 py-1.5 rounded-xl border border-black/10 bg-white text-sm hover:border-black/30 transition"
            >
              $100+
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
