"use client"
import { useState, useEffect, useRef } from "react"
import { FaBars } from "react-icons/fa"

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
    <div className="relative p-2 bg-[#F5F7FA]" ref={dropdownRef}>     
      <div
        className="text-black text-2xl hover:cursor-pointer"
        onClick={handleShowMenu}
      >
        <FaBars />
      </div>

      {showMenu && (
        <div className="absolute right-0 mt-2 w-40 border border-gray-300 rounded bg-white shadow-lg z-50">
          <ul className="flex flex-col gap-2 text-black p-3">
            <li className="hover:underline">
              <a href="/">Home</a>
            </li>
            <li className="hover:underline">
              <a href="/products">Products</a>
            </li>
            <li className="hover:underline">
              <a href="/contact">Contact Us</a>
            </li>
            <li className="hover:underline">
              <a href="/login">Login</a>
            </li>
            <li className="hover:underline">
              <a href="/cart">Cart</a>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}
