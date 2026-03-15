"use client";

import Dropdown from "./dropdown";
import Link from "next/link";
import CartDropdown from "./cartdropdown";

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
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex items-center py-3">
          {/* LEFT: links */}
          <div className="hidden md:flex items-center gap-3">
            <NavLink href="/">Home</NavLink>
            <NavLink href="/products">Products</NavLink>
          </div>

          {/* RIGHT: cart */}
          <div className="ml-auto hidden items-center md:flex">
            <CartDropdown />
          </div>

          {/* MOBILE */}
          <div className="flex w-full justify-between md:hidden">
            <Dropdown />
            <CartDropdown />
          </div>
        </div>
      </div>
    </header>
  );
}