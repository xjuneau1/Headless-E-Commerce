// app/lib/cartClient.ts
import { computeCartCount, setCartCount } from "./cartCount";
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

  if (typeof window === "undefined") throw new Error("addToCart must run in the browser");

  let cartId = window.localStorage.getItem("cartId"); // ✅ UUID string

  // ✅ Try add-item using existing cartId (UUID)
  let res = await fetch("/api/cart/add-item", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(cartId ? { cartId } : {}),
      productId,
      quantity: qty,
      ...(variantId ? { variantId } : {}),
    }),
  });

  let json = await res.json().catch(() => null);

  // ✅ If the server says cart is invalid/not found, clear and retry to create a new one
  if (!res.ok && cartId) {
    const msg = String(json?.error || "").toLowerCase();
    const cartProblem =
      msg.includes("cart not found") ||
      msg.includes("invalid") ||
      msg.includes("cartentityid") ||
      msg.includes("not found");

    if (cartProblem) {
      window.localStorage.removeItem("cartId");
      cartId = null;

      res = await fetch("/api/cart/add-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          quantity: qty,
          ...(variantId ? { variantId } : {}),
        }),
      });

      json = await res.json().catch(() => null);
    }
  }

  if (!res.ok) {
    console.error("Add item failed:", json);
    throw new Error(json?.error || "Failed to add item to cart");
  }

  // Your add-item returns { cartId } (UUID)
  const returnedCartId = json?.cartId ? String(json.cartId) : null;
  if (returnedCartId) {
    window.localStorage.setItem("cartId", returnedCartId);
  }
  await getCart()
  return json;
}

export async function getCart() {
  const cartId = typeof window !== "undefined" ? window.localStorage.getItem("cartId") : null;
  if (!cartId) {
    setCartCount(0);
    return null;
  }

  const res = await fetch(`/api/cart/get?cartId=${encodeURIComponent(cartId)}`, {
    method: "GET",
    cache: "no-store",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    console.error("getCart failed:", json);
    setCartCount(0);
    return null;
  }

  const cart = json?.cart ?? null;
  setCartCount(computeCartCount(cart));
  return json as { cart: any | null };
}
