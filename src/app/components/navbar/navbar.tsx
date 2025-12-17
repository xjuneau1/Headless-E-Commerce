import Dropdown from "./dropdown";
export default function Navbar() {
    return (
        <div className="flex flex-row justify-between items-center w-full h-full p-4 bg-[#F5F7FA] border-b border-gray-100">
            <div className="text-2xl font-bold text-black">Atlantic Compressor</div>
            <div className="hidden md:flex flex-row gap-8 text-black font-semibold">
                <a href="/" className="hover:underline">Home</a>
                <a href="/products" className="hover:underline">Products</a>
                <a href="/contact" className="hover:underline">Contact Us</a>
                <a href="/login" className="hover:underline">Login</a>
                <a href="/cart" className="hover:underline">Cart</a>
            </div>
            <div className="md:hidden">
                <Dropdown />
            </div>
        </div>
    )
}
