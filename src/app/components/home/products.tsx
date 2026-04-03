"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import toProductUrl from "@/app/lib/utils/toProductUrl";
import stripHtml from "@/app/lib/utils/stripHtml";

export default function Products({
  products,
  limit = 6,
  title = "Shop Products",
  subtitle = "A quick look at what’s available right now.",
}: {
  products: StorefrontProduct[]
  limit?: number;
  title?: string;
  subtitle?: string;
}) {

  const items = useMemo(() => (products ?? []).slice(0, limit), [products, limit]);
  return (
    <section className="w-full bg-white px-4 py-8 md:px-8 xl:px-10">
      <div className="mx-auto max-w-7xl 2xl:max-w-[92rem]">
        <div className="p-6 md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.25em] text-gray-500">
                Products
              </p>
              <h2 className="mt-3 text-3xl font-bold leading-tight text-gray-900 md:text-4xl">
                {title}
              </h2>
              <div className="mt-5 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />
              <p className="mt-3 text-base text-gray-600 md:text-lg">
                {subtitle}
              </p>
            </div>

            <Link
              href="/products"
              className="inline-flex items-center justify-center rounded-xl border border-[#1E3A5F] bg-[#1E3A5F] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_35px_rgba(30,58,95,0.35)] transition hover:scale-105 hover:bg-[#162E4B] hover:shadow-[0_18px_40px_rgba(22,46,75,0.42)]"
            >
              View all products →
            </Link>
          </div>

          <div className="mt-6">
            {items.length === 0 ? (
              <div className="rounded-2xl border border-[#1E3A5F]/12 bg-white/75 p-6">
                <p className="text-sm text-gray-700">No products found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((p) => {
                  const img = p.defaultImage?.url ?? null;
                  const brand = String(p.brand?.name ?? "").trim() || "Atlantic Compressor";
                  const category =
                    p.categories?.edges?.find((edge) => {
                      const name = String(edge?.node?.name ?? "").trim();
                      return name && name.toLowerCase() !== "shop all";
                    })?.node?.name ?? "Industrial Equipment";
                  const description = stripHtml(p.description).trim();
                  const shortDescription = description.length > 120 ? `${description.slice(0, 120)}…` : description;

                  const priceVal =
                    p.prices?.salePrice?.value ??
                    p.prices?.price?.value ??
                    null;
                  const currency =
                    p.prices?.salePrice?.currencyCode ??
                    p.prices?.price?.currencyCode ??
                    "USD";

                  return (
                    <Link
                      key={p.entityId}
                      href={`${toProductUrl(p.path)}?id=${p.entityId}`}
                      className="group flex h-full min-h-full flex-col px-0.5 py-1 transition duration-300 hover:-translate-y-1 sm:px-1 sm:py-1.5 md:px-1.5"
                    >
                      <div className="px-1 sm:px-2">
                        <div className="relative flex h-[165px] w-full items-center justify-center overflow-hidden sm:h-[190px] xl:h-[175px]">
                          {img ? (
                            <Image
                              src={img}
                              alt={p.defaultImage?.altText || p.name}
                              fill
                              className="object-contain p-2"
                              sizes="(min-width: 1536px) 20vw, (min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                              No image
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-1 flex-col px-1 sm:mt-4 sm:px-2">
                        <div className="space-y-2.5 sm:space-y-3">
                          <div className="flex min-h-[1.1rem] flex-wrap gap-x-2.5 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#35597E] sm:min-h-[1.25rem] sm:gap-x-3 sm:text-[11px]">
                            <span className="truncate">{brand}</span>
                            <span className="text-[#1E3A5F]/35">•</span>
                            <span className="truncate">{category}</span>
                          </div>

                          <div className="space-y-2">
                            <h3 className="line-clamp-2 min-h-[3rem] text-base font-semibold text-[#1E3A5F] sm:min-h-[3.5rem] sm:text-lg md:text-[1.15rem]">
                              {p.name}
                            </h3>
                            <p className="line-clamp-3 min-h-[3.9rem] text-[13px] leading-5 text-gray-600 sm:min-h-[4.5rem] sm:text-sm sm:leading-6">
                              {shortDescription || "Contact us for more details on this product."}
                            </p>
                            <div className="min-h-[2.2rem] pt-0.5 sm:min-h-[2.5rem] sm:pt-1">
                              <span className="text-xl font-bold tracking-tight text-[#0E2A47] sm:text-2xl md:text-[1.7rem]">
                                Starting at {priceVal != null
                                  ? new Intl.NumberFormat(undefined, {
                                      style: "currency",
                                      currency,
                                    }).format(priceVal)
                                  : "Price unavailable"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-auto pt-4 sm:pt-5">
                          <span className="inline-flex w-full items-center justify-center bg-[#1E3A5F] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition group-hover:bg-[#162E4B] sm:px-4 sm:py-3 sm:text-sm">
                            View details
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
