export function computeCartCount(cart: any | null): number {
  if (!cart) return 0;
  const physical = cart?.lineItems?.physicalItems ?? [];
  const digital = cart?.lineItems?.digitalItems ?? [];

  const sumQty = (arr: any[]) =>
    arr.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

  return sumQty(physical) + sumQty(digital);
}

export function setCartCount(count: number) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("cartCount", String(Math.max(0, count)));
  window.dispatchEvent(new Event("cart:updated"));
}

export function getCartCount(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem("cartCount");
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}
