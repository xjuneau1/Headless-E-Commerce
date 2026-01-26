import type { CartResponse } from "@/interfaces/Cart";

function isNumericCartEntityId(value: string) {
  // GraphQL cart entityId should be numeric (stored as a string in localStorage)
  return /^[0-9]+$/.test(value.trim());
}

export async function addToCart({
  productId,
  quantity = 1,
  variantId,
}: {
  productId: number;
  quantity?: number;
  variantId?: number;
}) {
  if (!Number.isFinite(productId)) throw new Error("productId is required");
  const qty = Math.max(1, Number(quantity) || 1);

  try {
    if (typeof window === "undefined") throw new Error("addToCart must run in the browser");

    let existingCartId = window.localStorage.getItem("cartId");

    // ✅ If we accidentally stored a REST UUID, purge it
    if (existingCartId && !isNumericCartEntityId(existingCartId)) {
      console.warn("Non-numeric cartId found (likely REST UUID). Clearing:", existingCartId);
      window.localStorage.removeItem("cartId");
      existingCartId = null;
    }

    // Attempt 1: use cartId if we have it
    let addRes = await fetch(`/api/cart/add-item`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(existingCartId ? { cartId: existingCartId } : {}),
        productId,
        quantity: qty,
        ...(variantId ? { variantId } : {}),
      }),
    });

    let json = await addRes.json().catch(() => null);

    // If server rejects cartId because it's invalid/mismatched, retry without cartId
    if (!addRes.ok && existingCartId) {
      const msg = String(json?.error || "");
      const looksLikeCartIdProblem =
        msg.toLowerCase().includes("invalid cartid") ||
        msg.toLowerCase().includes("cartentityid") ||
        msg.toLowerCase().includes("cart not found");

      if (looksLikeCartIdProblem) {
        window.localStorage.removeItem("cartId");

        addRes = await fetch(`/api/cart/add-item`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId,
            quantity: qty,
            ...(variantId ? { variantId } : {}),
          }),
        });

        json = await addRes.json().catch(() => null);
      }
    }

    if (!addRes.ok) {
      console.error("Add item failed:", json);
      throw new Error(json?.error || "Failed to add item to cart");
    }

    // ✅ Store ONLY numeric cart entityId
    const returnedCartId: string | undefined = json?.cartId ? String(json.cartId) : undefined;

    if (returnedCartId && typeof window !== "undefined") {
      window.localStorage.setItem("cartId", returnedCartId);
    }

    return json;
  } catch (err) {
    console.error("addToCart error:", err);
    throw err;
  }
}

/**
 * Fetch cart (expects numeric cart entityId).
 */
export async function getCart() {
  const cartId =
    typeof window !== "undefined" ? window.localStorage.getItem("cartId") : null;

  if (!cartId) return null;

  const res = await fetch(`/api/cart/get?cartId=${encodeURIComponent(cartId)}`, {
    method: "GET",
    cache: "no-store",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    console.error("getCart failed:", json);
    return null;
  }

  return json as { cart: any | null };
}
