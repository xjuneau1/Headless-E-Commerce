"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import { FaTrashAlt } from "react-icons/fa";
import { useCartContext } from "@/app/lib/cartProvider";
import toProductUrl from "@/app/lib/utils/toProductUrl";
import { siteConfig } from "@/app/lib/siteConfig";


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
  unitPrice: number;
  productPath?: string;
  variantDetails: string[];
  hasVariantDetails: boolean;
};

export default function CartPageClient() {
  const {
    cart,
    loading,
    updateQuantity,
    removeItem,
    unitPriceMap,
  } = useCartContext();

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  

  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
        typeof window !== "undefined" && key
          ? localStorage.getItem(`variantLabel:${key}`) || ""
          : "";

      const serverVariantLabel = Array.isArray(i.selectedOptions)
        ? i.selectedOptions
            .map((opt: any) => {
              const name = String(opt?.name ?? "").trim();
              const value = String(opt?.value ?? "").trim();
              if (!name && !value) return null;
              if (name && value) return `${name}: ${value}`;
              return name || value;
            })
            .filter(Boolean)
            .join(" / ")
        : "";

          const variantLabel = serverVariantLabel || storedLabel || undefined;
          const variantDetails = variantLabel
          ? variantLabel
            .split(" / ")
            .map((part:any) => part.trim())
            .filter(Boolean)
          : [];

          const hasVariantDetails = variantDetails.some((detail:any) => detail.includes(":"));

      const qty = Math.max(1, Number(i.quantity) || 1);
      const lineTotalRaw =
        i.extendedSalePrice?.value ?? i.extendedListPrice?.value ?? 0;

      const cachedUnit = unitPriceMap.current[id];

      const unitPrice =
        typeof cachedUnit === "number"
          ? cachedUnit
          : Number(lineTotalRaw) / qty;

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
        variantLabel,
        extendedSalePrice: i.extendedSalePrice ?? undefined,
        extendedListPrice: i.extendedListPrice ?? undefined,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
        productPath: i.productPath ?? i.path ?? undefined,
        variantDetails,
        hasVariantDetails,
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

  const totalPrice = allCartItems.reduce(
    (sum, item) => sum + getLineTotal(item),
    0
  );

  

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
      if (!redirectUrls)
        throw new Error("Missing redirectUrls in checkout response");

      const checkoutUrl =
        redirectUrls?.cartUrl || redirectUrls?.checkout_url;

      if (!checkoutUrl)
        throw new Error("Missing checkoutUrl or checkout_url");

      const url = new URL(checkoutUrl);
      const allowedHostnames = new Set([
        ...siteConfig.checkoutHosts,
        window.location.host,
      ]);
      const isTrustedBigCommerceHost = url.host.endsWith(".mybigcommerce.com");

      if (!isTrustedBigCommerceHost && !allowedHostnames.has(url.host)) {
        throw new Error(
          `Refusing to redirect to unexpected host: ${url.host}`
        );
      }

      window.localStorage.clear();
      window.location.href = checkoutUrl;
    } catch (error) {
      console.error(error);
    } finally {
      setCheckoutLoading(false);
    }
  };

  

  if (loading)
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-white px-4">
        <div className="border border-black/10 bg-[#FBFCFE] px-6 py-4 shadow-sm">
          <p className="font-semibold uppercase tracking-[0.08em] text-[#1E3A5F]">Loading cart...</p>
        </div>
      </div>
    );

  

  if (!cart)
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-white px-6">
        <div className="w-full max-w-lg border border-black/10 bg-white p-8 text-center shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
            Your Cart
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[#1E3A5F]">Your cart is empty</h1>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            {siteConfig.catalog.emptyCartDescription}
          </p>
          <a
            href="/products"
            className="mt-6 inline-flex bg-[#1E3A5F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#162E4B]"
          >
            View Products
          </a>
        </div>
      </div>
    );

  

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-8 md:py-10" style={{ contain: 'layout style paint' }}>
        <div className="mb-8 border-b border-black/5 pb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
            Review and Checkout
          </p>
          <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-3xl font-semibold leading-tight text-[#1E3A5F] md:text-4xl">Shopping Cart</h1>
              <p className="mt-2 text-sm leading-6 text-gray-600 md:text-base">
                {allCartItems.length} item{allCartItems.length === 1 ? "" : "s"} ready for checkout.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center justify-center border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E3A5F] transition hover:bg-[#F4F8FC]"
            >
              Continue shopping
            </Link>
          </div>
        </div>

        <div className="grid auto-rows-max grid-cols-1 gap-8 lg:grid-cols-3" style={{ contain: 'layout' }}>
          <div className="lg:col-span-2 flex flex-col gap-4">
            {allCartItems.map((item) => {
              const unitPrice = getUnitPrice(item);
              const id = item.id;
              const isPendingDelete = pendingDeleteId === id;
              return isPendingDelete ? (
                <div key={item.id} className="flex min-h-[140px] flex-col gap-4 border border-black/10 bg-white p-4 shadow-sm md:p-5 sm:flex-row sm:items-center">
                  <div className="flex w-full flex-col gap-3 border border-red-200 bg-red-50/80 p-4">
                    <div className="text-sm font-semibold uppercase tracking-[0.08em] text-red-700">Remove this item from your cart?</div>
                    <div className="flex gap-2">
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeItem(id); setPendingDeleteId(null); }} className="bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-red-700">Remove</button>
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPendingDeleteId(null); }} className="border border-black/10 px-3 py-2 text-sm font-semibold text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F8FC]">Cancel</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={item.id}
                  className="group flex min-h-[220px] flex-col bg-white p-5 transition duration-300 hover:-translate-y-[2px] hover:shadow-md md:min-h-[200px] md:p-6 hover:cursor-pointer"
                >
                  <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-6">
                    <Link
                      href={item.productEntityId ? `${toProductUrl(item.productPath)}?id=${item.productEntityId}` : "#"}
                      className="flex min-w-0 flex-1 items-start gap-4 md:gap-5"
                    >
                      <div className="relative h-28 w-28 shrink-0 overflow-hidden border border-black/10 bg-[#FBFCFE] md:h-36 md:w-36">
                        {item.image_url ? (
                          <Image
                            src={item.image_url}
                            alt={item.name}
                            fill
                            priority
                            loading="eager"
                            className="object-contain p-3 md:p-4"
                            sizes="(min-width: 768px) 144px, 112px"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-gray-400">
                            No image
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col justify-center">
                        <div className="line-clamp-3 break-words text-xl font-semibold leading-tight text-[#1E3A5F] md:text-[1.35rem]">
                          {item.name}
                        </div>

                        {item.hasVariantDetails ? (
                          <div className="mt-3 flex flex-wrap gap-2 text-xs leading-tight text-gray-500 md:text-sm">
                            {item.variantDetails.length > 0 ? (
                              item.variantDetails.map((detail, idx) => (
                                <div
                                  key={`${item.id}-variant-${idx}`}
                                  className="border border-black/10 bg-[#F4F8FC] px-3 py-1.5 font-medium text-[#35597E]"
                                >
                                  {detail}
                                </div>
                              ))
                            ) : (
                              <div className="border border-black/10 bg-[#F4F8FC] px-3 py-1.5 font-medium text-[#35597E]">
                                {item.variantLabel}
                              </div>
                            )}
                          </div>
                        ) : item.sku ? (
                          <div className="mt-3 w-full text-sm leading-tight text-gray-500">
                            <div className="inline-flex border border-black/10 bg-[#F4F8FC] px-3 py-1.5 font-medium text-[#35597E]">
                              Click product to view details
                            </div>
                          </div>
                        ) : null}

                      </div>
                    </Link>

                    <div className="flex flex-col items-start gap-3 md:min-w-[132px] md:items-end">
                      <div className="flex items-center gap-3 self-start md:grid md:grid-cols-[auto_auto_auto] md:grid-rows-2 md:gap-x-3 md:gap-y-2">
                      <button
                        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onClick={(e) => { e.stopPropagation(); if (item.quantity > 1) { updateQuantity(item.id, item.quantity - 1); } else { setPendingDeleteId(item.id); } }}
                        className="flex h-9 w-9 items-center justify-center border border-black/10 text-lg text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F8FC] sm:h-8 sm:w-8 sm:text-base md:col-start-1 md:row-start-1"
                      >
                        –
                      </button>

                      <div className="flex min-h-9 min-w-12 items-center justify-center border border-black/10 px-3 text-sm font-semibold text-gray-900 sm:min-h-8 sm:min-w-11 sm:text-sm md:col-start-2 md:row-start-1">
                        {item.quantity}
                      </div>

                      <button
                        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onClick={(e) => { e.stopPropagation(); updateQuantity(item.id, item.quantity + 1); }}
                        className="flex h-9 w-9 items-center justify-center border border-black/10 text-lg text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F8FC] sm:h-8 sm:w-8 sm:text-base md:col-start-3 md:row-start-1"
                      >
                        +
                      </button>

                      <button
                        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onClick={(e) => { e.stopPropagation(); setPendingDeleteId(item.id); }}
                        type="button"
                        title="Remove item"
                        aria-label={`Remove ${item.name} from cart`}
                        className="inline-flex h-10 w-10 items-center justify-center border border-red-300 bg-white text-red-600 transition hover:cursor-pointer hover:bg-red-50 sm:h-9 sm:w-9 md:col-start-3 md:row-start-2"
                      >
                        <FaTrashAlt className="text-sm text-red-600 sm:text-xs" />
                      </button>
                    </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-black/10 pt-4">
                    <div />

                    <div className="text-right">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                        Unit Price
                      </div>
                      <div className="mt-1 text-lg font-bold text-[#1E3A5F] md:text-xl">
                        ${unitPrice.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-1">
            <div className="sticky top-28 min-h-[280px] border border-black/10 bg-[#FBFCFE] p-5 shadow-sm md:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                Summary
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-[#1E3A5F]">
                Order Summary
              </h2>

              <div className="mt-5 flex items-center justify-between text-sm text-gray-700">
                <span>Subtotal ({allCartItems.length} item{allCartItems.length === 1 ? "" : "s"})</span>
                <span className="font-semibold text-[#1E3A5F]">
                  ${totalPrice.toFixed(2)}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between text-sm text-gray-700">
                <span>Shipping</span>
                <span className="font-semibold">Calculated at checkout</span>
              </div>

              <p className="mt-3 text-xs text-gray-500">Taxes & shipping calculated at checkout.</p>

              <div className="my-5 border-t border-black/10" />

              <div className="flex items-center justify-between">
                <span className="font-semibold text-gray-900">
                  Total
                </span>
                <span className="text-xl font-bold text-[#1E3A5F]">
                  ${totalPrice.toFixed(2)}
                </span>
              </div>

              <button
                className="mt-5 w-full bg-[#1E3A5F] px-5 py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-[#162E4B] disabled:cursor-not-allowed disabled:opacity-60"
                onClick={handleCheckout}
                disabled={checkoutLoading}
              >
                {checkoutLoading
                  ? "Redirecting to checkout…"
                  : "Checkout"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
