import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { createStorefrontToken } from "@/app/lib/storefront";
export const dynamic = "force-dynamic";

interface JWTPayload {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  bcCustomerId: number;
}


export async function GET() {
  const cookieStore = await cookies();
  const authToken = cookieStore.get("auth_token")?.value;

  // We'll set cookies on this response
  const res = NextResponse.json({ user: null });

  let payload: JWTPayload | null = null;

  // 1) Try to verify auth token -> logged in
  if (authToken) {
    try {
      payload = jwt.verify(authToken, process.env.JWT_SECRET!) as JWTPayload;

      // Optional safety: ensure user still exists locally
      const dbUser = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, bcCustomerId: true },
      });

      if (!dbUser) {
        // stale token, treat as guest
        payload = null;
        res.cookies.set("auth_token", "", { path: "/", maxAge: 0 });
      }
    } catch {
      // invalid/expired token -> guest
      payload = null;
      res.cookies.set("auth_token", "", { path: "/", maxAge: 0 });
    }
  }

  // 2) Ensure storefront token exists for BOTH guest and logged-in
  const existingStorefrontToken = cookieStore.get("storefront_token")?.value;

  if (!existingStorefrontToken) {
    try {
      const newStorefrontToken = await createStorefrontToken(
        payload?.bcCustomerId // undefined => guest token
      );

      res.cookies.set("storefront_token", newStorefrontToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
    } catch (e) {
      console.error("Failed to mint storefront token in /me:", e);
      // still return user payload if present
    }
  }

  // 3) If logged in, return user info (no fundamental changes)
  if (payload) {
    return NextResponse.json(
      {
        user: {
          id: payload.userId,
          email: payload.email,
          firstName: payload.firstName,
          lastName: payload.lastName,
          bcCustomer: payload.bcCustomerId
            ? { bcCustomerId: payload.bcCustomerId }
            : null,
        },
      },
      {
        headers: res.headers, // carry cookies
      }
    );
  }

  // guest
  return res; // { user: null } + maybe storefront_token cookie set
}
