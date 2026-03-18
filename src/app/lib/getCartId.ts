export function getCartId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("cartId"); 
}
