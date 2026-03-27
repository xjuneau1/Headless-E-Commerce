"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FaTimes } from "react-icons/fa";
import Image from "next/image";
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

function normalizeLabelKey(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function productHasCategory(p: StorefrontProduct, categoryId: number | null): boolean {
  if (categoryId == null) return true;
  const edges = p.categories?.edges ?? [];
  return edges.some((e) => e?.node?.entityId === categoryId);
}

function getProductPreviewImageUrl(p: StorefrontProduct): string | null {
  const direct = String(p.defaultImage?.url ?? "").trim();
  if (direct) return direct;

  const firstEdgeUrl = String(p.images?.edges?.[0]?.node?.url ?? "").trim();
  if (firstEdgeUrl) return firstEdgeUrl;

  return null;
}

function collectOptionNodeValues(node: any): string[] {
  const values: string[] = [];
  const directEdges = node?.values?.edges ?? node?.optionValues?.edges ?? [];
  for (const edge of directEdges) {
    const label = String(edge?.node?.label ?? "").trim();
    if (label) values.push(label);
  }
  return values;
}

function normalizeOptionValue(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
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

function SectionTitle({
  title,
}: {
  title: string;
}) {
  return (
    <div className="flex items-center justify-between px-2">
      <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">{title}</h4>
      <div className="w-[66px]" />
    </div>
  );
}


export default function FilterBar({
  categories,
  products = [],
  showByCategory,
  onChangeBrands,
  onChangeCategoryOptionValues,
  onChangePrice,
  onChangeRating,
  mobileOpen = false,
  tabletOpen = false,
  onCloseMobile,
  onCloseTablet,
}: {
  categories: CategoryNode[];
  products?: StorefrontProduct[];
  showByCategory: (ids: number[]) => void;
  onChangeBrands: (brands: string[]) => void;
  onChangeCategoryOptionValues: (selected: Record<string, string[]>) => void;
  onChangePrice: (range: { min: number | null; max: number | null }) => void;
  onChangeRating: (minStars: number | null) => void;
  mobileOpen?: boolean;
  tabletOpen?: boolean;
  onCloseMobile?: () => void;
  onCloseTablet?: () => void;
}) {
  const safeProducts = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products]
  );

  const [activeCategories, setActiveCategories] = useState<number[]>([]);
  const [tabletAnchor, setTabletAnchor] = useState<Element | null>(null);

  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedCategoryOptions, setSelectedCategoryOptions] = useState<Record<string, string[]>>({});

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

  const categoryOptionGroupsById = useMemo(() => {
    const map = new Map<number, { key: string; label: string; values: string[] }[]>();

    for (const categoryId of activeCategories) {
      const groups = new Map<string, { key: string; label: string; values: Set<string> }>();
      const categoryProducts = safeProducts.filter((p) => productHasCategory(p, categoryId));

      for (const product of categoryProducts as any[]) {
        const optionEdges = (product?.options?.edges ?? product?.productOptions?.edges ?? []) as any[];

        for (const edge of optionEdges) {
          const node = edge?.node;
          const displayName = String(node?.displayName ?? "").trim();
          if (!displayName) continue;

          const key = normalizeLabelKey(displayName);
          if (!key) continue;

          const existing = groups.get(key) ?? { key, label: displayName, values: new Set<string>() };
          for (const value of collectOptionNodeValues(node)) {
            existing.values.add(value);
          }
          if (!groups.has(key)) groups.set(key, existing);
        }

        const variantEdges = (product?.variants?.edges ?? []) as any[];
        for (const variantEdge of variantEdges) {
          const variantOptionEdges = (variantEdge?.node?.options?.edges ?? []) as any[];
          for (const optionEdge of variantOptionEdges) {
            const node = optionEdge?.node;
            const displayName = String(node?.displayName ?? "").trim();
            if (!displayName) continue;

            const key = normalizeLabelKey(displayName);
            if (!key) continue;

            const existing = groups.get(key) ?? { key, label: displayName, values: new Set<string>() };
            for (const value of collectOptionNodeValues(node)) {
              existing.values.add(value);
            }
            if (!groups.has(key)) groups.set(key, existing);
          }
        }
      }

      const normalizedGroups = Array.from(groups.values())
        .map((g) => {
          const byNormalized = new Map<string, string>();
          for (const value of g.values) {
            const normalized = normalizeOptionValue(value);
            if (!normalized) continue;
            if (!byNormalized.has(normalized)) byNormalized.set(normalized, value.trim());
          }

          return {
            key: g.key,
            label: g.label,
            values: Array.from(byNormalized.values()).sort((a, b) => a.localeCompare(b)),
          };
        })
        .filter((g) => g.values.length > 0)
        .sort((a, b) => a.label.localeCompare(b.label));

      map.set(categoryId, normalizedGroups);
    }

    return map;
  }, [activeCategories, safeProducts]);

  const hasCategoryOptionGroups = useMemo(() => {
    for (const categoryId of activeCategories) {
      if ((categoryOptionGroupsById.get(categoryId) ?? []).length > 0) return true;
    }
    return false;
  }, [activeCategories, categoryOptionGroupsById]);

  useEffect(() => {
    setSelectedCategoryOptions((prev) => {
      const allowedKeys = new Set<string>();
      for (const categoryId of activeCategories) {
        const groups = categoryOptionGroupsById.get(categoryId) ?? [];
        for (const group of groups) allowedKeys.add(group.key);
      }

      const next: Record<string, string[]> = {};
      let changed = false;

      for (const [key, values] of Object.entries(prev)) {
        if (!allowedKeys.has(key)) {
          changed = true;
          continue;
        }

        next[key] = values;
      }

      return changed ? next : prev;
    });
  }, [activeCategories, categoryOptionGroupsById]);

  const categoryImageById = useMemo(() => {
    const map = new Map<number, string>();

    for (const category of categories) {
      const firstProductWithImage = safeProducts.find(
        (p) => productHasCategory(p, category.entityId) && !!getProductPreviewImageUrl(p)
      );

      if (!firstProductWithImage) continue;
      const imageUrl = getProductPreviewImageUrl(firstProductWithImage);
      if (imageUrl) map.set(category.entityId, imageUrl);
    }

    return map;
  }, [categories, safeProducts]);



  useEffect(() => {
    onChangeBrands(selectedBrands);
  }, [selectedBrands, onChangeBrands]);

  useEffect(() => {
    onChangeCategoryOptionValues(selectedCategoryOptions);
  }, [selectedCategoryOptions, onChangeCategoryOptionValues]);

  useEffect(() => {
    const min = minInput.trim() === "" ? null : Number(minInput);
    const max = maxInput.trim() === "" ? null : Number(maxInput);

    onChangePrice({
      min: Number.isFinite(min as any) ? (min as number) : null,
      max: Number.isFinite(max as any) ? (max as number) : null,
    });
  }, [minInput, maxInput, onChangePrice]);

  useEffect(() => {
    setTabletAnchor(document.getElementById("tablet-filter-dropdown-anchor"));
  }, []);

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
    setActiveCategories([]);
    showByCategory([]);
    setSelectedCategoryOptions({});
    setSelectedBrands([]);
    setMinInput("");
    setMaxInput("");
  };

  
  const clearPrice = () => {
    setMinInput("");
    setMaxInput("");
  };


  const setQuickRange = (min: number | null, max: number | null) => {
    setMinInput(min == null ? "" : String(min));
    setMaxInput(max == null ? "" : String(max));
  };

  const isCategoryOptionsApplied = Object.values(selectedCategoryOptions).some((values) => values.length > 0);

  const toggleCategoryOptionValue = (optionKey: string, value: string) => {
    setSelectedCategoryOptions((prev) => {
      const current = prev[optionKey] ?? [];
      const nextValues = current.includes(value)
        ? current.filter((x) => x !== value)
        : [...current, value];

      const next = { ...prev };
      if (nextValues.length === 0) delete next[optionKey];
      else next[optionKey] = nextValues;
      return next;
    });
  };

  const clearCategoryOptions = () => setSelectedCategoryOptions({});

  const filterSections = (
    <>
      {!mobileOpen && !tabletOpen && (
        <div className="flex items-center justify-between px-2 pt-4">
          <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#1E3A5F]">Filters</h3>
          <button
            type="button"
            onClick={clearAll}
            className="rounded-md border border-[#1E3A5F]/20 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/40 hover:bg-[#1E3A5F]/8"
          >
            Clear All
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <SectionTitle title="Categories" />

        <div className="flex flex-col gap-2">
          {categories.map((category) => {
            const isActive = activeCategories.includes(category.entityId);
            const name = category.name;
            const categoryImage = categoryImageById.get(category.entityId) ?? null;
            const categoryOptionGroups = categoryOptionGroupsById.get(category.entityId) ?? [];
            return (
              <div key={category.entityId}>
                {name !== "Shop All" && <button
                  key={category.entityId}
                  onClick={() => {
                    if (isActive) {
                      const next = activeCategories.filter((id) => id !== category.entityId);
                      setActiveCategories(next);
                      showByCategory(next);
                    } else {
                      const next = [...activeCategories, category.entityId];
                      setActiveCategories(next);
                      showByCategory(next);
                    }
                  }}
                  type="button"
                  className={`
                  relative group w-full text-left
                  px-4 py-2 rounded-md transition-all duration-200 border hover:cursor-pointer
                  ${isActive
                      ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/10 text-[#1E3A5F]"
                      : "bg-white/80 text-gray-800 border-[#1E3A5F]/12 hover:border-[#1E3A5F]/35 hover:bg-white"
                    }
                `}
                >
                  <span className="relative z-10 flex items-center">
                    <span className="mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden bg-transparent">
                      {categoryImage ? (
                        <Image
                          src={categoryImage}
                          alt={`${category.name} preview`}
                          width={40}
                          height={40}
                          className="h-10 w-10 object-cover"
                        />
                      ) : (
                        <span
                          className={`h-2 w-2 rounded-full ${isActive ? "bg-[#1E3A5F]" : "bg-gray-500"}`}
                        />
                      )}
                    </span>
                    <span className="font-medium truncate">{category.name}</span>
                  </span>
                </button>}

                {isActive && categoryOptionGroups.length > 0 && (
                  <div className="mt-2 ml-5 rounded-md border border-[#1E3A5F]/12 bg-[#F8FAFD] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h5 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                        Filter by Options
                      </h5>
                      {isCategoryOptionsApplied && hasCategoryOptionGroups ? (
                        <button
                          type="button"
                          onClick={clearCategoryOptions}
                          className="rounded-md border border-[#1E3A5F]/20 bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                        >
                          Clear
                        </button>
                      ) : null}
                    </div>

                    <div className="flex max-h-[260px] flex-col gap-3 overflow-y-auto pr-1">
                      {categoryOptionGroups.map((group) => (
                        <div key={group.key} className="flex flex-col gap-2">
                          <h6 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                            {group.label}
                          </h6>
                          <div className="flex flex-col gap-1.5">
                            {group.values.map((value) => {
                              const checked = (selectedCategoryOptions[group.key] ?? []).includes(value);
                              return (
                                <label
                                  key={`${group.key}-${value}`}
                                  className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer select-none"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleCategoryOptionValue(group.key, value)}
                                    className="h-4 w-4 rounded border-[#1E3A5F]/30 text-[#1E3A5F] focus:ring-[#1E3A5F]/30"
                                  />
                                  <span className="truncate">{value}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle title="Brand" />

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
        <SectionTitle title="Price" />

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
              (() => {
                const isActive =
                  (p.min == null ? minInput.trim() === "" : minInput.trim() === String(p.min)) &&
                  (p.max == null ? maxInput.trim() === "" : maxInput.trim() === String(p.max));

                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      if (isActive) clearPrice();
                      else setQuickRange(p.min, p.max);
                    }}
                    className={`rounded-md border px-3 py-1.5 text-sm transition hover:cursor-pointer ${
                      isActive
                        ? "border-[#1E3A5F]/40 bg-[#1E3A5F]/10 text-[#1E3A5F]"
                        : "border-[#1E3A5F]/15 bg-white/80 text-gray-700 hover:border-[#1E3A5F]/35 hover:bg-white"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })()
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
          relative hidden w-full min-[1201px]:flex min-[1201px]:w-1/6 min-[1201px]:self-start min-[1201px]:sticky min-[1201px]:top-44
          min-[1201px]:max-h-[calc(100vh-11rem)] min-[1201px]:overflow-y-auto
          border-b border-black/10 bg-white/75 p-4 md:border-b-0 md:border-r md:border-r-black/10
          flex-col gap-6
        "
      >
        {filterSections}
      </div>

      {tabletOpen && tabletAnchor && createPortal(
        <div className="bg-white shadow-xl border-b border-[#1E3A5F]/10">
          <div className="flex items-center justify-between border-b border-[#1E3A5F]/10 bg-white px-5 py-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#1E3A5F]">Filters</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearAll}
                className="rounded-md border border-[#1E3A5F]/20 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/40 hover:bg-[#1E3A5F]/8"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => onCloseTablet?.()}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                aria-label="Close filters"
              >
                <FaTimes className="text-sm" />
              </button>
            </div>
          </div>
          <div className="max-h-[65vh] overflow-y-auto px-5 py-4">
            <div className="flex flex-row flex-wrap gap-x-10 gap-y-6 items-start">
              {filterSections}
            </div>
          </div>
        </div>,
        tabletAnchor
      )}

      {mobileOpen && (
        <div className="fixed inset-0 z-[130] bg-[#EEF2F6] md:hidden">
          <div className="flex h-full w-full flex-col bg-[#EEF2F6]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/10 bg-white/95 px-5 py-4 backdrop-blur-sm">
              <h3 className="text-lg font-bold text-[#1E3A5F]">Filters</h3>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-md border border-[#1E3A5F]/20 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => onCloseMobile?.()}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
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
