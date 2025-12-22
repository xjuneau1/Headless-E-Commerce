import Dropdown from "./dropdown";
import Link from "next/link";
import LogoutButton from "../login/LogoutButton";

interface NavbarProps {
  user: { first_name?: string; last_name?: string; email?: string } | null;
}

export default function Navbar({ user }: NavbarProps) {
  return (
    <header className="flex justify-between items-center w-full p-4 bg-[#F5F7FA] border-b border-gray-100">
      {/* Logo / Brand */}
      <div className="text-2xl font-bold text-black">
        <Link href="/">Atlantic Compressor</Link>
      </div>

      {/* Desktop Links */}
      <nav className="hidden md:flex gap-8 font-semibold text-black">
        <Link href="/" className="hover:underline">Home</Link>
        <Link href="/products" className="hover:underline">Products</Link>
        <Link href="/contact" className="hover:underline">Contact Us</Link>
        <Link href="/cart" className="hover:underline">Cart</Link>
      </nav>

      {/* User/Auth Section */}
      <div className="hidden md:flex items-center gap-4 font-semibold text-black">
        {user ? (
          <>
            <span>
              Welcome, {user.first_name || user.email} {user.last_name || ""}
            </span>
            <LogoutButton />
          </>
        ) : (
          <Link href="/login" className="hover:underline">Login</Link>
        )}
      </div>

      {/* Mobile Dropdown */}
      <div className="md:hidden">
        <Dropdown user={user} />
      </div>
    </header>
  );
}
