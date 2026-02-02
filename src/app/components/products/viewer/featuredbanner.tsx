"use client";

import { motion } from "framer-motion";

export default function FeaturedBanner({ count }: { count: number }) {
  const handleScrollToProducts = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();

    const el = document.getElementById("products");
    if (!el) return;

    el.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

    // Optional: keep the hash updated without the default jump
    history.pushState(null, "", "#products");
  };

  return (
    <div className="w-full px-4 md:px-8 mt-8 mb-8">
      <div className="relative overflow-hidden rounded-3xl border border-black/10 bg-white shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-6 md:p-8">
          {/* LEFT */}
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.25em] text-gray-500">
              Featured Collection
            </p>

            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
              Hand-picked favorites
            </h2>

            <p className="mt-4 text-base md:text-lg text-gray-600">
              A curated selection of our most popular and most loved products —
              chosen for quality, reliability, and everyday use.
            </p>

            <p className="mt-3 text-sm text-gray-500">
              {count} featured {count === 1 ? "product" : "products"} available
            </p>
          </div>

          {/* RIGHT */}
          <div className="flex items-center">
            <motion.a
              href="#products"
              onClick={handleScrollToProducts}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="
                inline-flex items-center justify-center
                px-6 py-3 rounded-xl
                bg-black text-white
                text-sm font-semibold
                shadow-sm hover:shadow-md
                transition
              "
            >
              Shop the collection →
            </motion.a>
          </div>
        </div>
      </div>
    </div>
  );
}
