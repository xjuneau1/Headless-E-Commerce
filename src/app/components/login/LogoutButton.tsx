"use client";

import { useRouter } from "next/navigation";
import { useUser } from "../login/UserContext"

export default function LogoutButton() {
  const router = useRouter();
  const { setUser } = useUser();

  const handleLogout = async () => {
    try {
      
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error("Logout failed");

      setUser(null);

      router.push("/");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  return (
    <button
      onClick={handleLogout}
      className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition"
    >
      Logout
    </button>
  );
}
