"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { StorefrontProduct } from "@/interfaces/StorefrontProduct";

type Product = {
  entityId: number;
  name: string;
  path?: string;
  defaultImage?: { url?: string; altText?: string | null };
  prices?: { price?: { value?: number; currencyCode?: string } };
};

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
    <section className="w-full px-4 md:px-8 mt-10">
      <div className="mx-auto max-w-6xl">
        {/* banner/header */}
        <div className="rounded-3xl border border-black/10 bg-white shadow-sm p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-[0.25em] text-gray-500">
                Products
              </p>
              <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
                {title}
              </h2>
              <p className="mt-3 text-base md:text-lg text-gray-600">
                {subtitle}
              </p>
            </div>

            <Link
              href="/products"
              className="
                inline-flex items-center justify-center
                px-6 py-3 rounded-xl
                bg-black text-white text-sm font-semibold
                shadow-sm hover:shadow-md transition hover:scale-[1.02]
              "
            >
              View all products →
            </Link>
          </div>

          {/* content */}
          <div className="mt-6">
            {items.length === 0 ? (
              <div className="rounded-2xl border border-black/10 bg-white p-6">
                <p className="text-sm text-gray-700">No products found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((p) => {
                  const img = p.defaultImage?.url ?? null;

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
                      href="/products"
                      className="
                        group block
                        rounded-2xl border border-black/10 bg-white
                        p-5 shadow-sm hover:shadow-md
                        transition hover:-translate-y-[2px]
                      "
                    >

                      <div className="relative h-[220px] rounded-2xl bg-gray-50 border border-black/5 overflow-hidden">
                        {img ? (
                          <Image
                            src={img}
                            alt={p.defaultImage?.altText || p.name}
                            fill
                            className="object-contain p-4"
                            sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 90vw"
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

                          <div className="text-sm text-gray-600 group-hover:text-black transition">
                            View →
                          </div>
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
