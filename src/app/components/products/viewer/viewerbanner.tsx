"use client";

export default function ProductViewerBanner({
  total,
  filtered,
}: {
  total: number;
  filtered: number;
}) {
  return (
    <div className="w-full px-4 md:px-8 mt-8 mb-8">
      <div className="relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-6 md:p-8">

          {/* LEFT */}
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em] text-gray-500">
              Product Catalog
            </p>

            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
              Browse our Products
            </h2>

            <p className="mt-4 text-base md:text-lg text-gray-600">
              Explore everything we offer — from Air Compressors to Parts —
              all in one place.
            </p>

          </div>
        </div>
      </div>
    </div>
  );
}
