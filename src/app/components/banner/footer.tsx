"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QuoteRequestModal from "@/app/components/shared/QuoteRequestModal";

export default function Footer() {
    const year = new Date().getFullYear();
    const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

    return (
        <footer className="w-full border-t border-[#D9E3F0] bg-[linear-gradient(180deg,#F8FAFD_0%,#EEF3F8_100%)] text-[#1E3A5F]">
            <div className="mx-auto w-full max-w-[1500px] px-6 py-10 md:px-8 md:py-12">
                <div className="grid gap-8 border-b border-[#1E3A5F]/10 pb-8 md:grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,0.8fr))] md:gap-10">
                    <div className="space-y-4">
                        <Image
                            src="/images/AC_logo_nobg.png"
                            alt="Atlantic Compressor logo"
                            width={250}
                            height={80}
                            className="h-auto w-[210px] sm:w-[240px]"
                        />

                        <p className="max-w-xl text-sm leading-6 text-[#35597E]">
                            Industrial air solutions, dependable equipment, and quote-ready support for your compressor and air system needs.
                        </p>

                        <div className="inline-flex flex-wrap items-center gap-2 border border-[#1E3A5F]/10 bg-white px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#35597E] shadow-sm sm:text-[11px]">
                            <span>Powered by</span>
                            <Image
                                src="/images/bigcommerce-ar21.svg"
                                alt="BigCommerce logo"
                                width={150}
                                height={40}
                                className="h-auto w-[110px] sm:w-[130px]"
                            />
                        </div>
                    </div>

                    <div>
                        <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[#1E3A5F]">
                            Shop
                        </h3>
                        <div className="mt-4 flex flex-col gap-2 text-sm">
                            <Link href="/products" className="text-[#35597E] transition hover:text-[#162E4B] hover:underline">
                                Browse Products
                            </Link>
                            <Link href="/cart" className="text-[#35597E] transition hover:text-[#162E4B] hover:underline">
                                View Cart
                            </Link>
                            
                        </div>
                    </div>

                    <div>
                        <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[#1E3A5F]">
                            Information
                        </h3>
                        <div className="mt-4 flex flex-col gap-2 text-sm">
                            <Link href="/privacy-policy" className="text-[#35597E] transition hover:text-[#162E4B] hover:underline">
                                Privacy Policy
                            </Link>
                            <button
                                type="button"
                                onClick={() => setIsQuoteModalOpen(true)}
                                className="text-left text-[#35597E] transition hover:cursor-pointer hover:text-[#162E4B] hover:underline"
                            >
                                Request a Quote
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-3 pt-5 text-center md:flex-row md:items-center md:justify-between md:text-left">
                    <p className="text-[11px] tracking-[0.08em] text-gray-500 opacity-90">
                        Created by Juneau Digital Designs
                    </p>
                    <p className="text-sm font-semibold text-[#1E3A5F]">
                        © {year} Atlantic Compressor. All rights reserved.
                    </p>
                </div>
            </div>

            <QuoteRequestModal
                isOpen={isQuoteModalOpen}
                onClose={() => setIsQuoteModalOpen(false)}
            />
        </footer>
    )
}
