// app/lib/cartClient.ts
import { computeCartCount, setCartCount } from "./cartCount";

type CartApiError = {
  error: string;
  code: string;
  message?: string;
  status?: number;
  raw?: any;
};

async function safeReadJson(res: Response): Promise<any | null> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function safeReadText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "";
  }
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
  if (!Number.isFinite(productId)) {
    throw { error: "productId is required", code: "MISSING_PRODUCT" } satisfies CartApiError;
  }

  const qty = Math.max(1, Number(quantity) || 1);

  if (typeof window === "undefined") {
    throw { error: "addToCart must run in the browser", code: "BROWSER_ONLY" } satisfies CartApiError;
  }

  let cartId = window.localStorage.getItem("cartId"); // UUID string

  const postAddItem = async (payload: any) => {
    const res = await fetch("/api/cart/add-item", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await safeReadJson(res);

    if (!res.ok) {
      // If server didn't return JSON, grab a small text snippet for debugging
      if (!json) {
        const text = await safeReadText(res);
        const err: CartApiError = {
          error: "Add item failed (non-JSON response)",
          code: "NON_JSON_RESPONSE",
          status: res.status,
          message: text ? text.slice(0, 300) : res.statusText,
        };
        throw err;
      }

      const err: CartApiError = {
        error: json?.error ?? "Failed to add item to cart",
        code: json?.code ?? "ADD_FAILED",
        message: json?.message,
        status: res.status,
        raw: json,
      };
      throw err;
    }

    return json as { cartId?: string };
  };

  try {
    // attempt using existing cartId
    const json = await postAddItem({
      ...(cartId ? { cartId } : {}),
      productId,
      quantity: qty,
      ...(variantId ? { variantId } : {}),
    });

    const returnedCartId = json?.cartId ? String(json.cartId) : null;
    if (returnedCartId) window.localStorage.setItem("cartId", returnedCartId);

    await getCart();
    window.dispatchEvent(new Event("cart:updated"));

    return json;
  } catch (err: any) {
    // retry only if cart invalid
    if (err?.code === "CART_INVALID" && cartId) {
      window.localStorage.removeItem("cartId");
      cartId = null;

      const json = await postAddItem({
        productId,
        quantity: qty,
        ...(variantId ? { variantId } : {}),
      });

      const returnedCartId = json?.cartId ? String(json.cartId) : null;
      if (returnedCartId) window.localStorage.setItem("cartId", returnedCartId);

      await getCart();
      window.dispatchEvent(new Event("cart:updated"));

      return json;
    }

    // bubble up structured error
    throw err;
  }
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

  const json = await safeReadJson(res);

  if (!res.ok) {
    console.error("getCart failed:", json);
    setCartCount(0);
    return null;
  }

  const cart = json?.cart ?? null;
  setCartCount(computeCartCount(cart));
  return json as { cart: any | null };
}