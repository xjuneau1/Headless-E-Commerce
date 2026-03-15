"use client";

import Image from "next/image";
import { useState } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
type ShowModalOpts = { startOnSuccess?: boolean };
export default function Featured({
  featured,
  handleShowModal,
}: {
  featured: StorefrontProduct[];
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts) => void;
}) {
  if (!featured || featured.length === 0) return null;
  

  return (
    <>
      {featured.length === 1 && (
        <div className="flex flex-col md:flex-row p-4 justify-center mb-16">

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
        <div className="flex flex-col md:flex-row p-4 gap-8 justify-center w-full mb-16">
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
        <div className="flex flex-col justify-center items-center p-2 w-full mb-16">
          {/* ✅ make cards horizontally scrollable on small screens */}
          <div className="text-black/60 text-sm md:hidden mb-4">Swipe to view →</div>
          <div className="flex flex-row gap-6 w-full overflow-x-auto pb-3 justify-start md:justify-center scroll-smooth">
            {featured.map((product) => (
              <FeaturedCard
                key={product.entityId}
                product={product}
                handleShowModal={handleShowModal}
                size="small"
                cardClassName="min-w-[320px] md:min-w-0 md:w-1/4"
              />
            ))}
          </div>
        </div>
      )}
      <div id={"products"} className="mt-4">{" "}</div>
    </>
  );
}

function FeaturedCard({
  product,
  size,
  handleShowModal,
  cardClassName,
  
}: {
  product: StorefrontProduct;
  size: "small" | "large";
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts) => void;
  cardClassName?: string;
  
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

  return (
    <div
      onClick={() => handleShowModal(true, product.entityId, { startOnSuccess: false })}
      className={`
        group relative w-full rounded-2xl ${padding}
        border border-[#D9DEE4] bg-white
        hover:shadow-md transition-transform duration-200 ease-out
        flex flex-col
        hover:cursor-pointer hover:-translate-y-[-4px]
        ${cardClassName ?? ""}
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
          className="relative overflow-hidden"
          
          
        >
          {currentImg?.url ? (
            <Image
              
              src={currentImg.url}
              width={220}
              height={220}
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
    </div>
  );
}

