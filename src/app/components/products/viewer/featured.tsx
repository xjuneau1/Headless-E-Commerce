"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { addToCart } from "@/app/lib/cartClient";
type ShowModalOpts = { startOnSuccess?: boolean };
type ButtonMode = "default" | "select" | "loading";
export default function Featured({
  featured,
  handleShowModal,
}: {
  featured: StorefrontProduct[];
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts) => void;
}) {
  if (!featured || featured.length === 0) return null;
  const [adding, setAdding] = useState<Record<number, boolean>>({});

  // ✅ Button label override (per product)
  const [quickAddMsg, setQuickAddMsg] = useState<Record<number, string>>({});

  // ✅ Button visual mode (per product)
  const [quickAddMode, setQuickAddMode] = useState<Record<number, ButtonMode>>({});

  // Keep timeout handles so we can cancel/replace them
  const timersRef = useRef<Record<number, { clear?: number; open?: number }>>({});

  const clearTimersFor = (productId: number) => {
    const t = timersRef.current[productId];
    if (t?.clear) window.clearTimeout(t.clear);
    if (t?.open) window.clearTimeout(t.open);
    delete timersRef.current[productId];
  };

  const clearQuickUiFor = (productId: number) => {
    clearTimersFor(productId);

    setQuickAddMsg((prev) => {
      if (!prev[productId]) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });

    setQuickAddMode((prev) => {
      if (!prev[productId]) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  const setSelectOptionsUiFor = (productId: number) => {
    // Cancel any previous timers for this product
    clearTimersFor(productId);

    // Set button label + style immediately
    setQuickAddMsg((prev) => ({ ...prev, [productId]: "Select Options" }));
    setQuickAddMode((prev) => ({ ...prev, [productId]: "select" }));

    // After a short delay, show the modal (keeps your "see the label change" effect)
    const open = window.setTimeout(() => {
      setQuickAddMode((prev) => ({ ...prev, [productId]: "loading" })); // visual cue "something is happening"
      handleShowModal(true, productId);
    }, 1500);

    // Auto-revert back to normal after a bit (your original 3.5s vibe)
    const clear = window.setTimeout(() => {
      clearQuickUiFor(productId);
    }, 3500);

    timersRef.current[productId] = { open, clear };
  };

  // Reset page + indices when product list changes
  useEffect(() => {
    // also clear any per-product UI state (prevents stale "Select Options" after filters/pagination)
    setQuickAddMsg({});
    setQuickAddMode({});
    timersRef.current = {};
  }, [featured]);

  const handleQuickAdd = async (e: React.MouseEvent, p: StorefrontProduct) => {
    e.stopPropagation();

    const productId = p.entityId;

    // If the button is already in "select/loading" state, treat click as "open modal now"
    const mode = quickAddMode[productId];
    if (mode === "select" || mode === "loading") {
      clearQuickUiFor(productId);
      handleShowModal(true, productId);
      return;
    }

    try {
      setAdding((prev) => ({ ...prev, [productId]: true }));
      await addToCart({ productId, quantity: 1 });

      window.dispatchEvent(new Event("cart:open"));
    } catch (err: any) {
      console.error("Quick add failed (structured):", err);

      if (err?.code === "VARIANT_REQUIRED") {
        // ✅ Change button label + style, then open modal after a short delay
        setSelectOptionsUiFor(productId);
        return;
      }

      // For generic failures, you can optionally flash a label too (no modal)
      // (If you prefer NO label changes on generic failures, delete this block.)
      clearTimersFor(productId);
      setQuickAddMsg((prev) => ({ ...prev, [productId]: "Try Again" }));
      setQuickAddMode((prev) => ({ ...prev, [productId]: "select" }));
      timersRef.current[productId] = {
        clear: window.setTimeout(() => clearQuickUiFor(productId), 2000),
      };
    } finally {
      setAdding((prev) => ({ ...prev, [productId]: false }));
    }
  };

  const getButtonClasses = (productId: number) => {
    const mode = quickAddMode[productId] ?? "default";
    const isBusy = !!adding[productId] || mode === "loading";

    if (mode === "select") {
      return `
        px-4 py-2 rounded-xl
        bg-amber-500 hover:bg-amber-600 text-white
        shadow-sm hover:shadow-md transition
        hover:scale-[1.03]
        ring-2 ring-amber-300/70
      `;
    }

    if (mode === "loading") {
      return `
        px-4 py-2 rounded-xl
        bg-amber-500 text-white
        shadow-sm transition
        opacity-95
        cursor-wait
      `;
    }

    // default
    return `
      px-4 py-2 rounded-xl
      bg-black hover:bg-blue-600 text-white
      shadow-sm hover:shadow-md transition hover:scale-[1.03]
      disabled:opacity-60 hover:cursor-pointer
      ${isBusy ? "cursor-wait" : ""}
    `;
  };

  const getButtonLabel = (productId: number) => {
    const override = quickAddMsg[productId];
    if (typeof override === "string" && override.trim().length > 0) return override.trim();
    return adding[productId] ? "Adding…" : "Add to Cart";
  };

  return (
    <>
      {featured.length === 1 && (
        <div className="flex flex-col md:flex-row p-4 justify-center mb-16">

          {featured.map((product) => (
            <FeaturedCard
              handleQuickAdd={handleQuickAdd}
              getButtonClasses={getButtonClasses}
              getButtonLabel={getButtonLabel}
              adding={adding}
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="large"
            />
          ))}
        </div>
      )}

      {featured.length > 1 && featured.length < 3 && (
        <div className="flex flex-col md:flex-row p-4 gap-8 justify-center w-full mb-16">
          {featured.map((product) => (
            <FeaturedCard
              handleQuickAdd={handleQuickAdd}
              getButtonClasses={getButtonClasses}
              getButtonLabel={getButtonLabel}
              adding={adding}
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="large"
            />
          ))}
        </div>
      )}

      {featured.length >= 3 && (
        <div className="flex flex-col justify-center p-2 w-full mb-16">
          {/* ✅ make cards horizontally scrollable on small screens */}
          <div className="flex flex-row gap-6 w-full overflow-x-auto pb-3 justify-start md:justify-center scroll-smooth">
            {featured.map((product) => (
              <div key={product.entityId} className="min-w-[320px] md:min-w-0 md:w-1/3">
                <FeaturedCard
                  handleQuickAdd={handleQuickAdd}
                  getButtonClasses={getButtonClasses}
                  getButtonLabel={getButtonLabel}
                  adding={adding}
                  key={product.entityId}
                  product={product}
                  handleShowModal={handleShowModal}
                  size="small"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function FeaturedCard({
  adding,
  getButtonClasses,
  getButtonLabel,
  product,
  size,
  handleShowModal,
  handleQuickAdd,
}: {
  adding: Record<number, boolean>,
  getButtonClasses: (productId: number) => string;
  getButtonLabel: (productId: number) => React.ReactNode;
  product: StorefrontProduct;
  size: "small" | "large";
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts) => void;
  handleQuickAdd: (e: React.MouseEvent, p: StorefrontProduct) => void;
}) {
  const frame = size === "small" ? 220 : 260; // image frame size (consistent)
  const padding = size === "small" ? "p-5" : "p-6";
  const titleSize = size === "small" ? "text-lg" : "text-xl";
  const minH = size === "small" ? "min-h-[620px]" : "min-h-[660px]";

  const images = (product.images?.edges ?? [])
    .map((e) => e?.node)
    .filter((n): n is { url: string; altText?: string; isDefault?: boolean } => !!n?.url);

  // fallback to defaultImage if edges empty
  const normalizedImages =
    images.length > 0
      ? images
      : product.defaultImage?.url
        ? [{ url: product.defaultImage.url, altText: product.defaultImage.altText, isDefault: true }]
        : [];

  const defaultIdx = Math.max(0, normalizedImages.findIndex((img) => img.isDefault));
  const [currentIndex, setCurrentIndex] = useState(defaultIdx);

  const total = normalizedImages.length;
  const currentImg = total ? normalizedImages[currentIndex] : null;

  const nextImage = () => {
    if (total <= 1) return;
    setCurrentIndex((i) => (i + 1) % total);
  };

  const prevImage = () => {
    if (total <= 1) return;
    setCurrentIndex((i) => (i - 1 + total) % total);
  };

  const description = (product.description ?? "")
    .replace(/<[^>]*>/g, "")
    .slice(0, 110);

  const price =
    product.prices?.salePrice?.value ??
    product.prices?.price?.value ??
    null;

  // const quickAdd = async (e: React.MouseEvent) => {
  //   e.stopPropagation();
  //   try {
  //     setAdding(true);
  //     await addToCart({ productId: product.entityId, quantity: 1 });
  //     handleShowModal(true, product.entityId, { startOnSuccess: true }); // ✅ open success
  //   } catch (err) {
  //     console.error("Quick add failed:", err);
  //     // Optional: open modal product step instead
  //     handleShowModal(true, product.entityId, { startOnSuccess: false });
  //   } finally {
  //     setAdding(false);
  //   }
  // };



  return (
    <div
      onClick={() => handleShowModal(true, product.entityId, { startOnSuccess: false })}
      className={`
        group relative w-full h-full rounded-2xl ${padding}
        border border-black/10 bg-white
        shadow-sm hover:shadow-md transition
        flex flex-col ${minH}
        hover:cursor-pointer
      `}
    >
      {/* TITLE */}
      <div className="min-h-[56px] flex items-center justify-center">
        <h2 className={`${titleSize} text-center font-semibold leading-snug max-h-[3rem] overflow-hidden`}>
          {product.name}
        </h2>
      </div>

      {/* IMAGE */}
      <div className="mt-3 w-full flex justify-center">
        <div
          className="relative rounded-2xl bg-gray-50 border border-black/5 shadow-inner overflow-hidden"
          style={{ width: frame, height: frame }}
          onClick={(e) => e.stopPropagation()}
        >
          {currentImg?.url ? (
            <Image
              fill
              src={currentImg.url}
              alt={currentImg.altText ?? product.defaultImage?.altText ?? product.name}
              className="object-contain p-3"
              sizes={`${frame}px`}
            />
          ) : (
            <div className="w-full h-full bg-gray-200 flex items-center justify-center text-sm text-gray-500">
              No image
            </div>
          )}
        </div>
      </div>

      {/* ARROWS */}
      <div className="mt-3 h-[44px] flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {total > 1 ? (
          <div className="flex items-center">
            <button
              onClick={prevImage}
              className="m-2 p-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow hover:scale-105 transition"
              type="button"
              title="Previous image"
            >
              <FaArrowLeft />
            </button>

            <span className="text-xs text-gray-500 w-[64px] text-center">{`${currentIndex + 1}/${total}`}</span>

            <button
              onClick={nextImage}
              className="m-2 p-2 rounded-xl border border-black/10 bg-white shadow-sm hover:shadow hover:scale-105 transition"
              type="button"
              title="Next image"
            >
              <FaArrowRight />
            </button>
          </div>
        ) : (
          <div className="opacity-0 select-none">
            <span className="text-xs w-[64px] text-center">0/0</span>
          </div>
        )}
      </div>

      {/* THUMBS */}
      <div className="h-[54px] flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {total > 1 ? (
          <div className="w-full overflow-x-auto">
            <div className="flex gap-2 px-1 pb-1 justify-center">
              {normalizedImages.map((img, idx) => (
                <button
                  key={img.url}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(idx);
                  }}
                  className={`shrink-0 rounded-lg border ${idx === currentIndex ? "border-black" : "border-transparent"
                    } bg-white shadow-sm hover:shadow transition`}
                  title={`Image ${idx + 1}`}
                >
                  <Image src={img.url} alt={img.altText ?? product.name} width={44} height={44} className="rounded-lg object-contain p-1" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="opacity-0 select-none">thumbs</div>
        )}
      </div>

      {/* DESCRIPTION */}
      <div className="mt-3 min-h-[72px] flex items-start justify-center">
        <p className="text-center text-sm text-gray-600 leading-relaxed max-h-[4.5rem] overflow-hidden">
          {description}
        </p>
      </div>

      {/* BOTTOM */}
      <div className="mt-auto pt-4">
        <div className="w-full flex items-center justify-between">
          <p className="text-base font-semibold text-gray-900">{price !== null ? `$${price.toFixed(2)}` : "Price unavailable"}</p>

          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleQuickAdd(e, product);
            }}
            disabled={!!adding[product.entityId]} // we still disable only while *actually* adding
            className={getButtonClasses(product.entityId)}
            type="button"
            title="Add 1 to cart"
          >
            {getButtonLabel(product.entityId)}
          </button>
        </div>
      </div>
    </div>
  );
}

