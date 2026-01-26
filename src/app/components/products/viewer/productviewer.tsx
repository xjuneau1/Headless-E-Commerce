"use client";

import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import { useMemo, useState, useEffect } from "react";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import Image from "next/image";
import FilterBar from "./filterbar";

type ProductsProp = StorefrontProduct[] | { data: StorefrontProduct[] };

function normalizeProducts(input: ProductsProp): StorefrontProduct[] {
  if (Array.isArray(input)) return input;
  if (input && Array.isArray((input as any).data)) return (input as any).data;
  return [];
}

function getImageUrls(p: StorefrontProduct): { url: string; alt?: string }[] {
  const edges = p.images?.edges ?? [];
  const urls = edges
    .map((e) => {
      const n = e?.node;
      const url = n?.url ?? null;
      if (!url) return null;
      return { url, alt: n?.altText ?? undefined };
    })
    .filter(Boolean) as { url: string; alt?: string }[];

  // Fallback to defaultImage if images not present
  if (urls.length === 0 && p.defaultImage?.url) {
    return [{ url: p.defaultImage.url, alt: p.defaultImage.altText ?? undefined }];
  }

  return urls;
}

export default function ProductViewer({
  products,
  categories,
  featuredIds = [],
  handleShowModal,
}: {
  products: ProductsProp;
  categories: CategoryNode[];
  featuredIds?: number[];
  handleShowModal: (show: boolean, id: number) => void;
}) {
  const productsArray = useMemo(() => normalizeProducts(products), [products]);

  const [filteredProducts, setFilteredProducts] = useState<StorefrontProduct[]>(productsArray);
  const [currentIndices, setCurrentIndices] = useState<Record<number, number>>({});

  useEffect(() => {
    setFilteredProducts(productsArray);
    setCurrentIndices({}); // reset carousel positions when product set changes
  }, [productsArray]);

  const nextImage = (productId: number, totalImages: number) => {
    setCurrentIndices((prev) => {
      const current = prev[productId] || 0;
      const next = (current + 1) % totalImages;
      return { ...prev, [productId]: next };
    });
  };

  const prevImage = (productId: number, totalImages: number) => {
    setCurrentIndices((prev) => {
      const current = prev[productId] || 0;
      const next = (current - 1 + totalImages) % totalImages;
      return { ...prev, [productId]: next };
    });
  };

  const showByCategory = (categoryEntityId: number) => {
    const filtered = productsArray.filter((p) => {
      const edges = p.categories?.edges ?? [];
      return edges.some((e) => e?.node?.entityId === categoryEntityId);
    });
    setFilteredProducts(filtered);
  };

  return (
    <div className="flex flex-col w-full h-full border-t border-black">
      
      <div className="flex flex-col md:flex-row m-4 rounded-lg shadow-lg">
        <FilterBar showByCategory={showByCategory} categories={categories}/>
        <div className="flex flex-col justify-center w-full p-8 gap-8">
          <div className="flex flex-wrap justify-center gap-8">
            {filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center w-full border rounded-lg p-6 shadow-sm">
                <h2 className="text-lg h-64 font-semibold">No Products Found</h2>
              </div>
            ) : (
              filteredProducts.map((p) => {
                const productId = p.entityId;

                const images = getImageUrls(p);
                const totalImages = images.length;
                const currentIndex = Math.min(currentIndices[productId] || 0, Math.max(totalImages - 1, 0));
                const currentImg = images[currentIndex] ?? null;
                const categoryEdges = p.categories?.edges ?? [];
                const price = p.prices?.salePrice?.value ?? p.prices?.price?.value ?? null;

                // Keep your existing availability signal for now
                const availabilityStatus = p.availabilityV2?.status ?? null;

                return (
                  <div
                    className="flex flex-col items-center justify-between w-full sm:w-[300px] md:w-[320px] lg:w-[350px] border rounded-lg p-6 shadow-sm"
                    key={productId}
                  >
                    <h2 className="text-lg text-center font-semibold">{p.name}</h2>

                    {currentImg?.url ? (
                      <Image
                        width={200}
                        height={200}
                        src={currentImg.url}
                        alt={currentImg.alt ?? p.defaultImage?.altText ?? p.name}
                        className="mt-4 rounded-lg object-contain"
                      />
                    ) : (
                      <div className="w-[200px] h-[200px] mt-4 rounded-lg bg-gray-200 flex items-center justify-center text-sm text-gray-500 overflow-hidden">
                        No image
                      </div>
                    )}

                    {/* Stock (unchanged)
                    <div className="mt-4">
                      {availabilityStatus ? (
                        <span className="font-semibold">
                          {availabilityStatus === "AVAILABLE" ? (
                            <span className="text-green-600">Available</span>
                          ) : (
                            <span className="text-red-600">Unavailable</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-gray-500 text-sm">Availability unknown</span>
                      )}
                    </div> */}

                    {/* ✅ Image controls (enabled when multiple images exist) */}
                    <div className="flex flex-row mt-3 items-center">
                      <button
                        onClick={() => prevImage(productId, totalImages)}
                        className="m-2 p-2 text-sm text-black hover:cursor-pointer hover:scale-110 transition-transform disabled:opacity-40 disabled:hover:scale-100"
                        disabled={totalImages <= 1}
                        title={totalImages <= 1 ? "Single image" : "Previous image"}
                        type="button"
                      >
                        <FaArrowLeft />
                      </button>

                      <span className="text-xs text-gray-500">
                        {totalImages > 1 ? `${currentIndex + 1}/${totalImages}` : ""}
                      </span>

                      <button
                        onClick={() => nextImage(productId, totalImages)}
                        className="m-2 p-2 text-sm text-black hover:cursor-pointer hover:scale-110 transition-transform disabled:opacity-40 disabled:hover:scale-100"
                        disabled={totalImages <= 1}
                        title={totalImages <= 1 ? "Single image" : "Next image"}
                        type="button"
                      >
                        <FaArrowRight />
                      </button>
                    </div>

                    {/* Price */}
                    <p className="mt-3 text-gray-600">
                      {price !== null ? `$${price.toFixed(2)}` : "Price unavailable"}
                    </p>

                    <button
                      onClick={() => handleShowModal(true, productId)}
                      className="hover:cursor-pointer text-blue-600"
                      type="button"
                    >
                      View Product
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
