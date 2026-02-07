"use client"
import Link from "next/link"
import { useState, useEffect, useRef } from "react"
import { FaBars } from "react-icons/fa"
// interface DropdownProps {
//   user: { first_name?: string; last_name?: string; email?: string } | null;
// } { user }: DropdownProps
export default function Dropdown() {
  const [showMenu, setShowMenu] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const handleShowMenu = () => {
    setShowMenu(!showMenu)
  }

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowMenu(false)
      }
    }

    document.addEventListener("mousedown", handleOutsideClick)
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick)
    }
  }, [])

  return (
    <div className="relative flex items-center justify-end" ref={dropdownRef}>

      <div
        className="text-black text-2xl hover:cursor-pointer"
        onClick={handleShowMenu}
      >
        <FaBars />
      </div>

      {showMenu && (
        <div className="
                absolute top-full left-0
                w-48
                origin-top-left
                rounded-xl
                border border-black/10
                bg-white  
                shadow-xl
                z-50
              ">


          <ul className="flex flex-col divide-y divide-black/10 text-sm font-semibold">
            <Link href="/" className="px-4 py-3 hover:bg-black/5 transition">
              Home
            </Link>
            <Link href="/products" className="px-4 py-3 hover:bg-black/5 transition">
              Products
            </Link>
            <Link href="/cart" className="px-4 py-3 hover:bg-black/5 transition">
              Cart
            </Link>
            {/* {user ? (
              <Link href="/dashboard" className="px-4 py-3 hover:bg-black/5 transition">
                Dashboard
              </Link>
            ) : (
              <Link href="/login" className="px-4 py-3 hover:bg-black/5 transition">
                Login
              </Link>
            )} */}
          </ul>

        </div>
      )}
    </div>
  )
}
