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
          <div className="text-black/60 text-sm md:hidden">Swipe to view →</div>
          <div className="flex flex-row gap-6 w-full overflow-x-auto pb-3 justify-start md:justify-center scroll-smooth">
            {featured.map((product) => (
              <div key={product.entityId} className="min-w-[320px] md:min-w-0 md:w-1/4">
                <FeaturedCard
                  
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
  product,
  size,
  handleShowModal,
  
}: {
  product: StorefrontProduct;
  size: "small" | "large";
  handleShowModal: (show: boolean, id: number, opts?: ShowModalOpts) => void;
  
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
        hover:border-black/10 bg-white
        hover:shadow-sm hover:shadow-md transition
        flex flex-col
        hover:cursor-pointer hover:-translate-y-[2px]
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
          
          onClick={(e) => e.stopPropagation()}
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

{/*       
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

      
      <div className="mt-3 min-h-[72px] flex items-start justify-center">
        <p className="text-center text-sm text-gray-600 leading-relaxed max-h-[4.5rem] overflow-hidden">
          {description}
        </p>
      </div>

      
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
      </div> */}
    </div>
  );
}

