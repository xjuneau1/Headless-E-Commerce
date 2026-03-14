"use client";

import { useEffect, useMemo, useState } from "react";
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

  useEffect(() => {
    if (!hasVariants) {
      setSelectedVariantId(null);
      return;
    }

    const exists = variantChoices.some((v) => v.variantId === selectedVariantId);
    if (!exists) {
      setSelectedVariantId(variantChoices.length === 1 ? variantChoices[0].variantId : null);
    }
  }, [hasVariants, selectedVariantId, variantChoices]);

  const selectedVariant = useMemo(() => {
    if (!hasVariants || selectedVariantId == null) return null;
    return variantChoices.find((v) => v.variantId === selectedVariantId) ?? null;
  }, [hasVariants, selectedVariantId, variantChoices]);

  const selectedVariantData = useMemo(() => {
    if (selectedVariantId == null) return null;
    return (
      variantList.find((variant: any) => Number(variant?.entityId) === selectedVariantId) ??
      null
    );
  }, [selectedVariantId, variantList]);

  const matchedVariantEntityId = useMemo<number | null>(() => {
    if (hasVariants) {
      if (selectedVariantId == null && variantChoices.length === 1) {
        return variantChoices[0].variantId;
      }
      return selectedVariantId;
    }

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
  }, [hasVariants, optionGroups, selectedOptions, selectedVariantId, variantChoices, variantList]);

  const canAddToCart = useMemo(() => {
    if (hasVariants) return matchedVariantEntityId !== null;
    if (!hasOptions) return true;
    return matchedVariantEntityId !== null;
  }, [hasOptions, hasVariants, matchedVariantEntityId]);

  const add = async () => {
    if (!canAddToCart) return;

    const variantLabel = hasVariants
      ? selectedVariant?.label ?? ""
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
        ? selectedVariant?.label ?? ""
        : buildVariantLabel(optionGroups, selectedOptions),
    addToCart: add,
  };
}
