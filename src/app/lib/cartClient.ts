
type CartApiError = {
  error: string;
  code: string;
  message?: string;
  status?: number;
  raw?: any;
};

function isVariantRequiredMessage(msg: string): boolean {
  const s = msg.toLowerCase();
  return (
    s.includes("variant id is required") ||
    (s.includes("has options") && s.includes("required")) ||
    (s.includes("option") && (s.includes("required") || s.includes("please select"))) ||
    s.includes("must choose") ||
    s.includes("must select")
  );
}

function toCartError(err: CartApiError): Error & { code?: string; status?: number; raw?: any } {
  const readable = err.message || err.error || "Failed to add item to cart";
  const normalizedCode =
    err.code === "VARIANT_REQUIRED" || isVariantRequiredMessage(readable)
      ? "VARIANT_REQUIRED"
      : err.code;
  const wrapped = new Error(readable) as Error & {
    code?: string;
    status?: number;
    raw?: any;
  };
  wrapped.code = normalizedCode;
  wrapped.status = err.status;
  wrapped.raw = err.raw;
  return wrapped;
}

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
    throw toCartError({ error: "productId is required", code: "MISSING_PRODUCT" });
  }

  const qty = Math.max(1, Number(quantity) || 1);

  if (typeof window === "undefined") {
    throw toCartError({ error: "addToCart must run in the browser", code: "BROWSER_ONLY" });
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
        throw toCartError(err);
      }

      const err: CartApiError = {
        error: json?.error ?? "Failed to add item to cart",
        code: json?.code ?? "ADD_FAILED",
        message: json?.message,
        status: res.status,
        raw: json,
      };
      throw toCartError(err);
    }
    window.dispatchEvent(new CustomEvent("cart:updated"));
    window.dispatchEvent(new Event("cart:open"));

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
      return json;
    }

    // bubble up structured error
    throw err;
  }
}

export async function getCart() {
  const cartId =
    typeof window !== "undefined"
      ? window.localStorage.getItem("cartId")
      : null;

  if (!cartId) return null;

  const res = await fetch(
    `/api/cart/get?cartId=${encodeURIComponent(cartId)}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );

  const json = await safeReadJson(res);

  if (!res.ok) {
    // A stale cart id is expected sometimes (expired/invalid carts).
    if (typeof window !== "undefined" && (res.status === 400 || res.status === 404)) {
      window.localStorage.removeItem("cartId");
    }

    if (process.env.NODE_ENV !== "production") {
      const details = json && Object.keys(json).length > 0 ? json : { status: res.status };
      console.warn("getCart request not ok:", details);
    }

    return null;
  }

  return json as { cart: any | null };
}