"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCart } from "@/app/lib/cartClient";
import { useRouter } from "next/navigation";
type UIItem = {
  id: string;
  quantity: number;
  name: string;
  image_url?: string;
  key: string | null;
  sku?: string;      
  storedLabel: string,        
  productEntityId?: number;
  variantEntityId?: number;
  variantLabel?: string;
  extendedSalePrice?: { value: number; currencyCode: string };
  extendedListPrice?: { value: number; currencyCode: string };
};

export default function CartPageClient() {
  const [cart, setCart] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [pendingRemovalItem, setPendingRemovalItem] = useState<UIItem | null>(null);
  const [previousQuantity, setPreviousQuantity] = useState<number | null>(null);
  const router = useRouter();
  const timers = useRef<Record<string, any>>({});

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
      const productId = i.productEntityId ?? undefined;
      const variantId = i.variantEntityId ?? 0;

      const key = productId ? `${productId}:${variantId}` : null;
      const storedLabel =
        typeof window !== "string" && key
          ? localStorage.getItem(`variantLabel:${key}`) || ""
          : "";

      return {
        id: String(i.entityId),
        quantity: Number(i.quantity) || 0,
        name: String(i.name ?? ""),
        image_url: i.imageUrl ?? undefined,
        key: key,
        storedLabel: storedLabel,
        sku: i.sku ?? undefined,
        productEntityId: productId,
        variantEntityId: i.variantEntityId ?? undefined,

        variantLabel: storedLabel, // ✅
        extendedSalePrice: i.extendedSalePrice ?? undefined,
        extendedListPrice: i.extendedListPrice ?? undefined,
      };
    };


    return [...physical.map(mapItem), ...digital.map(mapItem)];
  }, [cart]);

  const getItemPrice = (item: UIItem) => {
    if (item.extendedSalePrice?.value != null) return Number(item.extendedSalePrice.value) || 0;
    if (item.extendedListPrice?.value != null) return Number(item.extendedListPrice.value) || 0;
    return 0;
  };

  const totalPrice = allCartItems.reduce((sum, item) => sum + getItemPrice(item) * item.quantity, 0);

  const fetchCart = async () => {
    setLoading(true);
    try {
      const res = await getCart();
      setCart((res as any)?.cart ?? null);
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
            sku: item.sku, // ✅ REQUIRED
          }),
        });

        const json = await res.json().catch(() => null);

        if (!res.ok) {
          console.error("Update failed:", json);
          fetchCart(); // rollback by refetch only on error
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
    // ✅ Always allow the "confirm remove" modal to open
    if (nextQty < 1) {
      const item = allCartItems.find((x) => x.id === lineItemId);
      if (!item) return;

      setPendingRemovalItem(item);
      setPreviousQuantity(item.quantity);

      // cancel any pending debounce for this item
      if (timers.current[lineItemId]) {
        clearTimeout(timers.current[lineItemId]);
        delete timers.current[lineItemId];
      }
      return;
    }

    // ✅ From here on, we need a cart id to update BC
    if (!cart?.entityId) return;

    // optimistic UI update
    setCart((prev: any) => (prev ? patchQty(prev, lineItemId, nextQty) : prev));

    // debounced server update
    scheduleServerUpdate(lineItemId, nextQty);
  };


  const confirmRemoveItem = async () => {
    if (!pendingRemovalItem || !cart?.entityId) return;
    if (!cart?.entityId) return;

    const lineItemId = pendingRemovalItem.id;

    // ✅ cancel pending updates for this item
    if (timers.current[lineItemId]) {
      clearTimeout(timers.current[lineItemId]);
      delete timers.current[lineItemId];
    }

    // optimistic remove
    setCart((prev: any) => (prev ? removeItem(prev, lineItemId) : prev));
    const variantItem = allCartItems.find((item)=> item.key === pendingRemovalItem.key && item.storedLabel === pendingRemovalItem.storedLabel);
    if(variantItem){
      const key = variantItem.key;
      if(key){
        localStorage.removeItem(`variantLabel:${key}`);
      }
    }
    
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
        // if cart becomes empty, clear stored cartId
        const remainingAfter =
          (cart?.lineItems?.physicalItems?.length ?? 0) +
          (cart?.lineItems?.digitalItems?.length ?? 0);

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
      
      if (!redirectUrls) {
        throw new Error("Missing redirectUrls in checkout response");
      }
      const checkoutUrl = redirectUrls?.cartUrl || redirectUrls?.checkout_url;
      if (!checkoutUrl) {
        throw new Error("Missing checkoutUrl or checkout_url in redirectUrls");
      } 

      if (checkoutUrl){
        window.location.href = checkoutUrl;
      }
      
      
    } catch (error: Error | any) {
      throw new Error("Checkout error", error);
    }

  };


  if (loading) return <p>Loading cart...</p>;

  if (!cart)
    return (
      <div className="flex flex-col items-center w-full h-screen">
        <p className="w-full text-center my-16 text-xl">Your cart is empty.</p>
        <a href="/products" className="text-center text-lg hover:cursor-pointer hover:border-b">
          View Products
        </a>
      </div>
    );

  return (
    <div className="flex flex-col p-8">
      {pendingRemovalItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg max-w-sm w-full">
            <h2 className="text-lg font-bold mb-4">Remove Item?</h2>
            <p className="mb-6">
              Are you sure you want to remove{" "}
              <strong>{pendingRemovalItem.name}</strong> from your cart?
            </p>

            <div className="flex justify-end gap-3">
              <button
                className="px-4 py-2 border rounded hover:cursor-pointer"
                onClick={cancelRemoveItem}
              >
                Cancel
              </button>

              {/* 🔥 THIS was missing / disconnected */}
              <button
                className="px-4 py-2 bg-red-600 text-white rounded hover:cursor-pointer"
                onClick={confirmRemoveItem}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}


      <h1 className="text-2xl font-bold mb-6">Your Cart</h1>

      {allCartItems.length === 0 ? (
        <p className="w-full text-center">Your cart is empty.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {allCartItems.map((item) => {
            const price = getItemPrice(item);
            return (
              <div key={item.id} className="flex items-center justify-between border rounded-lg p-4 shadow-sm">
                <div className="flex items-center gap-4">
                  {item.image_url && (
                    <Image src={item.image_url} alt={item.name} width={200} height={200} className="w-20 h-20 object-cover rounded" />
                  )}
                  <div>
                    <div className="font-semibold">{item.name}</div>
                    {item.variantLabel ? (
                      <div className="text-sm text-gray-600">{item.variantLabel}</div>
                    ) : item.variantEntityId ? (
                      <div className="text-sm text-gray-600">Variant SKU: {item.sku}</div>
                    ) : null}

                    <p className="text-gray-800 font-semibold">${price.toFixed(2)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button className="px-2 py-1 border rounded hover:cursor-pointer" onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button className="px-2 py-1 border rounded hover:cursor-pointer" onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                    +
                  </button>
                </div>
              </div>
            );
          })}

          <div className="text-right text-xl font-bold mt-4">Total: ${totalPrice.toFixed(2)}</div>
          <button
            className="mt-4 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-60"
            onClick={handleCheckout}
            disabled={checkoutLoading}
          >
            {checkoutLoading ? "Redirecting to checkout..." : "Checkout"}
          </button>
        </div>
      )}
    </div>
  );
}
