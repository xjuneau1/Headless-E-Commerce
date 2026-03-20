"use client";

import { useEffect, useMemo, useState } from "react";
import { FaTimes } from "react-icons/fa";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";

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

function getBrandName(p: any): string | null {
  const name = p?.brand?.name ?? null;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function niceStep(range: number) {
  
  if (range <= 200) return 25;
  if (range <= 500) return 50;
  if (range <= 1500) return 100;
  if (range <= 5000) return 500;
  if (range <= 15000) return 1000;
  if (range <= 50000) return 5000;
  return 10000;
}

function roundDown(n: number, step: number) {
  return Math.floor(n / step) * step;
}

function roundUp(n: number, step: number) {
  return Math.ceil(n / step) * step;
}

function fmtMoney(n: number) {
  return `$${Math.round(n).toLocaleString()}`;
}

function RemovePill({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="
        rounded-full border border-[#1E3A5F]/20 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em]
        text-[#1E3A5F] hover:border-[#1E3A5F]/40 hover:bg-[#1E3A5F]/8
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
      <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">{title}</h4>
      {showRemove ? <RemovePill onClick={onRemove} /> : <div className="w-[66px]" />}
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
  mobileOpen = false,
  onCloseMobile,
}: {
  categories: CategoryNode[];
  products?: StorefrontProduct[];
  showByCategory: (id: number | null) => void;
  onChangeBrands: (brands: string[]) => void;
  onChangePrice: (range: { min: number | null; max: number | null }) => void;
  onChangeRating: (minStars: number | null) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const safeProducts = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products]
  );

  const [activeCategory, setActiveCategory] = useState<number | null>(null);

  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);

  const prices = useMemo(() => {
    return safeProducts
      .map(getPriceRange)
      .filter((r): r is { min: number; max: number } => !!r)
      .flatMap((r) => [r.min, r.max]);
  }, [safeProducts]);

  const minAvailable = useMemo(() => (prices.length ? Math.min(...prices) : 0), [prices]);
  const maxAvailable = useMemo(() => (prices.length ? Math.max(...prices) : 0), [prices]);

  const [minInput, setMinInput] = useState<string>("");
  const [maxInput, setMaxInput] = useState<string>("");

  const pricePills = useMemo(() => {
    if (!prices.length) return [];

    const min = minAvailable;
    const max = maxAvailable;
    const range = Math.max(0, max - min);

    
    const step = niceStep(range);

    const start = roundDown(min, step);
    const end = roundUp(max, step);

    
    const interiorBuckets = 3;
    const width = Math.max(step, Math.ceil((end - start) / interiorBuckets / step) * step);

    const cuts: number[] = [];
    let cursor = start;

    
    for (let i = 0; i <= interiorBuckets; i++) {
      cuts.push(cursor);
      cursor += width;
    }

    
    if (cuts[cuts.length - 1] < end) cuts[cuts.length - 1] = end;

    const underMax = cuts[1]; 
    const mid1Min = cuts[1];
    const mid1Max = cuts[2];
    const mid2Min = cuts[2];
    const mid2Max = cuts[3];
    const overMin = cuts[3]; 

    const pills = [
      { label: "Any", min: null as number | null, max: null as number | null },
      { label: `Under ${fmtMoney(underMax)}`, min: null, max: underMax },
      { label: `${fmtMoney(mid1Min)}–${fmtMoney(mid1Max)}`, min: mid1Min, max: mid1Max },
      { label: `${fmtMoney(mid2Min)}–${fmtMoney(mid2Max)}`, min: mid2Min, max: mid2Max },
      { label: `${fmtMoney(overMin)}+`, min: overMin, max: null },
    ];

    
    const dedup = new Map<string, { label: string; min: number | null; max: number | null }>();
    for (const p of pills) dedup.set(p.label, p);

    return Array.from(dedup.values());
  }, [prices.length, minAvailable, maxAvailable]);

  const brands = useMemo(() => {
    const set = new Set<string>();
    for (const p of safeProducts as any[]) {
      const b = getBrandName(p);
      if (b) set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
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
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile?.();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);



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
  };

  
  const clearCategory = () => {
    setActiveCategory(null);
    showByCategory(null);
  };

  const clearBrands = () => setSelectedBrands([]);

  const clearPrice = () => {
    setMinInput("");
    setMaxInput("");
  };


  const setQuickRange = (min: number | null, max: number | null) => {
    setMinInput(min == null ? "" : String(min));
    setMaxInput(max == null ? "" : String(max));
  };

  const isCategoryApplied = activeCategory !== null;
  const isBrandApplied = selectedBrands.length > 0;
  const isPriceApplied = minInput.trim() !== "" || maxInput.trim() !== "";

  const filterSections = (
    <>
      {!mobileOpen && (
        <div className="flex items-center justify-between px-2 pt-4">
          <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#1E3A5F]">Filters</h3>
          <button
            type="button"
            onClick={clearAll}
            className="rounded-full border border-[#1E3A5F]/20 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/40 hover:bg-[#1E3A5F]/8"
          >
            Clear All
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <SectionTitle title="Categories" showRemove={isCategoryApplied} onRemove={clearCategory} />

        <div className="flex flex-col gap-2">
          {categories.map((category) => {
            const isActive = activeCategory === category.entityId;
            const name = category.name;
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
                  px-4 py-2 rounded-full transition-all duration-200 border hover:cursor-pointer
                  ${isActive
                      ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/10 text-[#1E3A5F]"
                      : "bg-white/80 text-gray-800 border-[#1E3A5F]/12 hover:border-[#1E3A5F]/35 hover:bg-white"
                    }
                `}
                >
                  <span className="relative z-10 flex items-center justify-between">
                    <span className="font-medium truncate">{category.name}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${isActive ? "bg-[#1E3A5F]" : "bg-gray-500"
                        }`}
                    />
                  </span>
                </button>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle title="Brand" showRemove={isBrandApplied} onRemove={clearBrands} />

        {brands.length === 0 ? (
          <div className="px-2 text-sm text-gray-500">No brands available.</div>
        ) : (
          <div className="flex flex-col gap-2 px-2 md:max-h-[220px] md:overflow-auto md:pr-1">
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
                    className="h-4 w-4 rounded border-[#1E3A5F]/30 text-[#1E3A5F] focus:ring-[#1E3A5F]/30"
                  />
                  <span className="truncate">{b}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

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
              className="w-full rounded-xl border border-[#1E3A5F]/15 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">Max</label>
            <input
              inputMode="numeric"
              value={maxInput}
              onChange={(e) => setMaxInput(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder={prices.length ? String(Math.ceil(maxAvailable)) : ""}
              className="w-full rounded-xl border border-[#1E3A5F]/15 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>
        </div>

        {prices.length > 0 && (
          <div className="flex flex-wrap gap-2 px-2">
            {pricePills.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setQuickRange(p.min, p.max)}
                className="rounded-full border border-[#1E3A5F]/15 bg-white/80 px-3 py-1.5 text-sm text-gray-700 transition hover:border-[#1E3A5F]/35 hover:bg-white"
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      <div
        className="
          relative hidden w-full md:flex md:w-1/6 md:self-start md:sticky md:top-44
          md:max-h-[calc(100vh-11rem)] md:overflow-y-auto
          border-b border-black/10 bg-white/75 p-4 md:border-b-0 md:border-r md:border-r-black/10
          flex-col gap-6
        "
      >
        {filterSections}
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-[130] bg-[#EEF2F6] md:hidden">
          <div className="flex h-full w-full flex-col bg-[#EEF2F6]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/10 bg-white/95 px-5 py-4 backdrop-blur-sm">
              <h3 className="text-lg font-bold text-[#1E3A5F]">Filters</h3>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-full border border-[#1E3A5F]/20 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => onCloseMobile?.()}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#1E3A5F]/15 bg-white text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                  aria-label="Close filters"
                >
                  <FaTimes className="text-base" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              <div className="flex flex-col gap-6">
                {filterSections}
              </div>
            </div>

            <div className="border-t border-black/10 bg-white/95 px-4 py-4 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => onCloseMobile?.()}
                className="w-full rounded-xl border border-[#1E3A5F] bg-[#1E3A5F] px-5 py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-[#162E4B]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
