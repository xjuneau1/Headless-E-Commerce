"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCart } from "@/app/lib/cartClient";
import { useRouter } from "next/navigation";
import { computeCartCount, setCartCount } from "@/app/lib/cartCount";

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
  unitPrice: number
};

export default function CartPageClient() {
  const [cart, setCart] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [pendingRemovalItem, setPendingRemovalItem] = useState<UIItem | null>(null);
  const [previousQuantity, setPreviousQuantity] = useState<number | null>(null);

  const timers = useRef<Record<string, any>>({});
  const unitPriceByLineId = useRef<Record<string, number>>({});

  const patchQty = (prevCart: any, lineItemId: string, qty: number) => {
    const patch = (arr: any[]) =>
      (arr ?? []).map((i: any) => (String(i.entityId) === lineItemId ? { ...i, quantity: qty } : i));

    return {
      ...prevCart,
      lineItems: {
        ...prevCart.lineItems,
        physicalItems: patch(prevCart.lineItems?.physicalItems),
        digitalItems: patch(prevCart.lineItems?.digitalItems),
      },
    };
  };

  const removeItem = (prevCart: any, lineItemId: string) => {
    
    const filt = (arr: any[]) => (arr ?? []).filter((i: any) => String(i.entityId) !== lineItemId);
    return {
      ...prevCart,
      lineItems: {
        ...prevCart.lineItems,
        physicalItems: filt(prevCart.lineItems?.physicalItems),
        digitalItems: filt(prevCart.lineItems?.digitalItems),
      },
    };
  };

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
        typeof window !== "undefined" && key ? localStorage.getItem(`variantLabel:${key}`) || "" : "";

      // ✅ Prefer cached unit price (stable during optimistic qty changes)
      const cachedUnit = unitPriceByLineId.current[id];

      // fallback only if we don't have cache (first render edge case)
      const qty = Math.max(1, Number(i.quantity) || 1);
      const lineTotalRaw = i.extendedSalePrice?.value ?? i.extendedListPrice?.value ?? 0;
      const lineTotal = Number(lineTotalRaw);
      const computedUnit = Number.isFinite(lineTotal) ? lineTotal / qty : 0;

      const unitPrice =
        typeof cachedUnit === "number" && Number.isFinite(cachedUnit) ? cachedUnit : computedUnit;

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
        unitPrice,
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

  const totalPrice = allCartItems.reduce((sum, item) => sum + getLineTotal(item), 0);
  const seedUnitPrices = (cartObj: any) => {
    const next: Record<string, number> = {};

    const physical = cartObj?.lineItems?.physicalItems ?? [];
    const digital = cartObj?.lineItems?.digitalItems ?? [];
    const all = [...physical, ...digital];

    for (const i of all) {
      const id = String(i.entityId);
      const qty = Math.max(1, Number(i.quantity) || 1);
      const lineTotalRaw = i.extendedSalePrice?.value ?? i.extendedListPrice?.value ?? 0;
      const lineTotal = Number(lineTotalRaw);

      // extended*Price is a LINE TOTAL → unit = lineTotal / qty
      const unit = Number.isFinite(lineTotal) ? lineTotal / qty : 0;
      next[id] = unit;
    }

    unitPriceByLineId.current = next;
  };

  const fetchCart = async () => {
    setLoading(true);
    try {
      const res = await getCart();
      const nextCart = (res as any)?.cart ?? null;

      if (nextCart) seedUnitPrices(nextCart); // ✅ seed from server truth
      setCart(nextCart);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  const scheduleServerUpdate = (lineItemId: string, qty: number) => {
    if (!cart?.entityId) return;

    const item = allCartItems.find((x) => x.id === lineItemId);
    if (!item?.sku) {
      console.error("Missing sku for line item update");
      return;
    }

    if (timers.current[lineItemId]) clearTimeout(timers.current[lineItemId]);

    timers.current[lineItemId] = setTimeout(async () => {
      try {
        const res = await fetch("/api/cart/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cartId: String(cart.entityId),
            lineItemId: String(lineItemId),
            quantity: qty,
            productEntityId: item.productEntityId,
            variantEntityId: item.variantEntityId,
            sku: item.sku,
          }),
        });

        const json = await res.json().catch(() => null);

        if (!res.ok) {
          console.error("Update failed:", json);
          fetchCart();
        }
      } catch (e) {
        console.error("Update failed:", e);
        fetchCart();
      } finally {
        delete timers.current[lineItemId];
      }
    }, 350);
  };

  const updateQuantity = (lineItemId: string, nextQty: number) => {
    if (nextQty < 1) {
      const item = allCartItems.find((x) => x.id === lineItemId);
      if (!item) return;

      setPendingRemovalItem(item);
      setPreviousQuantity(item.quantity);

      if (timers.current[lineItemId]) {
        clearTimeout(timers.current[lineItemId]);
        delete timers.current[lineItemId];
      }
      return;
    }

    if (!cart?.entityId) return;

    setCart((prev: any) => (prev ? patchQty(prev, lineItemId, nextQty) : prev));
    scheduleServerUpdate(lineItemId, nextQty);
    setCartCount(nextQty)
  };

  const confirmRemoveItem = async () => {
    if (!pendingRemovalItem || !cart?.entityId) return;

    const lineItemId = pendingRemovalItem.id;

    if (timers.current[lineItemId]) {
      clearTimeout(timers.current[lineItemId]);
      delete timers.current[lineItemId];
    }

    setCart((prev: any) => (prev ? removeItem(prev, lineItemId) : prev));
    if (cart?.lineItems.physicalItems?.length === 0 && cart?.lineItems.digitalItems?.length === 0){
      setCartCount(0)
    }
    const variantItem = allCartItems.find(
      (item) => item.key === pendingRemovalItem.key && item.storedLabel === pendingRemovalItem.storedLabel
    );
    if (variantItem?.key) localStorage.removeItem(`variantLabel:${variantItem.key}`);

    try {
      const res = await fetch("/api/cart/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId: String(cart.entityId),
          lineItemId: String(lineItemId),
          quantity: 0,
          sku: pendingRemovalItem.sku,
        }),
      });

      const json = await res.json().catch(() => null);
      
      if (!res.ok) {
        console.error("Remove failed:", json);
        
        fetchCart();
      } else {
        const remainingAfter =
          (cart?.lineItems?.physicalItems?.length ?? 0) + (cart?.lineItems?.digitalItems?.length ?? 0);

        if (remainingAfter <= 1) localStorage.removeItem("cartId");
      }
    } finally {
      setPendingRemovalItem(null);
      setPreviousQuantity(null);
      
    }
  };

  const cancelRemoveItem = () => {
    if (!pendingRemovalItem || previousQuantity == null) return;

    const lineItemId = pendingRemovalItem.id;
    setCart((prev: any) => (prev ? patchQty(prev, lineItemId, previousQuantity) : prev));

    setPendingRemovalItem(null);
    setPreviousQuantity(null);
  };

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
      if (!redirectUrls) throw new Error("Missing redirectUrls in checkout response");

      const checkoutUrl = redirectUrls?.cartUrl || redirectUrls?.checkout_url;
      if (!checkoutUrl) throw new Error("Missing checkoutUrl or checkout_url in redirectUrls");

      const url = new URL(checkoutUrl);
      const allowedHostnames = [
        "test-commerce-x6.mybigcommerce.com",
        "atlanticcompressor.mybigcommerce.com",
        "shop.atlanticcompressor.com",
      ];
      if (!allowedHostnames.includes(url.host)) {
        throw new Error(`Refusing to redirect to unexpected host: ${url.host}`);
      }
      window.localStorage.clear()
      window.location.href = checkoutUrl;
    } catch (error: any) {
      console.error(error);
      throw new Error("Checkout error");
    } finally {
      setCheckoutLoading(false);
    }
  };

  if (loading)
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="rounded-2xl border border-black/10 bg-white px-6 py-4 shadow-sm">
          <p className="text-gray-700 font-semibold">Loading cart…</p>
        </div>
      </div>
    );

  if (!cart)
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-lg rounded-2xl border border-black/10 bg-white p-8 shadow-sm text-center">
          <h1 className="text-2xl font-bold">Your cart is empty</h1>
          <p className="text-gray-600 mt-2">Browse products and add something you love.</p>
          <a
            href="/products"
            className="inline-flex mt-6 px-5 py-3 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition"
          >
            View Products
          </a>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* remove confirmation modal */}
      {pendingRemovalItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full border border-black/10 overflow-hidden">
            <div className="p-6">
              <h2 className="text-lg font-bold">Remove item?</h2>
              <p className="mt-3 text-gray-700">
                Are you sure you want to remove <strong>{pendingRemovalItem.name}</strong> from your cart?
              </p>
            </div>
            <div className="px-6 pb-6 flex justify-end gap-3">
              <button
                className="px-4 py-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition hover:cursor-pointer hover:border-black/60"
                onClick={cancelRemoveItem}
                type="button"
              >
                Cancel
              </button>

              <button
                className="px-4 py-2 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition hover:cursor-pointer hover:scale-105 transform-transition duration-300 hover:border-black/60"
                onClick={confirmRemoveItem}
                type="button"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-6xl px-4 md:px-8 py-10">
        {/* header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Your Cart</h1>
            <p className="text-gray-600 mt-1">
              {allCartItems.length} {allCartItems.length === 1 ? "item" : "items"} in your cart
            </p>
          </div>
        </div>

        {allCartItems.length === 0 ? (
          <div className="rounded-2xl border border-black/10 bg-white p-10 shadow-sm text-center">
            <p className="text-gray-700 font-semibold">Your cart is empty.</p>
            <a
              href="/products"
              className="inline-flex mt-6 px-5 py-3 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition"
            >
              View Products
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* items */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              {allCartItems.map((item) => {
                const unitPrice = getUnitPrice(item);

                return (
                  <div
                    key={item.id}
                    className="
                      rounded-2xl border border-black/10
                      bg-white shadow-sm hover:shadow-md transition
                      p-4 md:p-5
                      flex flex-col sm:flex-row sm:items-center
                      gap-4
                    "
                  >
                    {/* image */}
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

                    {/* details */}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-gray-900 leading-snug max-h-[2.8rem] overflow-hidden">
                        {item.name}
                      </div>

                      {item.variantLabel ? (
                        <div className="text-sm text-gray-600 mt-1 max-h-[2.6rem] overflow-hidden">
                          {item.variantLabel}
                        </div>
                      ) : item.variantEntityId ? (
                        <div className="text-sm text-gray-600 mt-1">Variant SKU: {item.sku}</div>
                      ) : null}

                      <div className="mt-2 flex items-baseline gap-3">
                        <div className="text-gray-900 font-semibold">
                          ${unitPrice.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* qty controls */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4">
                      <div className="flex items-center gap-2">
                        <button
                          className="w-10 h-10 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition hover:cursor-pointer hover:scale-105 transform-transition duration-300 hover:border-black/60"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          type="button"
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>

                        <div className="w-12 h-10 rounded-xl border border-black/10 bg-gray-50 flex items-center justify-center font-semibold">
                          {item.quantity}
                        </div>

                        <button
                          className="w-10 h-10 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition hover:cursor-pointer hover:scale-105 transform-transition duration-300 hover:border-black/60"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          type="button"
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>

                      {/* remove shortcut */}
                      <button
                        type="button"
                        onClick={() => {
                          setPendingRemovalItem(item);
                          setPreviousQuantity(item.quantity);
                        }}
                        className="px-3 py-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition text-sm hover:cursor-pointer hover:scale-105 transform-transition duration-300 hover:border-black/60"
                        title="Remove"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* summary */}
            <div className="lg:col-span-1">
              <div className="rounded-2xl border border-black/10 bg-white shadow-sm p-5 sticky top-6">
                <h2 className="text-lg font-bold text-gray-900">Order Summary</h2>

                <div className="mt-4 flex items-center justify-between text-sm text-gray-700">
                  <span>Subtotal</span>
                  <span className="font-semibold">${totalPrice.toFixed(2)}</span>
                </div>

                <div className="mt-2 flex items-center justify-between text-sm text-gray-500">
                  <span>Shipping</span>
                  <span>Calculated at checkout</span>
                </div>

                <div className="mt-2 flex items-center justify-between text-sm text-gray-500">
                  <span>Taxes</span>
                  <span>Calculated at checkout</span>
                </div>

                <div className="my-4 border-t border-black/10" />

                <div className="flex items-center justify-between">
                  <span className="text-gray-900 font-semibold">Total</span>
                  <span className="text-xl font-bold">${totalPrice.toFixed(2)}</span>
                </div>

                <button
                  className="mt-5 w-full px-5 py-3 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition disabled:opacity-60 hover:cursor-pointer disabled:hover:cursor-none"
                  onClick={handleCheckout}
                  disabled={checkoutLoading || allCartItems.length === 0}
                  type="button"
                >
                  {checkoutLoading ? "Redirecting to checkout…" : "Checkout"}
                </button>

                <a
                  href="/products"
                  className="mt-3 w-full inline-flex justify-center px-5 py-3 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow transition"
                >
                  Continue Shopping
                </a>

                <p className="text-xs text-gray-500 mt-4">
                  Secure checkout. You’ll be redirected to your store’s checkout.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
