"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FaChevronDown, FaChevronRight, FaTimes } from "react-icons/fa";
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

function getProductOptionEdges(product: any): any[] {
  return ((product?.productOptions?.edges ?? product?.options?.edges ?? []) as any[]);
}

function collectOptionNodeValues(node: any): string[] {
  const byNormalized = new Map<string, string>();
  const directEdges = [
    ...((node?.values?.edges ?? []) as any[]),
    ...((node?.optionValues?.edges ?? []) as any[]),
  ];

  for (const edge of directEdges) {
    const label = String(edge?.node?.label ?? "").trim();
    if (!label) continue;

    const normalized = normalizeOptionValue(label);
    if (!byNormalized.has(normalized)) byNormalized.set(normalized, label);
  }

  return Array.from(byNormalized.values());
}

function normalizeOptionValue(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function areStringArraysEqual(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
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

type FlatCategoryNode = CategoryNode & { depth: number; branchIds: number[] };

function collectCategoryBranchIds(node: CategoryNode): number[] {
  const ids = new Set<number>();

  const visit = (current: CategoryNode) => {
    if (typeof current?.entityId === "number") ids.add(current.entityId);
    for (const child of current.children ?? []) {
      visit(child);
    }
  };

  visit(node);
  return Array.from(ids);
}

function flattenCategoryTree(nodes: CategoryNode[] = [], depth = 0): FlatCategoryNode[] {
  return nodes.flatMap((node) => [
    { ...node, depth, branchIds: collectCategoryBranchIds(node) },
    ...flattenCategoryTree(node.children ?? [], depth + 1),
  ]);
}

function SectionTitle({
  title,
}: {
  title: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">{title}</h4>
      <div className="w-[66px]" />
    </div>
  );
}


export default function FilterBar({
  categories,
  products = [],
  activeCategoryIds: syncedCategoryIds = [],
  selectedBrands: syncedSelectedBrands = [],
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
  activeCategoryIds?: number[];
  selectedBrands?: string[];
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
  const [expandedParentIds, setExpandedParentIds] = useState<number[]>([]);
  const [tabletAnchor, setTabletAnchor] = useState<Element | null>(null);
  const [isMobileDrawerMounted, setIsMobileDrawerMounted] = useState(false);
  const [isMobileDrawerVisible, setIsMobileDrawerVisible] = useState(false);

  const [selectedBrands, setSelectedBrands] = useState<string[]>(() =>
    Array.isArray(syncedSelectedBrands) ? syncedSelectedBrands.filter(Boolean) : []
  );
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
        const optionEdges = getProductOptionEdges(product);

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

  const activeCategoryOptionGroups = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; values: string[] }>();

    for (const categoryId of activeCategories) {
      for (const group of categoryOptionGroupsById.get(categoryId) ?? []) {
        if (!groups.has(group.key)) groups.set(group.key, group);
      }
    }

    return Array.from(groups.values()).sort((a, b) => a.label.localeCompare(b.label));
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

  const flatCategories = useMemo(
    () => flattenCategoryTree(categories).filter((category) => String(category.name ?? "").trim().toLowerCase() !== "shop all"),
    [categories]
  );

  const topLevelCategories = useMemo(
    () => categories
      .filter((category) => String(category.name ?? "").trim().toLowerCase() !== "shop all")
      .map((category) => ({
        ...category,
        depth: 0,
        branchIds: collectCategoryBranchIds(category),
      })),
    [categories]
  );

  useEffect(() => {
    const nextIds = Array.isArray(syncedCategoryIds)
      ? syncedCategoryIds.filter((id): id is number => Number.isFinite(id))
      : [];

    setActiveCategories(nextIds);
    setExpandedParentIds(
      topLevelCategories
        .filter(
          (category) =>
            (category.children?.length ?? 0) > 0 && nextIds.some((id) => category.branchIds.includes(id))
        )
        .map((category) => category.entityId)
    );
  }, [syncedCategoryIds, topLevelCategories]);

  const categoryImageById = useMemo(() => {
    const map = new Map<number, string>();

    for (const category of flatCategories) {
      const firstProductWithImage = safeProducts.find(
        (p) => productHasCategory(p, category.entityId) && !!getProductPreviewImageUrl(p)
      );

      if (!firstProductWithImage) continue;
      const imageUrl = getProductPreviewImageUrl(firstProductWithImage);
      if (imageUrl) map.set(category.entityId, imageUrl);
    }

    return map;
  }, [flatCategories, safeProducts]);

  const normalizedSyncedSelectedBrands = useMemo(
    () => (Array.isArray(syncedSelectedBrands) ? syncedSelectedBrands.filter(Boolean) : []),
    [syncedSelectedBrands]
  );

  useEffect(() => {
    setSelectedBrands((prev) =>
      areStringArraysEqual(prev, normalizedSyncedSelectedBrands)
        ? prev
        : normalizedSyncedSelectedBrands
    );
  }, [normalizedSyncedSelectedBrands]);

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
    if (mobileOpen) {
      setIsMobileDrawerMounted(true);
      setIsMobileDrawerVisible(false);

      let timer: number | undefined;
      const frame = window.requestAnimationFrame(() => {
        timer = window.setTimeout(() => setIsMobileDrawerVisible(true), 20);
      });

      return () => {
        window.cancelAnimationFrame(frame);
        if (timer) window.clearTimeout(timer);
      };
    }

    setIsMobileDrawerVisible(false);
    const timeout = window.setTimeout(() => setIsMobileDrawerMounted(false), 280);
    return () => window.clearTimeout(timeout);
  }, [mobileOpen]);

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

  const toggleCategoryBranch = (branchIds: number[]) => {
    const isFullyActive = branchIds.every((id) => activeCategories.includes(id));
    const next = isFullyActive
      ? activeCategories.filter((id) => !branchIds.includes(id))
      : Array.from(new Set([...activeCategories, ...branchIds]));

    setActiveCategories(next);
    showByCategory(next);
  };

  const toggleParentExpansion = (parentId: number) => {
    setExpandedParentIds((prev) =>
      prev.includes(parentId) ? prev.filter((id) => id !== parentId) : [...prev, parentId]
    );
  };

  const filterSections = (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-4">
        <section className="p-2">
          <SectionTitle title="Categories" />

          <div className="mt-3 grid gap-2">
            {topLevelCategories.map((parent) => {
              const categoryImage = categoryImageById.get(parent.entityId) ?? null;
              const hasChildren = Array.isArray(parent.children) && parent.children.length > 0;
              const isExpanded = expandedParentIds.includes(parent.entityId);
              const isActive = parent.branchIds.some((id) => activeCategories.includes(id));
              const children = flattenCategoryTree(parent.children ?? [], 1);

              return (
                <div key={parent.entityId} className="flex flex-col gap-2">
                  <button
                    key={parent.entityId}
                    type="button"
                    onClick={() => {
                      if (hasChildren) {
                        toggleParentExpansion(parent.entityId);
                        return;
                      }

                      toggleCategoryBranch(parent.branchIds);
                    }}
                    className={`group flex min-h-[76px] items-center gap-3 px-3 py-3 text-left transition hover:cursor-pointer ${
                      isActive
                        ? "bg-[#1E3A5F] text-white shadow-sm"
                        : "bg-white text-gray-800 shadow-sm hover:bg-[#EEF4FB]"
                    }`}
                  >
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden ${
                        isActive ? "bg-white/15" : "bg-[#EEF4F9]"
                      }`}
                    >
                      {categoryImage ? (
                        <Image
                          src={categoryImage}
                          alt={`${parent.name} preview`}
                          width={44}
                          height={44}
                          className="h-11 w-11 object-cover"
                        />
                      ) : (
                        <span className={`text-xs font-semibold ${isActive ? "text-white" : "text-[#1E3A5F]"}`}>
                          {String(parent.name ?? "").slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{parent.name}</span>
                      
                    </span>

                    {hasChildren ? (
                      isExpanded ? <FaChevronDown className="shrink-0 text-xs" /> : <FaChevronRight className="shrink-0 text-xs" />
                    ) : null}
                  </button>

                  {hasChildren && isExpanded ? (
                    <div className="ml-2 flex flex-col gap-2 border-l border-[#1E3A5F]/10 pl-3">

                      <div className="grid gap-2">
                        {children.map((child) => {
                          const childIsActive = child.branchIds.some((id) => activeCategories.includes(id));

                          return (
                            <button
                              key={child.entityId}
                              type="button"
                              onClick={() => toggleCategoryBranch(child.branchIds)}
                              className={`px-3 py-2 text-left text-sm transition hover:cursor-pointer ${
                                childIsActive
                                  ? "bg-[#1E3A5F] text-white shadow-sm"
                                  : "bg-white text-gray-800 shadow-sm hover:bg-[#EEF4FB]"
                              }`}
                              style={{ paddingLeft: `${12 + (child.depth - 1) * 12}px` }}
                            >
                              {child.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {hasCategoryOptionGroups ? (
            <div className="mt-4 border-t border-[#1E3A5F]/10 pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h5 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500">
                  Options
                </h5>
                {isCategoryOptionsApplied ? (
                  <button
                    type="button"
                    onClick={clearCategoryOptions}
                    className="bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:bg-[#EEF4FB]"
                  >
                    Clear
                  </button>
                ) : null}
              </div>

              <div className="grid max-h-[220px] gap-2 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-1">
                {activeCategoryOptionGroups.map((group) => (
                  <div key={group.key} className="flex flex-col gap-1.5 px-3 py-2">
                    <h6 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                      {group.label}
                    </h6>
                    <div className="flex flex-wrap gap-1.5">
                      {group.values.map((value) => {
                        const checked = (selectedCategoryOptions[group.key] ?? []).includes(value);
                        return (
                          <button
                            key={`${group.key}-${value}`}
                            type="button"
                            onClick={() => toggleCategoryOptionValue(group.key, value)}
                            className={`px-2.5 py-1 text-[11px] font-semibold transition hover:cursor-pointer ${
                              checked
                                ? "bg-[#1E3A5F] text-white shadow-sm"
                                : "bg-[#F4F8FC] text-[#1E3A5F] hover:bg-[#E7F0F9]"
                            }`}
                          >
                            {value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <div className="grid grid-cols-1 gap-3">
          <section className="flex w-full flex-col p-4">
            <SectionTitle title="Brands" />

            {brands.length === 0 ? (
              <div className="mt-3 text-sm text-gray-500">No brands available.</div>
            ) : (
              <div className="mt-3 flex w-full flex-wrap gap-2">
                {brands.map((b) => {
                  const checked = selectedBrands.includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => toggleBrand(b)}
                      className={`px-4 py-2 text-sm font-semibold transition hover:cursor-pointer ${
                        checked
                          ? "bg-[#1E3A5F] text-white shadow-sm"
                          : "bg-white text-[#1E3A5F] shadow-sm hover:bg-[#EEF4FB]"
                      }`}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="flex w-full flex-col p-4">
            <SectionTitle title="Price" />

            <div className="mt-3 text-xs text-gray-500">
              Range: {prices.length ? `$${minAvailable.toFixed(0)} – $${maxAvailable.toFixed(0)}` : "—"}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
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

            {prices.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {pricePills.map((p) => {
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
                      className={`px-3 py-2 text-sm font-semibold transition hover:cursor-pointer ${
                        isActive
                          ? "bg-[#1E3A5F] text-white shadow-sm"
                          : "bg-white text-[#1E3A5F] shadow-sm hover:bg-[#EEF4FB]"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </section>
        </div>
      </div>
      {!mobileOpen && !tabletOpen && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={clearAll}
            className="bg-white/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:bg-[#EEF4FB]"
          >
            Clear All
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="hidden w-full lg:block lg:pr-3 xl:pr-5 2xl:pr-6">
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

      {isMobileDrawerMounted && (
        <div className="fixed inset-0 z-[130] md:hidden">
          <div
            className={`absolute inset-0 bg-[#08111C]/35 backdrop-blur-[2px] transition-opacity duration-300 ${
              isMobileDrawerVisible ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => onCloseMobile?.()}
            aria-hidden="true"
          />

          <div
            className={`absolute inset-y-0 right-0 flex h-full w-[88vw] max-w-[380px] flex-col border-l border-[#1E3A5F]/10 bg-[#EEF2F6] shadow-[-18px_0_40px_rgba(8,17,28,0.18)] transition-transform duration-300 ease-out ${
              isMobileDrawerVisible ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/10 bg-white/95 px-4 py-4 backdrop-blur-sm">
              <div>
                <h3 className="text-base font-bold text-[#1E3A5F]">Filters</h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-md border border-[#1E3A5F]/20 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => onCloseMobile?.()}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#1E3A5F]/15 bg-white text-[#1E3A5F] shadow-sm transition hover:cursor-pointer hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8"
                  aria-label="Close filters"
                >
                  <FaTimes className="text-sm" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-4">
              <div className="flex flex-col gap-4">
                {filterSections}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
