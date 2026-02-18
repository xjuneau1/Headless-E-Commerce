"use client";

import Dropdown from "./dropdown";
import Link from "next/link";
import { useState, useEffect } from "react";
import { getCart } from "@/app/lib/cartClient";
import { getCartCount } from "@/app/lib/cartCount";
import CartDropdown from "./cartdropdown";

export function useCartBadgeCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(getCartCount());
    getCart().catch(() => { });

    const onUpdate = () => setCount(getCartCount());
    window.addEventListener("cart:updated", onUpdate);
    return () => window.removeEventListener("cart:updated", onUpdate);
  }, []);

  return count;
}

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
        px-3 py-2 rounded-xl
        text-md md:text-lg font-semibold text-gray-800
        hover:bg-black/5 hover:text-black
        transition duration-300 ease-in-out
      "
    >
      {children}
    </Link>
  );
}

export default function Navbar() {
  
  const count = useCartBadgeCount();


  return (
    <header className="w-full bg-white border-b border-black/10">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex items-center py-3">
          {/* LEFT: links */}
          <div className="hidden md:flex items-center gap-2">
            <NavLink href="/">Home</NavLink>
            <NavLink href="/products">Products</NavLink>
          </div>

          {/* MIDDLE: cart */}
          <div className="hidden md:flex items-center ml-auto">
            <CartDropdown count={count} />
          </div>

          {/* MOBILE */}
          <div className="w-full flex justify-between md:hidden">
            <Dropdown />
            <CartDropdown count={count} />  
          </div>
        </div>
      </div>
    </header>
  );
}
