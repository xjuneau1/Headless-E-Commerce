"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CartResponse, CartLineItem, Cart } from "@/interfaces/Cart";

export default function CartPageClient() {
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingRemovalItem, setPendingRemovalItem] = useState<CartLineItem | null>(null);
  const [previousQuantity, setPreviousQuantity] = useState<number | null>(null);
  const [confirmClearCart, setConfirmClearCart] = useState<boolean>(false);

  const quantityUpdateTimers: Record<string, NodeJS.Timeout> = {};

  // ---- Utility to get numeric price ----
  const getItemPrice = (item: CartLineItem): number => {
    const priceRaw =
      item.calculated_price ?? item.price ?? item.sale_price ?? item.list_price ?? 0;

    const price = typeof priceRaw === "string" ? parseFloat(priceRaw) : priceRaw;
    return isNaN(price) ? 0 : price;
  };

  const allCartItems: CartLineItem[] = cart
    ? [...(cart.data.line_items.physical_items || []), ...(cart.data.line_items.digital_items || [])]
    : [];

  const totalPrice: number = allCartItems.reduce(
    (sum, item) => sum + getItemPrice(item) * item.quantity,
    0
  );

  // ----- Fetch cart -----
  const fetchCart = async (): Promise<void> => {
    const cartId = localStorage.getItem("cartId");
    if (!cartId) {
      setError("No cart found");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`/api/cart/get?cartId=${cartId}`);
      const text = await res.text();
      const data: CartResponse | null = text ? JSON.parse(text) : null;

      setCart(data?.data ? { data: data.data } : null);
    } catch (err: unknown) {
      console.error("Error fetching cart:", err);
      if (err instanceof Error) setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);
  //----- Checkout User -----//
  const handleCheckout = async () => {
    if (!cart?.data?.id) return;

    try {
      const res = await fetch("/api/cart/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartEntityId: cart.data.id }),
      });

      const data = await res.json();

      if (res.ok && data.checkoutUrl) {
        window.location.href = data.checkoutUrl; // redirect user to BigCommerce checkout
      } else {
        console.error("Checkout error:", data.error);
        alert("Failed to start checkout. Please try again.");
      }
    } catch (err) {
      console.error(err);
      alert("Server error starting checkout.");
    }
  };
  // ----- Update item on server -----
  const updateCartOnServer = async (lineItemId: string, quantity: number): Promise<void> => {
    if (!cart) return;

    const allItems = [...(cart.data.line_items.physical_items || []), ...(cart.data.line_items.digital_items || [])];
    const item = allItems.find((i) => i.id === lineItemId);
    if (!item) return;

    try {
      const res = await fetch("/api/cart/update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId: cart.data.id,
          lineItemId,
          quantity,
          product_id: item.product_id,
          variant_id: item.variant_id,
        }),
      });

      if (!res.ok) throw new Error("Failed to update item");

      const updatedCart: CartResponse = await res.json();
      setCart(updatedCart);
    } catch (err: unknown) {
      console.error("UPDATE ITEM ERROR:", err);
    }
  };

  // ----- Update quantity ----- //
  const updateQuantity = (lineItemId: string, quantity: number): void => {
    if (!cart) return;

    const allItems = [...(cart.data.line_items.physical_items || []), ...(cart.data.line_items.digital_items || [])];
    const item = allItems.find((i) => i.id === lineItemId);
    if (!item) return;

    if (quantity === 0) {
      setPendingRemovalItem(item);
      setPreviousQuantity(item.quantity);
      if (quantityUpdateTimers[lineItemId]) {
        clearTimeout(quantityUpdateTimers[lineItemId]);
        delete quantityUpdateTimers[lineItemId];
      }
      return;
    }

    // Update UI immediately
    setCart((prev) => {
      if (!prev) return prev;

      const updatedItems = allItems.map((i) => (i.id === lineItemId ? { ...i, quantity } : i));

      return {
        ...prev,
        data: {
          ...prev.data,
          line_items: {
            physical_items: updatedItems.filter((i) => i.variant_id),
            digital_items: updatedItems.filter((i) => !i.variant_id),
          },
        },
      };
    });

    // Debounce server update
    if (quantityUpdateTimers[lineItemId]) clearTimeout(quantityUpdateTimers[lineItemId]);
    quantityUpdateTimers[lineItemId] = setTimeout(() => {
      updateCartOnServer(lineItemId, quantity);
      delete quantityUpdateTimers[lineItemId];
    }, 400);
  };

  // ----- Confirm removal -----
  const confirmRemoveItem = async (): Promise<void> => {
    if (!pendingRemovalItem || !cart) return;

    try {
      const res = await fetch("/api/cart/update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId: cart.data.id,
          lineItemId: pendingRemovalItem.id,
          quantity: 0,
          product_id: pendingRemovalItem.product_id,
          variant_id: pendingRemovalItem.variant_id || undefined,
        }),
      });

      if (!res.ok && res.status !== 204) {
        const text = await res.text();
        console.error("Failed to remove item:", text);
        throw new Error("Failed to remove item from cart");
      }

      setCart((prev) => {
        if (!prev) return prev;

        const physical = prev.data.line_items.physical_items.filter((i) => i.id !== pendingRemovalItem.id);
        const digital = prev.data.line_items.digital_items.filter((i) => i.id !== pendingRemovalItem.id);

        if (physical.length === 0 && digital.length === 0) {
          localStorage.removeItem("cartId");
          return null;
        }

        return { ...prev, data: { ...prev.data, line_items: { physical_items: physical, digital_items: digital } } };
      });
    } catch (err: unknown) {
      console.error("REMOVE ITEM ERROR:", err);
    } finally {
      setPendingRemovalItem(null);
      setPreviousQuantity(null);
    }
  };

  // ----- Cancel removal -----
  const cancelRemoveItem = (): void => {
    if (!cart || !pendingRemovalItem || previousQuantity === null) return;

    const lineItemId = pendingRemovalItem.id;

    if (quantityUpdateTimers[lineItemId]) {
      clearTimeout(quantityUpdateTimers[lineItemId]);
      delete quantityUpdateTimers[lineItemId];
    }

    setCart((prev) => {
      if (!prev) return prev;

      const allItems = [...prev.data.line_items.physical_items, ...prev.data.line_items.digital_items];
      const updatedItems = allItems.map((i) =>
        i.id === lineItemId ? { ...i, quantity: previousQuantity } : i
      );

      return {
        ...prev,
        data: {
          ...prev.data,
          line_items: {
            physical_items: updatedItems.filter((i) => i.variant_id),
            digital_items: updatedItems.filter((i) => !i.variant_id),
          },
        },
      };
    });

    setPendingRemovalItem(null);
    setPreviousQuantity(null);
  };

  // ----- Clear cart -----
  const handleClearCart = async (): Promise<void> => {
    if (!cart) return;

    const allItems = [...cart.data.line_items.physical_items, ...cart.data.line_items.digital_items];

    try {
      for (const item of allItems) {
        if (!item.id || !item.product_id) continue;

        const res = await fetch("/api/cart/update", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cartId: cart.data.id,
            lineItemId: item.id,
            quantity: 0,
            product_id: item.product_id,
            variant_id: item.variant_id || undefined,
          }),
        });

        if (!res.ok && res.status !== 204) {
          const text = await res.text();
          console.error("Failed to remove item:", text);
          throw new Error("Failed to clear cart");
        }
      }

      setCart(null);
      localStorage.removeItem("cartId");
    } catch (err: unknown) {
      console.error("Clear cart error:", err);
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
      {/* ... confirmClearCart & pendingRemovalItem modals remain unchanged ... */}

      <h1 className="text-2xl font-bold mb-6">Your Cart</h1>

      {allCartItems.length > 0 && (
        <button
          className="mb-4 px-4 py-2 border rounded max-w-max hover:cursor-pointer"
          onClick={() => setConfirmClearCart(true)}
        >
          Clear Cart
        </button>
      )}

      {allCartItems.length === 0 ? (
        <p className="w-full text-center">Your cart is empty.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {allCartItems.map((item: CartLineItem) => {
            const price = getItemPrice(item);
            return (
              <div key={item.id} className="flex items-center justify-between border rounded-lg p-4 shadow-sm">
                <div className="flex items-center gap-4">
                  {item.image_url && (
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      width={200}
                      height={200}
                      className="w-20 h-20 object-cover rounded"
                    />
                  )}
                  <div>
                    <a href={item.url || "#"} className="font-semibold hover:underline">
                      {item.name}
                    </a>
                    <p className="text-gray-600 text-sm">SKU: {item.sku}</p>
                    <p className="text-gray-800 font-semibold">${price.toFixed(2)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="px-2 py-1 border rounded hover:cursor-pointer"
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                  >
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    className="px-2 py-1 border rounded hover:cursor-pointer"
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}

          <div className="text-right text-xl font-bold mt-4">Total: ${totalPrice.toFixed(2)}</div>
          <button
            className="mt-4 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
            onClick={handleCheckout}
          >
            Proceed to Checkout
          </button>
        </div>
      )}
    </div>
  );
}