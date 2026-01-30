"use client"
import Dropdown from "./dropdown";
import Link from "next/link";
import LogoutButton from "../login/LogoutButton";
import DashboardButton from "../dashboard/DashboardButton";
import { useAuth } from "../login/UserContext"

export default function Navbar() {
  const { user } = useAuth();

  return (
    <header className="flex justify-between items-center w-full p-4 bg-[#F5F7FA] border-b border-gray-100">
      <div className="text-2xl font-bold text-black">
        <Link href="/">Atlantic Compressor</Link>
      </div>

      <nav className="hidden md:flex gap-8 font-semibold text-black">
        <Link href="/" className="hover:underline">Home</Link>
        <Link href="/products" className="hover:underline">Products</Link>
        {/* <Link href="/contact" className="hover:underline">Contact Us</Link> */}
        <Link href="/cart" className="hover:underline">Cart</Link>
      </nav>

      <div className="hidden md:flex items-center gap-4 font-semibold text-black">
        {user ? (
          <>
            <span>Welcome {!user.firstName || !user.lastName ? "Valued Customer":`${user.firstName} ${user.lastName}`}</span>
            <DashboardButton />
            <LogoutButton />
          </>
        ) : (
          <Link href="/login" className="hover:underline">Login</Link>
        )}
      </div>

      <div className="md:hidden">
        <Dropdown user={user} />
      </div>
    </header>
  );
}
