"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addToCart } from "@/app/lib/cartClient";

export type OptionGroup = {
  optionId: number;
  name: string;
  isRequired: boolean;
  values: { valueId: number; label: string }[];
};

function buildVariantLabel(
  optionGroups: OptionGroup[],
  selectedOptions: Record<number, number>
) {
  const parts: string[] = [];
  for (const g of optionGroups) {
    const selectedValueId = selectedOptions[g.optionId];
    if (!selectedValueId) continue;
    const v = g.values.find((x) => x.valueId === selectedValueId);
    if (v) parts.push(`${g.name}: ${v.label}`);
  }
  return parts.join(" / ");
}

export type VariantChoice = {
  variantId: number;
  label: string;
  sku?: string;
};

function isVariantPurchasable(variant: any): boolean {
  if (typeof variant?.isPurchasable === "boolean") {
    return variant.isPurchasable;
  }

  if (typeof variant?.inventory?.isInStock === "boolean") {
    return variant.inventory.isInStock;
  }

  const availableToSell = Number(variant?.inventory?.aggregated?.availableToSell);
  if (Number.isFinite(availableToSell)) {
    return availableToSell > 0;
  }

  // If no availability signal is present, keep the variant selectable.
  return true;
}

function buildVariantChoiceLabel(variant: any): string {
  const optionEdges = variant?.options?.edges ?? [];
  const parts = optionEdges
    .map((edge: any) => {
      const opt = edge?.node;
      const name = String(opt?.displayName ?? "").trim();
      const valueLabel = String(
        opt?.values?.edges?.[0]?.node?.label ?? ""
      ).trim();

      if (!name || !valueLabel) return null;
      return `${name}: ${valueLabel}`;
    })
    .filter(Boolean) as string[];

  if (parts.length > 0) return parts.join(" / ");

  const sku = String(variant?.sku ?? "").trim();
  if (sku) return sku;

  const vId = Number(variant?.entityId);
  return Number.isFinite(vId) ? `Variant ${vId}` : "Variant";
}

