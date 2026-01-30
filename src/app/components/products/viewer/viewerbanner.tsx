"use client";

export default function ProductViewerBanner({
  total,
  filtered,
}: {
  total: number;
  filtered: number;
}) {
  return (
    <div id="products" className="w-full px-4 md:px-8 mt-8 mb-16">
      <div className="relative overflow-hidden rounded-3xl border border-black/10 bg-white shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-6 md:p-8">

          {/* LEFT */}
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em] text-gray-500">
              Product Catalog
            </p>

            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
              Browse our full lineup
            </h2>

            <p className="mt-4 text-base md:text-lg text-gray-600">
              Explore everything we offer — from essentials to specialized items —
              all in one place.
            </p>

            <p className="mt-3 text-sm text-gray-500">
              Showing {filtered} of {total} products
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
