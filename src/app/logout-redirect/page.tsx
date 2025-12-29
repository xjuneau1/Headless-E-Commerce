"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function LogoutRedirectPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Logging you out...");

  useEffect(() => {
    const logoutBC = async () => {
      try {
        const bcDomain = process.env.NEXT_PUBLIC_BIGOMMERCE_DOMAIN;
        if (!bcDomain) throw new Error("NEXT_PUBLIC_BIGCOMMERCE_DOMAIN not set");

        // Call BC logout.php with redirect back to this page
        const redirectUrl = encodeURIComponent(
          `${window.location.origin}/logout-redirect?bc=true`
        );

        window.location.href = `https://${bcDomain}/logout.php?redirect_to=${redirectUrl}`;
      } catch (err) {
        console.error("BC logout failed:", err);
        setMessage("You have been logged out (BC logout failed). Redirecting...");
        setTimeout(() => router.push("/"), 2000);
      }
    };

    // Only run BC logout if `?bc=true` param is not present
    const params = new URLSearchParams(window.location.search);
    if (!params.get("bc")) {
      logoutBC();
    } else {
      setMessage("You have been logged out successfully!");
      setTimeout(() => router.push("/"), 1500);
    }
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <p className="text-lg">{message}</p>
    </div>
  );
}
