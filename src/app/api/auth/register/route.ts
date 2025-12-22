import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password, firstName, lastName } = body;

    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // Call BigCommerce create account API endpoint
    const registerUrl = `https://store-${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/login.php?action=create_account`;

    const response = await fetch(registerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        login_email: email,
        login_pass: password,
        first_name: firstName,
        last_name: lastName,
      }),
      credentials: "include",
    });

    if (response.url.includes("account")) {
      const user = { email, firstName, lastName };
      const token = jwt.sign(user, JWT_SECRET, { expiresIn: "7d" });

      const res = NextResponse.json({ success: true, user });
      res.cookies.set({
        name: "auth_token",
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    } else {
      return NextResponse.json({ error: "Registration failed" }, { status: 400 });
    }
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
