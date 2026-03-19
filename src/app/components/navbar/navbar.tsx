"use client";

import Dropdown from "./dropdown";
import Link from "next/link";
import CartDropdown from "./cartdropdown";
import Image from "next/image";
function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="
        inline-flex items-center
        px-4 py-2 rounded-full
        text-sm md:text-base font-semibold uppercase tracking-[0.08em] text-gray-700
        border border-transparent
        hover:border-[#1E3A5F]/20 hover:bg-[#1E3A5F]/8 hover:text-[#1E3A5F]
        transition duration-300 ease-in-out
      "
    >
      {children}
    </Link>
  );
}

export default function Navbar() {

  return (
    <header className="w-full border-b border-black/10 bg-white/95 backdrop-blur-sm">
      <div className="flex items-center px-4 py-3">
        <div className="flex shrink-0 items-center">
          <Image
            src="/images/AC_logo_small_nobg.png"
            alt="Atlantic Compressor logo"
            width={50}
            height={50}
          />
        </div>

        <div className="ml-4 flex w-full items-center">
          <div className="mx-auto flex w-full max-w-6xl items-center">
            <div className="hidden items-center gap-3 md:flex">
              <NavLink href="/">Home</NavLink>
              <NavLink href="/products">Products</NavLink>
            </div>

            <div className="ml-auto hidden items-center md:flex">
              <CartDropdown />
            </div>

            <div className="ml-auto flex items-center gap-3 md:hidden">
              <Dropdown />
              <CartDropdown />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
