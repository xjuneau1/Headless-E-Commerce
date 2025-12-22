// app/components/LogoutButton.tsx
"use client";

import { useAuth } from "../auth/AuthContext";

export default function LogoutButton() {
  const { setUser } = useAuth();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null); // update context so UI reacts immediately
  };

  return (
    <button
      onClick={handleLogout}
      className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700"
    >
      Logout
    </button>
  );
}
