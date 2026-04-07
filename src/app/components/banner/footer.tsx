import Image from "next/image";
import Link from "next/link";

export default function Footer() {
    return (
        <>
            <div className="flex w-full h-full flex-col items-center justify-center border-t border-gray-100 bg-[#F5F7FA] px-6 py-8 text-center">
                <Image
                    src="/images/AC_logo_nobg.png"
                    alt="Atlantic Compressor logo"
                    width={250}
                    height={80}
                />
                <p className="font-semibold uppercase tracking-[0.12em] text-[#1E3A5F]">
                    Powered by <Image src="/images/bigcommerce-ar21.svg" alt="BigCommerce logo" width={150} height={50} className="inline-block mb-3" />
                </p>
                <p className="text-[11px] tracking-[0.08em] text-gray-500 opacity-80">
                    created by Juneau Digital Designs
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-sm">
                    <Link
                        href="/privacy-policy"
                        className="font-medium text-[#1E3A5F] underline underline-offset-4 transition hover:text-[#162E4B]"
                    >
                        Privacy Policy
                    </Link>
                </div>
                <p className="mt-3 font-bold text-black">© 2025 Atlantic Compressor. All rights reserved.</p>

                
            </div>
        </>
    )
}
