"use client";

export default function LogoutButton() {
  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });

    fetch(
      `https://${process.env.NEXT_PUBLIC_BIGCOMMERCE_DOMAIN}/logout.php`,
      { mode: "no-cors" }
    );

    window.location.href = "/";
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
