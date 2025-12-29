import { NextResponse } from "next/server";

export async function POST() {
  const bcDomain = `https://${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com`;

  const redirectTarget = `${bcDomain}/logout-redirect`;

  const bcLogoutUrl =
    `${bcDomain}/logout.php?redirect_to=` +
    encodeURIComponent(redirectTarget);

  const res = NextResponse.json({
    success: true,
    bcLogoutUrl,
  });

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
