"use client";

import { siteConfig } from "@/app/lib/siteConfig";

export default function TopBanner() {
  return (
    <div className="relative w-full bg-[var(--theme-nav)] text-white">
      <div className="w-full px-3 sm:pl-0 sm:pr-4">
        <div className="flex flex-row items-center gap-2 py-2 md:flex-col">
          <div className="flex w-full flex-row items-center gap-1 text-center text-[13px] font-medium leading-snug sm:gap-6 sm:text-sm md:flex-col">
            <a
              className="inline-flex items-center gap-2 transition hover:text-[var(--theme-accent)] hover:underline hover:underline-offset-4"
              href={siteConfig.company.phoneHref}
            >
              {siteConfig.company.phoneDisplay}
            </a>
            <a
              className="transition hover:text-[var(--theme-accent)] hover:underline hover:underline-offset-4"
              href={`mailto:${siteConfig.company.email}`}
            >
              {siteConfig.company.email}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
