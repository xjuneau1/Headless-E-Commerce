"use client";

export default function TopBanner() {
  return (
    <div className="relative w-full bg-black/55 backdrop-blur-sm text-white">
      
      <div className="w-full px-3 sm:pl-0 sm:pr-4">
        <div className="flex flex-col items-center gap-2 py-2 sm:flex-row sm:items-center sm:justify-end">

          <div className="flex flex-col items-center gap-1 text-center text-[13px] font-medium leading-snug sm:flex-row sm:items-center sm:gap-6 sm:text-left sm:text-sm">
            <a
              className="inline-flex items-center gap-2 transition hover:text-[#1E3A5F] hover:underline hover:underline-offset-4"
              href="tel:4078451927"
            >
              407-845-1927
            </a>
            <a
              className="transition hover:text-[#1E3A5F] hover:underline hover:underline-offset-4"
              href="mailto:sales@atlanticcompressor.com"
            >
              sales@atlanticcompressor.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
