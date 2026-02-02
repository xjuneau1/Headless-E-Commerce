"use client";

import { useMemo, useState } from "react";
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

export function useProductPurchase(args: {
  productId: number;
  productDetail: any | null; // expects same shape you use in modal (options/variants/prices/images)
}) {
  const { productId, productDetail } = args;

  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>(
    {}
  );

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

  const matchedVariantEntityId = useMemo<number | null>(() => {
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
  }, [variantList, optionGroups, selectedOptions]);

  const canAddToCart = useMemo(() => {
    if (!hasOptions) return true;
    return matchedVariantEntityId !== null;
  }, [hasOptions, matchedVariantEntityId]);

  const add = async () => {
    if (!canAddToCart) return;

    const variantLabel = buildVariantLabel(optionGroups, selectedOptions);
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

    optionGroups,
    hasOptions,
    matchedVariantEntityId,
    canAddToCart,

    buildVariantLabel: () => buildVariantLabel(optionGroups, selectedOptions),
    addToCart: add,
  };
}