export function useProductPurchase(args: {
  productId: number;
  productDetail: any | null; // expects same shape you use in modal (options/variants/prices/images)
}) {
  const { productId, productDetail } = args;

  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>(
    {}
  );
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);

  const handleSelectChange = (optionEntityId: number, valueEntityId: number) => {
    setSelectedOptions((prev) => ({ ...prev, [optionEntityId]: valueEntityId }));
  };

  const optionGroups = useMemo<OptionGroup[]>(() => {
    const edges = productDetail?.options?.edges ?? [];

    return edges
      .map((e: any) => e?.node)
      .filter(Boolean)
      .map((opt: any) => ({
        optionId: Number(opt.entityId),
        name: String(opt.displayName ?? ""),
        isRequired: !!opt.isRequired,
        values: (opt.values?.edges ?? [])
          .map((ve: any) => ve?.node)
          .filter(Boolean)
          .map((v: any) => ({
            valueId: Number(v.entityId),
            label: String(v.label ?? ""),
          })),
      }))
      .filter(
        (g: OptionGroup) =>
          Number.isFinite(g.optionId) && !!g.name && g.values.length > 0
      );
  }, [productDetail]);

  const hasOptions = optionGroups.length > 0;

  const variantList = useMemo<any[]>(() => {
    const v = productDetail?.variants;
    if (Array.isArray(v)) return v;
    if (v?.edges) return (v.edges ?? []).map((e: any) => e?.node).filter(Boolean);
    return [];
  }, [productDetail]);

  const variantChoices = useMemo<VariantChoice[]>(() => {
    return variantList
      .map((variant: any) => {
        const variantId = Number(variant?.entityId);
        if (!Number.isFinite(variantId)) return null;
        if (!isVariantPurchasable(variant)) return null;

        return {
          variantId,
          label: buildVariantChoiceLabel(variant),
          sku: variant?.sku ? String(variant.sku) : undefined,
        };
      })
      .filter(Boolean) as VariantChoice[];
  }, [variantList]);

  const hasVariants = variantChoices.length > 0;
  const hasVariantSelection = variantChoices.length > 1;
  const hasOptionSelection = !hasVariants && hasOptions;

  /**
   * Option groups derived from the variant list itself.
   * Used when hasVariantSelection is true so the UI shows per-axis dropdowns
   * instead of a flat pre-composed variant list.
   */
  const variantOptionGroups = useMemo<OptionGroup[]>(() => {
    if (!hasVariants) return [];

    const optionMap = new Map<number, { name: string; values: Map<number, string> }>();

    for (const variant of variantList) {
      for (const oe of variant?.options?.edges ?? []) {
        const opt = oe?.node;
        const optionId = Number(opt?.entityId);
        const optName = String(opt?.displayName ?? "").trim();
        if (!Number.isFinite(optionId) || !optName) continue;

        const valueNode = opt?.values?.edges?.[0]?.node;
        if (!valueNode) continue;
        const valueId = Number(valueNode.entityId);
        const valueLabel = String(valueNode.label ?? "").trim();
        if (!Number.isFinite(valueId) || !valueLabel) continue;

        if (!optionMap.has(optionId)) {
          optionMap.set(optionId, { name: optName, values: new Map() });
        }
        optionMap.get(optionId)!.values.set(valueId, valueLabel);
      }
    }

    return Array.from(optionMap.entries()).map(([optionId, data]) => ({
      optionId,
      name: data.name,
      isRequired: true,
      values: Array.from(data.values.entries()).map(([valueId, label]) => ({
        valueId,
        label,
      })),
    }));
  }, [hasVariants, variantList]);

  /**
   * Returns the set of valid value IDs for a given option, considering the
   * current selections for all OTHER options. Pass `overrideSelections` to
   * compute hypothetically (e.g., before committing a state update).
   */
  const getAvailableValuesForOption = useCallback(
    (optionId: number, overrideSelections?: Record<number, number>): Set<number> => {
      const sel = overrideSelections ?? selectedOptions;
      const available = new Set<number>();

      for (const variant of variantList) {
        // Build this variant's option → value map
        const vMap: Record<number, number> = {};
        for (const oe of variant?.options?.edges ?? []) {
          const opt = oe?.node;
          const oId = Number(opt?.entityId);
          const vId = Number(opt?.values?.edges?.[0]?.node?.entityId);
          if (Number.isFinite(oId) && Number.isFinite(vId)) vMap[oId] = vId;
        }

        // Check if the variant satisfies every CURRENTLY selected option except optionId
        const compatible = Object.entries(sel).every(([id, valId]) => {
          const oid = Number(id);
          if (oid === optionId) return true; // skip the axis we're computing for
          return vMap[oid] === valId;
        });

        if (compatible && vMap[optionId] != null) {
          available.add(vMap[optionId]);
        }
      }

      return available;
    },
    [selectedOptions, variantList]
  );

  const matchedVariantEntityId = useMemo<number | null>(() => {
    if (hasVariants) {
      // Single purchasable variant — auto-match without requiring selection
      if (variantList.length === 1) return Number(variantList[0]?.entityId) || null;

      // Match by selectedOptions against variantOptionGroups
      const groups = variantOptionGroups;
      if (groups.length === 0) return null;

      const allSelected = groups.every((g) => {
        const v = Number(selectedOptions[g.optionId]);
        return Number.isFinite(v) && v > 0;
      });
      if (!allSelected) return null;

      for (const variant of variantList) {
        const vId = Number(variant?.entityId);
        if (!Number.isFinite(vId)) continue;

        const vMap: Record<number, number> = {};
        for (const oe of variant?.options?.edges ?? []) {
          const opt = oe?.node;
          const oId = Number(opt?.entityId);
          const valId = Number(opt?.values?.edges?.[0]?.node?.entityId);
          if (Number.isFinite(oId) && Number.isFinite(valId)) vMap[oId] = valId;
        }

        const matches = groups.every(
          (g) => vMap[g.optionId] === Number(selectedOptions[g.optionId])
        );
        if (matches) return vId;
      }

      return null;
    }

    // Option-based matching (no variants)
    if (!variantList.length) return null;

    const requiredOptionIds = optionGroups
      .filter((g) => g.isRequired)
      .map((g) => g.optionId);

    const allRequiredSelected = requiredOptionIds.every((id) => {
      const v = Number(selectedOptions[id]);
      return Number.isFinite(v) && v > 0;
    });

    if (!allRequiredSelected) return null;

    for (const variant of variantList) {
      const vId = Number(variant?.entityId);
      if (!Number.isFinite(vId)) continue;

      const vMap: Record<number, number> = {};
      const vOptEdges = variant?.options?.edges ?? [];

      for (const oe of vOptEdges) {
        const opt = oe?.node;
        const optionId = Number(opt?.entityId);
        const valueId = Number(opt?.values?.edges?.[0]?.node?.entityId);
        if (Number.isFinite(optionId) && Number.isFinite(valueId)) {
          vMap[optionId] = valueId;
        }
      }

      const matches = requiredOptionIds.every(
        (oid) => vMap[oid] === Number(selectedOptions[oid])
      );

      if (matches) return vId;
    }

    return null;
  }, [hasVariants, optionGroups, selectedOptions, variantList, variantOptionGroups]);

  const selectedVariantData = useMemo(() => {
    if (matchedVariantEntityId == null) return null;
    return (
      variantList.find(
        (variant: any) => Number(variant?.entityId) === matchedVariantEntityId
      ) ?? null
    );
  }, [matchedVariantEntityId, variantList]);

  const canAddToCart = useMemo(() => {
    if (hasVariants) return matchedVariantEntityId !== null;
    if (!hasOptions) return true;
    return matchedVariantEntityId !== null;
  }, [hasOptions, hasVariants, matchedVariantEntityId]);

  const add = async () => {
    if (!canAddToCart) return;

    const variantLabel = hasVariants
      ? buildVariantLabel(variantOptionGroups, selectedOptions)
      : buildVariantLabel(optionGroups, selectedOptions);
    const variantKey = `${productId}:${matchedVariantEntityId ?? 0}`;
    localStorage.setItem(`variantLabel:${variantKey}`, variantLabel);

    await addToCart({
      productId,
      quantity,
      ...(matchedVariantEntityId ? { variantId: matchedVariantEntityId } : {}),
    });
  };

  return {
    quantity,
    setQuantity,
    selectedOptions,
    setSelectedOptions,
    handleSelectChange,
    selectedVariantId,
    setSelectedVariantId,

    optionGroups,
    variantOptionGroups,
    getAvailableValuesForOption,
    hasOptions,
    variantChoices,
    hasVariants,
    hasVariantSelection,
    hasOptionSelection,
    selectedVariantData,
    matchedVariantEntityId,
    canAddToCart,

    buildVariantLabel: () =>
      hasVariants
        ? buildVariantLabel(variantOptionGroups, selectedOptions)
        : buildVariantLabel(optionGroups, selectedOptions),
    addToCart: add,
  };
}
