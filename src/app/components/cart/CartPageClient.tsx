"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import { FaTrashAlt } from "react-icons/fa";
import { useCartContext } from "@/app/lib/cartProvider";
import toProductUrl from "@/app/lib/utils/toProductUrl";


type UIItem = {
  id: string;
  quantity: number;
  name: string;
  image_url?: string;
  key: string | null;
  sku?: string;
  storedLabel: string;
  productEntityId?: number;
  variantEntityId?: number;
  variantLabel?: string;
  extendedSalePrice?: { value: number; currencyCode: string };
  extendedListPrice?: { value: number; currencyCode: string };
  unitPrice: number;
  productPath?: string;
  variantDetails: string[];
  hasVariantDetails: boolean;
};

export default function CartPageClient() {
  const {
    cart,
    loading,
    updateQuantity,
    removeItem,
    unitPriceMap,
  } = useCartContext();

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  /* ---------------- MAP CART ITEMS ---------------- */

  // scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const allCartItems: UIItem[] = useMemo(() => {
    if (!cart) return [];

    const physical = cart?.lineItems?.physicalItems ?? [];
    const digital = cart?.lineItems?.digitalItems ?? [];

    const mapItem = (i: any): UIItem => {
      const id = String(i.entityId);

      const productId = i.productEntityId ?? undefined;
      const variantId = i.variantEntityId ?? 0;
      const key = productId ? `${productId}:${variantId}` : null;

      const storedLabel =
        typeof window !== "undefined" && key
          ? localStorage.getItem(`variantLabel:${key}`) || ""
          : "";

      const serverVariantLabel = Array.isArray(i.selectedOptions)
        ? i.selectedOptions
            .map((opt: any) => {
              const name = String(opt?.name ?? "").trim();
              const value = String(opt?.value ?? "").trim();
              if (!name && !value) return null;
              if (name && value) return `${name}: ${value}`;
              return name || value;
            })
            .filter(Boolean)
            .join(" / ")
        : "";

          const variantLabel = serverVariantLabel || storedLabel || undefined;
          const variantDetails = variantLabel
          ? variantLabel
            .split(" / ")
            .map((part:any) => part.trim())
            .filter(Boolean)
          : [];

          const hasVariantDetails = variantDetails.some((detail:any) => detail.includes(":"));

      const qty = Math.max(1, Number(i.quantity) || 1);
      const lineTotalRaw =
        i.extendedSalePrice?.value ?? i.extendedListPrice?.value ?? 0;

      const cachedUnit = unitPriceMap.current[id];

      const unitPrice =
        typeof cachedUnit === "number"
          ? cachedUnit
          : Number(lineTotalRaw) / qty;

      return {
        id,
        quantity: Number(i.quantity) || 0,
        name: String(i.name ?? ""),
        image_url: i.imageUrl ?? undefined,
        key,
        storedLabel,
        sku: i.sku ?? undefined,
        productEntityId: productId,
        variantEntityId: i.variantEntityId ?? undefined,
        variantLabel,
        extendedSalePrice: i.extendedSalePrice ?? undefined,
        extendedListPrice: i.extendedListPrice ?? undefined,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
        productPath: i.productPath ?? i.path ?? undefined,
        variantDetails,
        hasVariantDetails,
      };
    };

    return [...physical.map(mapItem), ...digital.map(mapItem)];
  }, [cart]);

  const getUnitPrice = (item: UIItem) => Number(item.unitPrice) || 0;

  const getLineTotal = (item: UIItem) => {
    const unit = getUnitPrice(item);
    const qty = Math.max(0, Number(item.quantity) || 0);
    return unit * qty;
  };

  const totalPrice = allCartItems.reduce(
    (sum, item) => sum + getLineTotal(item),
    0
  );

  /* ---------------- CHECKOUT ---------------- */

  const handleCheckout = async () => {
    try {
      const cartId = cart?.entityId;
      if (!cartId) return;

      setCheckoutLoading(true);

      const res = await fetch("/api/cart/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartId: String(cartId) }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        console.error("Checkout failed:", json);
        throw new Error(json?.error || "Failed to start checkout");
      }

      const redirectUrls = json?.redirectUrls;
      if (!redirectUrls)
        throw new Error("Missing redirectUrls in checkout response");

      const checkoutUrl =
        redirectUrls?.cartUrl || redirectUrls?.checkout_url;

      if (!checkoutUrl)
        throw new Error("Missing checkoutUrl or checkout_url");

      const url = new URL(checkoutUrl);
      const allowedHostnames = [
        "test-commerce-x6.mybigcommerce.com",
        "atlanticcompressor.mybigcommerce.com",
        "shop.atlanticcompressor.com",
      ];

      if (!allowedHostnames.includes(url.host)) {
        throw new Error(
          `Refusing to redirect to unexpected host: ${url.host}`
        );
      }

      window.localStorage.clear();
      window.location.href = checkoutUrl;
    } catch (error) {
      console.error(error);
    } finally {
      setCheckoutLoading(false);
    }
  };

  /* ---------------- LOADING ---------------- */

  if (loading)
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="rounded-2xl border border-[#1E3A5F]/15 bg-white px-6 py-4 shadow-sm">
          <p className="text-gray-700 font-semibold">Loading cart…</p>
        </div>
      </div>
    );

  /* ---------------- EMPTY ---------------- */

  if (!cart)
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#EEF2F6] px-6">
        <div className="w-full max-w-lg rounded-2xl border border-[#1E3A5F]/15 bg-white p-8 shadow-sm text-center">
          <h1 className="text-2xl font-bold">Your cart is empty</h1>
          <p className="text-gray-600 mt-2">
            Browse our line of high-quality air compressors.
          </p>
          <a
            href="/products"
            className="mt-6 inline-flex rounded-xl border border-[#1E3A5F] bg-[#1E3A5F] px-5 py-3 text-white shadow-sm transition hover:bg-[#162E4B] hover:shadow-md"
          >
            View Products
          </a>
        </div>
      </div>
    );

  /* ---------------- MAIN RENDER ---------------- */

  return (
    <div className="min-h-screen bg-[#EEF2F6]">
      <div className="mx-auto w-full max-w-6xl px-4 py-10" style={{ contain: 'layout style paint' }}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 auto-rows-max" style={{ contain: 'layout' }}>
          {/* ITEMS */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {allCartItems.map((item) => {
              const unitPrice = getUnitPrice(item);
              const id = item.id;
              const isPendingDelete = pendingDeleteId === id;
              return isPendingDelete ? (
                <div key={item.id} className="flex min-h-[140px] flex-col gap-4 rounded-2xl border border-[#1E3A5F]/15 bg-white shadow-sm p-4 md:p-5 sm:flex-row sm:items-center">
                  <div className="flex flex-col gap-3 w-full rounded-xl border border-red-200 bg-red-50 p-4">
                    <div className="text-sm font-medium text-red-700">Remove this item from your cart?</div>
                    <div className="flex gap-2">
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeItem(id); setPendingDeleteId(null); }} className="px-3 py-1.5 rounded-md bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition hover:cursor-pointer">Remove</button>
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPendingDeleteId(null); }} className="px-3 py-1.5 rounded-md border border-gray-300 text-sm font-semibold hover:bg-gray-100 transition hover:cursor-pointer">Cancel</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={item.id}
                  className="flex min-h-[132px] flex-col rounded-xl border border-[#1E3A5F]/12 bg-white p-4 transition hover:border-[#1E3A5F]/28 hover:bg-white sm:min-h-[116px] sm:p-3"
                >
                  <div className="flex items-start gap-4 sm:gap-3">
                    <Link
                      href={item.productEntityId ? `${toProductUrl(item.productPath)}?id=${item.productEntityId}` : "#"}
                      className="flex min-w-0 flex-1 items-start gap-4 rounded-lg sm:gap-3"
                    >
                      <div className="relative h-20 w-20 shrink-0 self-center overflow-hidden sm:h-16 sm:w-16">
                        {item.image_url ? (
                          <Image
                            src={item.image_url}
                            alt={item.name}
                            fill
                            priority
                            loading="eager"
                            className="object-contain p-2"
                            sizes="64px"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
                            No image
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col">
                        <div className="line-clamp-2 break-words text-base font-semibold leading-snug text-gray-900 sm:line-clamp-1 sm:text-sm">
                          {item.name}
                        </div>

                        {item.hasVariantDetails ? (
                          <div className="mt-1 w-full text-xs leading-tight text-gray-500 sm:text-[11px]">
                            {item.variantDetails.length > 0 ? (
                              item.variantDetails.map((detail, idx) => (
                                <div key={`${item.id}-variant-${idx}`} className="line-clamp-2">{detail}</div>
                              ))
                            ) : (
                              <div>{item.variantLabel}</div>
                            )}
                          </div>
                        ) : item.sku ? (
                          <div className="mt-1 w-full text-xs leading-tight text-gray-500 sm:text-[11px]">
                            <div className="line-clamp-2">SKU: {item.sku}</div>
                          </div>
                        ) : null}
                      </div>
                    </Link>

                    <div className="mt-2 flex items-center gap-2 self-start">
                      <button
                        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onClick={(e) => { e.stopPropagation(); if (item.quantity > 1) { updateQuantity(item.id, item.quantity - 1); } else { setPendingDeleteId(item.id); } }}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[#1E3A5F]/25 text-base font-semibold text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#1E3A5F]/8 sm:h-6 sm:w-6 sm:text-sm"
                      >
                        –
                      </button>

                      <div className="w-12 rounded border border-[#1E3A5F]/15 bg-white text-center text-sm font-medium text-gray-700 sm:w-10 sm:text-xs">
                        {item.quantity}
                      </div>

                      <button
                        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onClick={(e) => { e.stopPropagation(); updateQuantity(item.id, item.quantity + 1); }}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[#1E3A5F]/25 text-base font-semibold text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#1E3A5F]/8 sm:h-6 sm:w-6 sm:text-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#1E3A5F]/12 pt-3">
                    <div className="text-base font-semibold text-gray-900 sm:text-sm">
                      ${unitPrice.toFixed(2)}
                    </div>

                    <button
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onClick={(e) => { e.stopPropagation(); setPendingDeleteId(item.id); }}
                      type="button"
                      title="Remove item"
                      aria-label={`Remove ${item.name} from cart`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-red-300 text-red-600 transition hover:cursor-pointer hover:bg-red-50 sm:h-7 sm:w-7"
                    >
                      <FaTrashAlt className="text-sm text-red-600 sm:text-xs" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* SUMMARY */}
          <div className="lg:col-span-1">
            <div className="sticky top-6 min-h-[280px] rounded-2xl border border-[#1E3A5F]/15 bg-white shadow-sm p-5">
              <h2 className="text-lg font-bold text-gray-900">
                Order Summary
              </h2>

              <div className="mt-4 flex items-center justify-between text-sm text-gray-700">
                <span>Subtotal</span>
                <span className="font-semibold">
                  ${totalPrice.toFixed(2)}
                </span>
              </div>

              <div className="my-4 border-t border-[#1E3A5F]/15" />

              <div className="flex items-center justify-between">
                <span className="text-gray-900 font-semibold">
                  Total
                </span>
                <span className="text-xl font-bold text-[#1E3A5F]">
                  ${totalPrice.toFixed(2)}
                </span>
              </div>

              <button
                className="mt-5 w-full rounded-xl border border-[#1E3A5F] bg-[#1E3A5F] px-5 py-3 text-white transition hover:cursor-pointer hover:bg-[#162E4B]"
                onClick={handleCheckout}
                disabled={checkoutLoading}
              >
                {checkoutLoading
                  ? "Redirecting to checkout…"
                  : "Checkout"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}