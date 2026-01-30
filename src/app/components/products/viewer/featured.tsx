"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";

export default function Featured({
  featured,
  handleShowModal,
}: {
  featured: StorefrontProduct[];
  handleShowModal: (show: boolean, id: number) => void;
}) {
  if (!featured || featured.length === 0) return null;

  return (
    <>
      {featured.length === 1 && (
        <div className="flex flex-col md:flex-row p-4 justify-center">
          {featured.map((product) => (
            <FeaturedCard
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="large"
            />
          ))}
        </div>
      )}

      {featured.length > 1 && featured.length < 3 && (
        <div className="flex flex-col md:flex-row p-4 gap-8 justify-center w-full">
          {featured.map((product) => (
            <FeaturedCard
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="large"
            />
          ))}
        </div>
      )}

      {featured.length >= 3 && (
        <div className="flex flex-col justify-center p-2 w-full">
          {/* ✅ make cards horizontally scrollable on small screens */}
          <div className="flex flex-row gap-6 w-full overflow-x-auto pb-3 justify-start md:justify-center scroll-smooth">
            {featured.map((product) => (
              <div key={product.entityId} className="min-w-[320px] md:min-w-0 md:w-1/3">
                <FeaturedCard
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
  product,
  size,
  handleShowModal,
}: {
  product: StorefrontProduct;
  size: "small" | "large";
  handleShowModal: (show: boolean, id: number) => void;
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

  return (
    <div
      className={`
        group relative w-full h-full
        rounded-2xl ${padding}
        border border-black/10
        bg-gradient-to-b from-white to-gray-50
        shadow-sm hover:shadow-xl
        transition-all duration-200
        flex flex-col ${minH}
      `}
    >

      {/* TITLE (fixed height for alignment) */}
      <div className="min-h-[56px] flex items-center justify-center">
        <h2 className={`${titleSize} text-center font-semibold leading-snug line-clamp-2`}>
          {product.name}
        </h2>
      </div>

      {/* IMAGE FRAME (fixed) */}
      <div className="mt-3 w-full flex justify-center">
        <div
          className="relative rounded-2xl bg-white border border-black/5 shadow-inner overflow-hidden"
          style={{ width: frame, height: frame }}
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

      {/* ARROWS ROW (reserved space even if only 1 image) */}
      <div className="mt-3 h-[44px] flex items-center justify-center">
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

            <span className="text-xs text-gray-500 w-[64px] text-center">
              {`${currentIndex + 1}/${total}`}
            </span>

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

      {/* THUMBNAILS (reserved space) */}
      <div className="h-[54px] flex items-center justify-center">
        {total > 1 ? (
          <div className="w-full overflow-x-auto">
            <div className="flex gap-2 px-1 pb-1 justify-center">
              {normalizedImages.map((img, idx) => (
                <button
                  key={img.url}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`shrink-0 rounded-lg border ${
                    idx === currentIndex ? "border-black" : "border-transparent"
                  } bg-white shadow-sm hover:shadow transition`}
                  title={`Image ${idx + 1}`}
                >
                  <Image
                    src={img.url}
                    alt={img.altText ?? product.name}
                    width={44}
                    height={44}
                    className="rounded-lg object-contain p-1"
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="opacity-0 select-none">thumbs</div>
        )}
      </div>

      {/* DESCRIPTION (fixed min height) */}
      <div className="mt-3 min-h-[72px] flex items-start justify-center">
        <p className="text-center text-sm text-gray-600 leading-relaxed line-clamp-3">
          {description}
          {(product.description ?? "").replace(/<[^>]*>/g, "").length > 110 ? "..." : ""}
        </p>
      </div>

      {/* BOTTOM (pinned) */}
      <div className="mt-auto pt-4">
        <div className="w-full flex items-center justify-between">
          <p className="text-base font-semibold text-gray-900">
            {price !== null ? `$${price.toFixed(2)}` : "Price unavailable"}
          </p>

          <button
            onClick={() => handleShowModal(true, product.entityId)}
            className="px-4 py-2 rounded-xl bg-black text-white shadow-sm hover:shadow-md transition hover:cursor-pointer"
            type="button"
          >
            View
          </button>
        </div>
      </div>
    </div>
  );
}

