import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    `https://${req.headers.get("host")}`;

  const bcLogoutUrl = `https://${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/logout.php?redirect_to=${encodeURIComponent(siteUrl)}`;

  const res = NextResponse.json({
    success: true,
    bcLogoutUrl,
  });

  // Clear YOUR app auth
  res.cookies.set({
    name: "auth_token",
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return res;
}
