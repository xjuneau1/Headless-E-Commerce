"use client";

import Dropdown from "./dropdown";
import Link from "next/link";
import LogoutButton from "../login/LogoutButton";
import DashboardButton from "../dashboard/DashboardButton";
// import { useAuth } from "../login/UserContext";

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
        text-sm font-semibold text-gray-800
        hover:bg-black/5 hover:text-black
        transition
      "
    >
      {children}
    </Link>
  );
}

export default function Navbar() {
  // const { user } = useAuth();

  // const displayName =
  //   !user?.firstName || !user?.lastName
  //     ? "Valued Customer"
  //     : `${user.firstName} ${user.lastName}`;

  return (
    <header className="w-full bg-white border-b border-black/10">
      <div className="mx-auto max-w-6xl px-4">
        {/* ✅ 3-column layout: left spacer | centered nav | right auth */}
        <div className="grid grid-cols-3 items-center py-3">
          {/* left spacer (keeps center nav truly centered) */}
          <div className="hidden md:block" />

          {/* centered nav */}
          <div className="hidden md:flex justify-center">
            <nav className="flex items-center gap-2">
              <NavLink href="/">Home</NavLink>
              <NavLink href="/products">Products</NavLink>
              <NavLink href="/cart">Cart</NavLink>
            </nav>
          </div>

          {/* right auth / login */}
          {/* <div className="hidden md:flex items-center gap-3 justify-end">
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
          </div> */}

          {/* mobile dropdown */}
          <div className="md:hidden flex justify-end">
            <Dropdown />
          </div>
        </div>
      </div>
    </header>
  );
}
