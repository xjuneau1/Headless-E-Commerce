"use client";


export default function TopBanner() {
  return (
    <div className="relative w-full border-b border-black/10 bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] text-gray-700">
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#1E3A5F]/55 to-transparent" />
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-end">
          <div className="flex flex-col gap-2 text-sm font-medium sm:flex-row sm:items-center sm:gap-6">
            <a
              className="inline-flex items-center gap-2 transition hover:text-[#1E3A5F] hover:underline hover:underline-offset-4"
              href="tel:4078451927"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F]" />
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
