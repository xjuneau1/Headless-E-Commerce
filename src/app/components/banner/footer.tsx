"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QuoteRequestModal from "@/app/components/shared/QuoteRequestModal";
import SiteLogo from "@/app/components/shared/SiteLogo";
import { siteConfig } from "@/app/lib/siteConfig";

export default function Footer() {
  const year = new Date().getFullYear();
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

  return (
    <footer className="w-full border-t border-[var(--theme-primary)]/10 bg-[linear-gradient(180deg,var(--theme-surface)_0%,var(--theme-surface-alt)_100%)] text-[var(--theme-primary)]">
      <div className="mx-auto w-full max-w-[1500px] px-6 py-10 md:px-8 md:py-12">
        <div className="grid gap-8 border-b border-[var(--theme-primary)]/10 pb-8 md:grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,0.8fr))] md:gap-10">
          <div className="space-y-4">
            <SiteLogo
              variant="dark"
              width={250}
              height={80}
              className="h-auto w-[210px] sm:w-[240px]"
            />

            <p className="max-w-xl text-sm leading-6 text-[var(--theme-secondary)]">
              {siteConfig.company.footerSummary}
            </p>

            {siteConfig.company.bigcommerceLogo && (
              <div className="inline-flex flex-wrap items-center gap-2 border border-[var(--theme-primary)]/10 bg-white px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)] shadow-sm sm:text-[11px]">
                <span>Powered by</span>
                <Image
                  src={siteConfig.company.bigcommerceLogo}
                  alt="BigCommerce logo"
                  width={150}
                  height={40}
                  className="h-auto w-[110px] sm:w-[130px]"
                />
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--theme-primary)]">
              Shop
            </h3>
            <div className="mt-4 flex flex-col gap-2 text-sm">
              <Link href="/products" className="text-[var(--theme-secondary)] transition hover:text-[var(--theme-primary-dark)] hover:underline">
                Browse Products
              </Link>
              <Link href="/cart" className="text-[var(--theme-secondary)] transition hover:text-[var(--theme-primary-dark)] hover:underline">
                View Cart
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--theme-primary)]">
              Information
            </h3>
            <div className="mt-4 flex flex-col gap-2 text-sm">
              <Link href="/privacy-policy" className="text-[var(--theme-secondary)] transition hover:text-[var(--theme-primary-dark)] hover:underline">
                Privacy Policy
              </Link>
              <a href={siteConfig.company.phoneHref} className="text-[var(--theme-secondary)] transition hover:text-[var(--theme-primary-dark)] hover:underline">
                {siteConfig.company.phoneDisplay}
              </a>
              <a href={`mailto:${siteConfig.company.email}`} className="text-[var(--theme-secondary)] transition hover:text-[var(--theme-primary-dark)] hover:underline">
                {siteConfig.company.email}
              </a>
              <button
                type="button"
                onClick={() => setIsQuoteModalOpen(true)}
                className="text-left text-[var(--theme-secondary)] transition hover:cursor-pointer hover:text-[var(--theme-primary-dark)] hover:underline"
              >
                Request a Quote
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-5 text-center md:flex-row md:items-center md:justify-between md:text-left">
          <p className="text-[11px] tracking-[0.08em] text-gray-500 opacity-90">
            {siteConfig.company.footerCredit}
          </p>
          <p className="text-sm font-semibold text-[var(--theme-primary)]">
            © {year} {siteConfig.company.legalName}. All rights reserved.
          </p>
        </div>
      </div>

      <QuoteRequestModal
        isOpen={isQuoteModalOpen}
        onClose={() => setIsQuoteModalOpen(false)}
      />
    </footer>
  );
}
