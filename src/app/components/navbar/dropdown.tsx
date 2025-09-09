"use client"
import { useState, useEffect, useRef } from "react"
import { FaBars } from "react-icons/fa"
export default function dropdown() {
    const [showMenu, setShowMenu] = useState(false)

    const handleShowMenu = () => {
        setShowMenu(!showMenu)
    }
    const dropdownRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleOutsideClick = (event: MouseEvent) => {
        if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
            setShowMenu(false);
        }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
        document.removeEventListener('mousedown', handleOutsideClick);
    };
    }, [])

    return (
        <div className="p-2 bg-[#F5F7FA] text-white relative" ref={dropdownRef}>
            <div className="text-black text-2xl underline hover:cursor-pointer" onClick={handleShowMenu}><FaBars/></div>
            <div className="">{
                showMenu && 
                    <div className="absolute z-10 border border-black rounded bg-[#FFFFFF] p-2">
                        <ul className="text-black p-2">
                            <li className="hover:underline"><a href="/">Home</a></li>
                            <li className="hover:underline"><a href="/products">Products</a></li>
                            <li className="hover:underline"><a href="/contact">Contact Us</a></li>
                        </ul>
                    </div>
                } 
            </div>
        </div>
    )
}