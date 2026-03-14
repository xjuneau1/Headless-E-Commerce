"use client";

import Image from "next/image";
import Link from "next/link";

export default function TopBanner() {
  return (
    <div className="w-full bg-white border-b border-black/10">
      <div className="mx-auto max-w-6xl px-4">
        {/* top strip */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2">
          <div className="py-3">
          {/* <Link
            href="/"
            className="text-xl sm:text-2xl font-bold text-black tracking-wide hover:opacity-90 transition"
          >
            <Image width={150} height={40} src="/images/logo.png" alt="Atlantic Compressor Logo" />
          </Link> */}
        </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-sm">
            <a
              className="text-[#0F828C] hover:underline underline-offset-4"
              href="tel:4078451927"
            >
              407-845-1927
            </a>
            <a
              className="text-[#0F828C] hover:underline underline-offset-4"
              href="mailto:sales@atlanticcompressor.com"
            >
              sales@atlanticcompressor.com
            </a>
          </div>

          <div className="text-sm font-semibold text-gray-700">
            Most orders ship <span className="text-black">Same Day</span>!
          </div>
        </div>

        {/* brand row */}
        
      </div>
    </div>
  );
}
