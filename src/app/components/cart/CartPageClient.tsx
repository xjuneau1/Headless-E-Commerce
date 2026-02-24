"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { useCartContext } from "@/app/lib/cartProvider";
import { set } from "js-cookie";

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
};

export default function CartPageClient() {
  const {
    cart,
    loading,
    fetchCart,
    updateQuantity,
    removeItem,
    unitPriceMap,
    cartCount,
    dropdownOpen,
    setDropdownOpen,
  } = useCartContext();

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  /* ---------------- MAP CART ITEMS ---------------- */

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
        variantLabel: storedLabel,
        extendedSalePrice: i.extendedSalePrice ?? undefined,
        extendedListPrice: i.extendedListPrice ?? undefined,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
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
        <div className="rounded-2xl border border-black/10 bg-white px-6 py-4 shadow-sm">
          <p className="text-gray-700 font-semibold">Loading cart…</p>
        </div>
      </div>
    );

  /* ---------------- EMPTY ---------------- */

  if (!cart)
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-lg rounded-2xl border border-black/10 bg-white p-8 shadow-sm text-center">
          <h1 className="text-2xl font-bold">Your cart is empty</h1>
          <p className="text-gray-600 mt-2">
            Browse products and add something you love.
          </p>
          <a
            href="/products"
            className="inline-flex mt-6 px-5 py-3 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition"
          >
            View Products
          </a>
        </div>
      </div>
    );

  /* ---------------- MAIN RENDER ---------------- */

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto w-full max-w-6xl px-4 md:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* ITEMS */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {allCartItems.map((item) => {
              const unitPrice = getUnitPrice(item);
              const id = item.id;
              const isPendingDelete = pendingDeleteId === id;
              return isPendingDelete ? (
                <div key={item.id} className="rounded-2xl border border-black/10 bg-white shadow-sm p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex flex-col gap-3 w-full rounded-xl border border-red-200 bg-red-50 p-4">
                    <div className="text-sm font-medium text-red-700">Remove this item from your cart?</div>
                    <div className="flex gap-2">
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeItem(id); setPendingDeleteId(null); }} className="px-3 py-1.5 rounded-md bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition">Remove</button>
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPendingDeleteId(null); }} className="px-3 py-1.5 rounded-md border border-gray-300 text-sm font-semibold hover:bg-gray-100 transition">Cancel</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={item.id}
                  className="rounded-2xl border border-black/10 bg-white shadow-sm p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <div className="shrink-0">
                    <div className="relative w-[92px] h-[92px] rounded-2xl bg-gray-50 border border-black/5 overflow-hidden">
                      {item.image_url ? (
                        <Image
                          src={item.image_url}
                          alt={item.name}
                          fill
                          className="object-contain p-2"
                          sizes="92px"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">
                          No image
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-gray-900">
                      {item.name}
                    </div>

                    <div className="mt-2 font-semibold">
                      ${unitPrice.toFixed(2)}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        if (item.quantity > 1) {
                          updateQuantity(item.id, item.quantity - 1);
                        } else {
                          setPendingDeleteId(item.id);
                        }
                      }
                      }
                      className="w-10 h-10 rounded-xl border border-black/10 bg-white"
                    >
                      −
                    </button>

                    <div className="w-12 h-10 rounded-xl border border-black/10 bg-gray-50 flex items-center justify-center font-semibold">
                      {item.quantity}
                    </div>

                    <button
                      onClick={() =>
                        updateQuantity(item.id, item.quantity + 1)
                      }
                      className="w-10 h-10 rounded-xl border border-black/10 bg-white"
                    >
                      +
                    </button>

                    <button
                      onClick={() => {
                        setPendingDeleteId(item.id);
                      }}
                      className="px-3 py-2 rounded-xl border border-black/10 bg-white text-sm"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* SUMMARY */}
          <div className="lg:col-span-1">
            <div className="rounded-2xl border border-black/10 bg-white shadow-sm p-5 sticky top-6">
              <h2 className="text-lg font-bold text-gray-900">
                Order Summary
              </h2>

              <div className="mt-4 flex items-center justify-between text-sm text-gray-700">
                <span>Subtotal</span>
                <span className="font-semibold">
                  ${totalPrice.toFixed(2)}
                </span>
              </div>

              <div className="my-4 border-t border-black/10" />

              <div className="flex items-center justify-between">
                <span className="text-gray-900 font-semibold">
                  Total
                </span>
                <span className="text-xl font-bold">
                  ${totalPrice.toFixed(2)}
                </span>
              </div>

              <button
                className="mt-5 w-full px-5 py-3 rounded-xl bg-black text-white"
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