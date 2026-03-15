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
    <div className="mb-8 w-full border-b border-t border-black/10 bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-4 py-16 md:px-8">
      <div className="flex flex-col items-start justify-between gap-6 p-6 md:flex-row md:items-center md:p-8">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-gray-500">
            <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
            Featured Compressors
          </p>

          <h2 className="mt-3 text-3xl font-bold leading-tight text-gray-900 md:text-4xl">
            Compressors that stand out
            <span className="block text-[#1E3A5F]">
              from the crowd
            </span>
          </h2>

          <div className="mt-5 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />

          <p className="mt-4 text-base text-gray-600 md:text-lg">
            A curated selection of our best-selling and most popular compressors,
            handpicked just for you.
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="flex items-center">
            <motion.a
              href="#products"
              onClick={handleScrollToProducts}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="inline-flex items-center justify-center rounded-xl border border-[#1E3A5F] bg-[#1E3A5F] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_35px_rgba(30,58,95,0.35)] transition hover:scale-105 hover:bg-[#162E4B] hover:shadow-[0_18px_40px_rgba(22,46,75,0.42)]"
            >
              Shop all products →
            </motion.a>
          </div>
        </div>
      </div>
    </div>
  );
}
