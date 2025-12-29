// app/logout-redirect/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function LogoutRedirectPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Logging you out...");

  useEffect(() => {
    const logoutBC = async () => {
      try {
        const bcDomain = process.env.NEXT_PUBLIC_BC_DOMAIN;
        if (!bcDomain) throw new Error("NEXT_PUBLIC_BC_DOMAIN not set");

        const params = new URLSearchParams(window.location.search);
        const isRedirectBack = params.get("bc") === "true";

        if (!isRedirectBack) {
          // Step 1: Redirect to BC logout.php, passing back ?bc=true
          const redirectUrl = encodeURIComponent(
            `${window.location.origin}/logout-redirect?bc=true`
          );
          window.location.href = `https://${bcDomain}/logout.php?redirect_to=${redirectUrl}`;
          return;
        }

        // Step 2: Check if BC session is still active via /login.php
        const bcCheckRes = await fetch(`https://${bcDomain}/login.php`, {
          credentials: "include",
        });

        if (bcCheckRes.url.includes("login.php")) {
          // Session is cleared
          setMessage("You have been logged out successfully!");
        } else {
          // BC session still active
          setMessage(
            "You have been logged out from the app, but BC session may still be active."
          );
        }

        // Step 3: Redirect to homepage after short delay
        setTimeout(() => router.push("/"), 1500);
      } catch (err) {
        console.error("BC logout verification failed:", err);
        setMessage("Logout complete, redirecting to homepage...");
        setTimeout(() => router.push("/"), 2000);
      }
    };

    logoutBC();
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <p className="text-lg">{message}</p>
    </div>
  );
}
