"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { getCart } from "./cartClient";

export function useCart() {
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState<Boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<Boolean>(false);

  const unitPriceMap = useRef<Record<string, number>>({});
  const timers = useRef<Record<string, NodeJS.Timeout>>({});
  const updatingRef = useRef(false);

  // Fetch cart from server
  const fetchCart = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getCart();
      const nextCart = data?.cart ?? null;
      setCart(nextCart);

      // build unit price map
      if (nextCart?.lineItems) {
        const allItems = [
          ...(nextCart.lineItems.physicalItems ?? []),
          ...(nextCart.lineItems.digitalItems ?? []),
        ];
        const map: Record<string, number> = {};
        for (const i of allItems) {
          const qty = Math.max(1, Number(i.quantity) || 1);
          const lineTotal = i.extendedSalePrice?.value ?? i.extendedListPrice?.value ?? 0;
          map[String(i.entityId)] = lineTotal / qty;
        }
        unitPriceMap.current = map;
      } else {
        unitPriceMap.current = {};
      }
    } catch (err) {
      console.error("Error fetching cart:", err);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const onUpdated = () => fetchCart();
    const onOpen = () => setDropdownOpen(true);

    window.addEventListener('cart:updated', onUpdated);
    window.addEventListener('cart:open', onOpen);

    return () => {
      window.removeEventListener('cart:updated', onUpdated);
      window.removeEventListener('cart:open', onOpen);
    };
  }, [fetchCart]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  // Optimistic patch helper
  const patchQty = useCallback(
    (lineItemId: string, newQty: number) => {
      if (!cart?.lineItems) return cart;
      return {
        ...cart,
        lineItems: {
          physicalItems:
            cart.lineItems.physicalItems?.map((i: any) =>
              String(i.entityId) === lineItemId ? { ...i, quantity: newQty } : i
            ) ?? [],
          digitalItems:
            cart.lineItems.digitalItems?.map((i: any) =>
              String(i.entityId) === lineItemId ? { ...i, quantity: newQty } : i
            ) ?? [],
        },
      };
    },
    [cart]
  );

  // Update quantity
  const updateQuantity = useCallback(
    (lineItemId: string, newQty: number) => {
      if (!cart) return;

      // Optimistic UI update
      setCart(patchQty(lineItemId, newQty));

      // Debounce
      if (timers.current[lineItemId]) clearTimeout(timers.current[lineItemId]);

      timers.current[lineItemId] = setTimeout(async () => {
        updatingRef.current = true;

        try {
          const allItems = [
            ...(cart.lineItems.physicalItems ?? []),
            ...(cart.lineItems.digitalItems ?? []),
          ];
          const item = allItems.find((i: any) => String(i.entityId) === lineItemId);
          if (!item) throw new Error("Line item not found");

          const body: any = {
            cartId: cart.entityId,
            lineItemId: item.entityId,
            quantity: newQty,
          };

          if (Number.isFinite(item.productEntityId)) body.productEntityId = item.productEntityId;
          if (Number.isFinite(item.variantEntityId)) body.variantEntityId = item.variantEntityId;
          else if (item.sku) body.sku = item.sku;

          const res = await fetch("/api/cart/update", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });

          if (!res.ok) {
            const json = await res.json().catch(() => null);
            throw new Error(json?.error || "Cart update failed");
          }

          await fetchCart(); // sync UI with server
          setDropdownOpen(true);
        } catch (err) {
          console.error("Error updating cart:", err);
          await fetchCart(); // revert optimistic update
        } finally {
          updatingRef.current = false;
        }
      }, 400);
    },
    [cart, patchQty, fetchCart]
  );

  // Remove item
  const removeItem = useCallback(
    async (lineItemId: string) => {
      if (!cart) return;

      // Optimistic remove
      setCart((prev: any) => {
        if (!prev?.lineItems) return prev;
        const filterItems = (items: any[]) => items.filter((i) => String(i.entityId) !== lineItemId);
        return {
          ...prev,
          lineItems: {
            physicalItems: filterItems(prev.lineItems.physicalItems ?? []),
            digitalItems: filterItems(prev.lineItems.digitalItems ?? []),
          },
        };
      });

      try {
        const allItems = [
          ...(cart.lineItems.physicalItems ?? []),
          ...(cart.lineItems.digitalItems ?? []),
        ];
        const item = allItems.find((i: any) => String(i.entityId) === lineItemId);
        if (!item) throw new Error("Line item not found");

        const body: any = {
          cartId: cart.entityId,
          lineItemId: item.entityId,
        };

        const res = await fetch("/api/cart/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, quantity: 0 }), // quantity 0 triggers deletion
        });

        if (!res.ok) {
          const json = await res.json().catch(() => null);
          throw new Error(json?.error || "Cart removal failed");
        }

        await fetchCart(); // sync UI with server
        //setDropdownOpen(true);
      } catch (err) {
        console.error("Error removing item:", err);
        await fetchCart(); // revert optimistic remove
      }
    },
    [cart, fetchCart]
  );

  const cartCount = useMemo(() => {
    if (!cart?.lineItems) return 0;
    const allItems = [
      ...(cart.lineItems.physicalItems ?? []),
      ...(cart.lineItems.digitalItems ?? []),
    ];
    return allItems.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
  }, [cart]);

  return {
    cart,
    loading,
    fetchCart,
    updateQuantity,
    removeItem,
    unitPriceMap,
    cartCount,
    dropdownOpen,
    setDropdownOpen,
  };
}