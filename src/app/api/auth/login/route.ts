// app/api/auth/login/route.ts
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;
const COOKIE_NAME = "auth_token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    // BigCommerce login URL
    const loginUrl = `https://store-${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/login.php`;

    const response = await fetch(`${loginUrl}?action=check_login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        login_email: email,
        login_pass: password,
      }),
      redirect: "manual",
    });

    if (response.status === 302 && response.headers.get("location")?.includes("account")) {
      // Successful login, create JWT
      const token = jwt.sign({ email }, JWT_SECRET, { expiresIn: "7d" });

      // Set cookie
      const res = NextResponse.json({ success: true });
      res.cookies.set({
        name: COOKIE_NAME,
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: COOKIE_MAX_AGE,
        sameSite: "lax",
      });

      return res;
    } else {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
