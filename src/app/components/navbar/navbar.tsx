"use client";

import Dropdown from "./dropdown";
import Link from "next/link";
import LogoutButton from "../login/LogoutButton";
import DashboardButton from "../dashboard/DashboardButton";
import { useState, useEffect } from "react";
import { useAuth } from "../login/UserContext";
import { getCart } from "@/app/lib/cartClient";
import { getCartCount } from "@/app/lib/cartCount";
import CartDropdown from "./cartdropdown";

export function useCartBadgeCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(getCartCount());
    getCart().catch(() => {});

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
  const { user } = useAuth();
  const count = useCartBadgeCount();

  const displayName =
    !user?.firstName || !user?.lastName
      ? "Valued Customer"
      : `${user.firstName} ${user.lastName}`;

  return (
    <header className="w-full bg-white border-b border-black/10">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid grid-cols-3 items-center py-3">
          <div className="hidden md:block" />

          <div className="hidden md:flex justify-center">
            <nav className="flex items-center gap-2">
              <NavLink href="/">Home</NavLink>
              <NavLink href="/products">Products</NavLink>
              <CartDropdown count={count} />
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3 justify-end">
            {user ? (
              <>
                <div className="hidden lg:flex items-center">
                  <span className="text-sm text-gray-600">Welcome,</span>
                  <span className="ml-2 text-sm font-semibold text-gray-900">
                    {displayName}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="rounded-xl border border-black/10 bg-white px-3 py-2 shadow-sm hover:shadow transition">
                    <DashboardButton />
                  </div>

                  <div className="rounded-xl border border-black/10 bg-white px-3 py-2 shadow-sm hover:shadow transition">
                    <LogoutButton />
                  </div>
                </div>
              </>
            ) : (
              <Link
                href="/login"
                className="
                  px-4 py-2 rounded-xl
                  bg-black text-white text-sm font-semibold
                  shadow-sm hover:shadow-md
                  transition hover:scale-[1.02]
                "
              >
                Login
              </Link>
            )}
          </div>

          <div className="md:hidden col-span-3 flex justify-end">
            <Dropdown user={user} />
          </div>
        </div>
      </div>
    </header>
  );
}
