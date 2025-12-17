import Dropdown from "./dropdown";
import Link from "next/link";
export default function Navbar() {
    return (
        <div className="flex flex-row justify-between items-center w-full h-full p-4 bg-[#F5F7FA] border-b border-gray-100">
            <div className="text-2xl font-bold text-black">Atlantic Compressor</div>
            <div className="hidden md:flex flex-row gap-8 text-black font-semibold">
                <Link href="/" className="hover:underline">Home</Link>
                <Link href="/products" className="hover:underline">Products</Link>
                <Link href="/contact" className="hover:underline">Contact Us</Link>
                <Link href="/login" className="hover:underline">Login</Link>
                <Link href="/cart" className="hover:underline">Cart</Link>
            </div>
            <div className="md:hidden">
                <Dropdown />
            </div>
        </div>
    )
}
