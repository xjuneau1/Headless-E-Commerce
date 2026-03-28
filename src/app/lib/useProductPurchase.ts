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
  productDetail: any | null; 
}) {
  const { productId, productDetail } = args;

  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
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

  const purchasableVariantList = useMemo<any[]>(() => {
    return variantList.filter((variant: any) => isVariantPurchasable(variant));
  }, [variantList]);

  const variantChoices = useMemo<VariantChoice[]>(() => {
    return purchasableVariantList
      .map((variant: any) => {
        const variantId = Number(variant?.entityId);
        if (!Number.isFinite(variantId)) return null;

        return {
          variantId,
          label: buildVariantChoiceLabel(variant),
          sku: variant?.sku ? String(variant.sku) : undefined,
        };
      })
      .filter(Boolean) as VariantChoice[];
  }, [purchasableVariantList]);

  const hasVariants = variantChoices.length > 0;
  const hasVariantSelection = variantChoices.length > 1;
  const hasOptionSelection = !hasVariants && hasOptions;

  
  const variantOptionGroups = useMemo<OptionGroup[]>(() => {
    if (!hasVariants) return [];

    const optionMap = new Map<number, { name: string; values: Map<number, string> }>();

    for (const variant of purchasableVariantList) {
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
  }, [hasVariants, purchasableVariantList]);

  
  const getAvailableValuesForOption = useCallback(
    (optionId: number, overrideSelections?: Record<number, number>): Set<number> => {
      const sel = overrideSelections ?? selectedOptions;
      const available = new Set<number>();

      for (const variant of purchasableVariantList) {
        
        const vMap: Record<number, number> = {};
        for (const oe of variant?.options?.edges ?? []) {
          const opt = oe?.node;
          const oId = Number(opt?.entityId);
          const vId = Number(opt?.values?.edges?.[0]?.node?.entityId);
          if (Number.isFinite(oId) && Number.isFinite(vId)) vMap[oId] = vId;
        }

        
        const compatible = Object.entries(sel).every(([id, valId]) => {
          const oid = Number(id);
          if (oid === optionId) return true; 
          return vMap[oid] === valId;
        });

        if (compatible && vMap[optionId] != null) {
          available.add(vMap[optionId]);
        }
      }

      return available;
    },
    [purchasableVariantList, selectedOptions]
  );

  const matchedVariantEntityId = useMemo<number | null>(() => {
    if (hasVariants) {
      
      if (purchasableVariantList.length === 1) {
        return Number(purchasableVariantList[0]?.entityId) || null;
      }

      
      const groups = variantOptionGroups;
      if (groups.length === 0) return null;

      const allSelected = groups.every((g) => {
        const v = Number(selectedOptions[g.optionId]);
        return Number.isFinite(v) && v > 0;
      });
      if (!allSelected) return null;

      for (const variant of purchasableVariantList) {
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

    
  if (!purchasableVariantList.length) return null;

    const requiredOptionIds = optionGroups
      .filter((g) => g.isRequired)
      .map((g) => g.optionId);

    const allRequiredSelected = requiredOptionIds.every((id) => {
      const v = Number(selectedOptions[id]);
      return Number.isFinite(v) && v > 0;
    });

    if (!allRequiredSelected) return null;

    for (const variant of purchasableVariantList) {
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
  }, [
    hasVariants,
    optionGroups,
    purchasableVariantList,
    selectedOptions,
    variantOptionGroups,
  ]);

  const resolvedVariantEntityId = useMemo<number | null>(() => {
    if (!hasVariants) return matchedVariantEntityId;

    if (matchedVariantEntityId != null) return matchedVariantEntityId;

    if (variantChoices.length === 1) {
      return Number(variantChoices[0].variantId) || null;
    }

    const purchasableIds = variantList
      .filter((variant: any) => isVariantPurchasable(variant))
      .map((variant: any) => Number(variant?.entityId))
      .filter((id: number): id is number => Number.isFinite(id));

    if (purchasableIds.length === 1) return purchasableIds[0];
    return null;
  }, [hasVariants, matchedVariantEntityId, variantChoices, variantList]);

  const selectedVariantData = useMemo(() => {
    if (resolvedVariantEntityId == null) return null;
    return (
      variantList.find(
        (variant: any) => Number(variant?.entityId) === resolvedVariantEntityId
      ) ?? null
    );
  }, [resolvedVariantEntityId, variantList]);

  const canAddToCart = useMemo(() => {
    if (hasVariants) return resolvedVariantEntityId !== null;
    if (!hasOptions) return true;
    return matchedVariantEntityId !== null;
  }, [hasOptions, hasVariants, matchedVariantEntityId, resolvedVariantEntityId]);

  const add = async () => {
    if (!canAddToCart) return;

    const variantForCart = hasVariants ? resolvedVariantEntityId : matchedVariantEntityId;

    const variantLabel = hasVariants
      ? buildVariantLabel(variantOptionGroups, selectedOptions)
      : buildVariantLabel(optionGroups, selectedOptions);
    const variantKey = `${productId}:${variantForCart ?? 0}`;
    localStorage.setItem(`variantLabel:${variantKey}`, variantLabel);

    await addToCart({
      productId,
      quantity,
      ...(variantForCart ? { variantId: variantForCart } : {}),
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
    resolvedVariantEntityId,
    canAddToCart,

    buildVariantLabel: () =>
      hasVariants
        ? buildVariantLabel(variantOptionGroups, selectedOptions)
        : buildVariantLabel(optionGroups, selectedOptions),
    addToCart: add,
  };
}
