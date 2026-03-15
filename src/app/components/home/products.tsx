"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import toProductUrl from "@/app/lib/utils/toProductUrl";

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
    <section className="w-full bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-4 py-8 md:px-8 xl:px-10">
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

                  const priceVal =
                    p.prices?.price?.value ??
                    null;
                  const currency =
                    p.prices?.price?.currencyCode ??
                    "USD";

                  return (
                    <Link
                      key={p.entityId}
                      href={`${toProductUrl(p.path)}?id=${p.entityId}`}
                      className="group block rounded-2xl border border-[#1E3A5F]/12 bg-white p-5 transition hover:-translate-y-[-4px] hover:border-[#1E3A5F]/28 hover:shadow-md"
                    >

                      <div className="relative h-[220px] overflow-hidden rounded-2xl">
                        {img ? (
                          <Image
                            src={img}
                            alt={p.defaultImage?.altText || p.name}
                            fill
                            className="object-contain p-4 transition duration-300 ease-in-out"
                            sizes="(min-width: 1536px) 22vw, (min-width: 1280px) 23vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                            No image
                          </div>
                        )}
                      </div>

                      <div className="mt-4">
                        <div className="font-semibold text-gray-900 leading-snug max-h-[2.6rem] overflow-hidden">
                          {p.name}
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="text-sm font-semibold text-gray-900">
                            {priceVal != null
                              ? new Intl.NumberFormat(undefined, {
                                style: "currency",
                                currency,
                              }).format(priceVal)
                              : "Price unavailable"}
                          </div>

                          <span className="text-sm text-[#1E3A5F] transition group-hover:text-[#162E4B]">
                            View →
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
